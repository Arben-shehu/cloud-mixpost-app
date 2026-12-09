// Square Marketing: serves the built pages from dist/ and the JSON API under /api.
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.mjs';
import { HttpError, parseCookies, readJson, redirect, send, sendJson, serveStatic } from './http.mjs';
import { COOKIE, apiKeyStore, loginThrottle, sessionStore } from './auth.mjs';
import { handleMcp } from './mcp.mjs';
import { registerApi } from './api.mjs';

// Options: --data=<folder> --port=<n> --host=<address>, or the DATA_DIR / PORT / HOST environment variables.
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const APP_DIR = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = join(APP_DIR, 'dist');
const DATA_DIR = resolve(APP_DIR, arg('data') || process.env.DATA_DIR || 'data');
const PORT = Number(arg('port') || process.env.PORT || 3000);
const HOST = arg('host') || process.env.HOST || '127.0.0.1';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const FORCE_SECURE = process.env.COOKIE_SECURE === '1';
const MAX_UPLOAD = Number(process.env.MAX_UPLOAD_MB || 100) * 1024 * 1024;

const db = openDb(join(DATA_DIR, 'square-marketing.db'));
const uploadsDir = join(DATA_DIR, 'uploads');
mkdirSync(uploadsDir, { recursive: true });
const sessions = sessionStore(db);
const apiKeys = apiKeyStore(db);
const throttle = loginThrottle();
sessions.sweep();
setInterval(() => sessions.sweep(), 3_600_000).unref();

const routes = [];
const route = (method, pattern, handler, opts = {}) =>
  routes.push({ method, re: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), handler, ...opts });
registerApi(route, { db, sessions, apiKeys, throttle, uploadsDir, maxUpload: MAX_UPLOAD });

const findRoute = (method, path) => {
  let match;
  const r = routes.find((x) => (match = x.re.exec(path)) && x.method === (method === 'HEAD' ? 'GET' : method));
  if (!r) throw new HttpError(routes.some((x) => x.re.test(path)) ? 405 : 404, 'No such request.');
  return [r, match.groups || {}];
};

const APP_PAGE = /^\/(?:projects|team|profile|p\/\d+(?:\/[a-z-]+)?)$/;
const safeNext = (n) => (typeof n === 'string' && /^\/(?![/\\])/.test(n) && !/[\\\r\n]/.test(n) ? n : '/projects');
const sameOrigin = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
};
const NOT_FOUND = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Faqja nuk u gjet / Not found - Square Marketing</title><link rel="stylesheet" href="/app.css">
<body class="auth"><main class="auth-card"><h1>Faqja nuk u gjet</h1><p class="muted">Page not found. Kjo adresë nuk të çon askund.</p>
<p><a class="btn btn-primary" href="/projects">Te projektet / Go to projects</a></p></main></body></html>`;

const server = createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url, 'http://local');
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  const ip = (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;
  const secure = FORCE_SECURE || (TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https');
  const token = parseCookies(req.headers.cookie)[COOKIE];
  const user = sessions.user(token);
  const isApi = path.startsWith('/api/') || path.startsWith('/files/');
  if (isApi || !/\.\w+$/.test(path)) {
    res.on('finish', () => console.log(`${req.method} ${path} ${res.statusCode} ${Date.now() - started}ms`));
  }

  try {
    if (isApi) {
      const [r, params] = findRoute(req.method, path);
      if (!r.public && !user) throw new HttpError(401, 'Log in first.');
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        if (req.headers['x-requested-with'] !== 'fetch' || !sameOrigin(req)) throw new HttpError(403, 'Request refused.');
      }
      const body = r.rawBody || req.method === 'GET' || req.method === 'HEAD' || req.method === 'DELETE' ? {} : await readJson(req);
      const out = await r.handler({ req, res, params, user, token, ip, secure, body, query: url.searchParams });
      if (!res.headersSent) sendJson(res, 200, out ?? { ok: true });
      return;
    }
    if (path === '/mcp') {
      if (req.method !== 'POST') return send(res, 405, 'Method not allowed', { 'Content-Type': 'text/plain', Allow: 'POST' });
      if (!sameOrigin(req)) throw new HttpError(403, 'Request refused.');
      const mcpUser = apiKeys.user(/^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '')?.[1]);
      if (!mcpUser) throw new HttpError(401, 'Missing or wrong key. Create one in Square Marketing under Your profile, Connect to Claude.');
      const call = async (method, p, body = {}) => {
        const u = new URL(p, 'http://local');
        const [r, params] = findRoute(method, u.pathname);
        if (r.public || r.rawBody) throw new HttpError(400, 'Not available here.');
        return (await r.handler({ req: null, res: null, params, user: mcpUser, token: null, ip, secure, body, query: u.searchParams })) ?? { ok: true };
      };
      const out = await handleMcp(await readJson(req), call);
      return out ? sendJson(res, 200, out) : send(res, 202, '');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', { 'Content-Type': 'text/plain' });
    if (path === '/') return redirect(res, user ? '/projects' : '/login');
    if (path === '/login') {
      if (user) return redirect(res, safeNext(url.searchParams.get('next')));
      return serveStatic(req, res, DIST, '/login.html', { cache: 'no-store' });
    }
    if (APP_PAGE.test(path)) {
      if (!user) return redirect(res, `/login?next=${encodeURIComponent(path + url.search)}`);
      return serveStatic(req, res, DIST, '/app.html', { cache: 'no-store' });
    }
    if (!path.endsWith('.html') && (await serveStatic(req, res, DIST, path))) return;
    send(res, 404, NOT_FOUND, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) sendJson(res, status, { error: status === 500 ? 'Something went wrong on the server. Try again.' : e.message });
    else res.destroy();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Square Marketing is running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`Data folder: ${DATA_DIR}`);
});

const stop = () => {
  server.close();
  db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
