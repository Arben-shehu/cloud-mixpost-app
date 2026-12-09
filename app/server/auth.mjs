// Passwords (scrypt), login sessions (random token in an HttpOnly cookie, only its hash stored) and login throttling.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
const N = 16384, R = 8, P = 1, KEYLEN = 64;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [alg, n, r, p, salt, key] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const got = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, { N: +n, r: +r, p: +p });
  return timingSafeEqual(got, expected);
}

// A hash to compare against when the email is unknown, so both paths take the same time.
let dummyHash;
export async function burnTime(password) {
  dummyHash ??= await hashPassword('not-a-real-password');
  await verifyPassword(password, dummyHash);
}

export const COOKIE = 'sm_session';
const DAY = 86_400_000;
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

export function sessionStore(db) {
  const insert = db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
  const lookup = db.prepare(`SELECT u.id, u.email, u.name, u.role, u.active, u.lang FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`);
  const remove = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const removeUser = db.prepare('DELETE FROM sessions WHERE user_id = ?');
  const removeUserExcept = db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?');
  const sweep = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');
  return {
    create(userId, remember) {
      const token = randomBytes(32).toString('base64url');
      const ttl = remember ? 30 * DAY : DAY / 2;
      insert.run(sha256(token), userId, Date.now() + ttl);
      return { token, maxAge: remember ? ttl / 1000 : null };
    },
    user(token) { return token ? lookup.get(sha256(token), Date.now()) || null : null; },
    destroy(token) { if (token) remove.run(sha256(token)); },
    destroyAllFor(userId, exceptToken) {
      if (exceptToken) removeUserExcept.run(userId, sha256(exceptToken));
      else removeUser.run(userId);
    },
    sweep() { sweep.run(Date.now()); },
  };
}

// Personal keys for the MCP endpoint. Only the hash is stored; the key is shown once.
export function apiKeyStore(db) {
  const insert = db.prepare('INSERT INTO api_keys (user_id, name, token_hash) VALUES (?, ?, ?)');
  const lookup = db.prepare(`SELECT u.id, u.email, u.name, u.role, u.active, u.lang, k.id AS key_id FROM api_keys k
    JOIN users u ON u.id = k.user_id WHERE k.token_hash = ? AND u.active = 1`);
  const touch = db.prepare('UPDATE api_keys SET last_used_at = ? WHERE id = ?');
  return {
    create(userId, name) {
      const key = `smk_${randomBytes(32).toString('base64url')}`;
      return { id: Number(insert.run(userId, name, sha256(key)).lastInsertRowid), key };
    },
    user(key) {
      if (typeof key !== 'string' || !key.startsWith('smk_')) return null;
      const row = lookup.get(sha256(key));
      if (!row) return null;
      const { key_id, ...u } = row;
      touch.run(new Date().toISOString(), key_id);
      return u;
    },
  };
}

export function sessionCookie(token, { maxAge, secure }) {
  const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (maxAge != null) parts.push(`Max-Age=${Math.floor(maxAge)}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}
export const clearCookie = (secure) => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;

// At most 10 failed logins per IP+email in 15 minutes, and 50 per IP.
export function loginThrottle() {
  const WINDOW = 15 * 60_000;
  const hits = new Map();
  const count = (key) => {
    const now = Date.now();
    const list = (hits.get(key) || []).filter((t) => now - t < WINDOW);
    hits.set(key, list);
    return list;
  };
  return {
    blocked(ip, email) { return count(`${ip}|${email}`).length >= 10 || count(ip).length >= 50; },
    fail(ip, email) { count(`${ip}|${email}`).push(Date.now()); count(ip).push(Date.now()); },
    clear(ip, email) { hits.delete(`${ip}|${email}`); },
  };
}
