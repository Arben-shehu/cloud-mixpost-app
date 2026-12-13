// Run: node --test server/mcp.test.mjs   (throwaway server on a temp data dir, drives /mcp like Claude does)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const APP = new URL('..', import.meta.url).pathname;
const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}`;
const J = { 'content-type': 'application/json', 'x-requested-with': 'fetch' };

test('/mcp: keys, tools, permissions', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sm-mcp-'));
  const srv = spawn('node', ['server/server.mjs', `--data=${dir}`, `--port=${PORT}`], { cwd: APP, stdio: 'ignore' });
  t.after(() => { srv.kill(); rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 50; i++) { try { await fetch(`${BASE}/api/session`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

  const setup = await fetch(`${BASE}/api/setup`, { method: 'POST', headers: J, body: JSON.stringify({ name: 'A', email: 'a@x.al', password: 'password1' }) });
  const cookie = setup.headers.getSetCookie()[0].split(';')[0];
  const web = async (method, path, body) => (await fetch(BASE + path, { method, headers: { ...J, cookie }, body: body && JSON.stringify(body) })).json();
  const mUser = await web('POST', '/api/users', { name: 'M', email: 'm@x.al', password: 'password1', role: 'member' });
  const { key, id: keyId } = await web('POST', '/api/me/keys', { name: 'test' });
  assert.match(key, /^smk_/);

  // member key: log in as the member and make their own key
  const ml = await fetch(`${BASE}/api/login`, { method: 'POST', headers: J, body: JSON.stringify({ email: 'm@x.al', password: 'password1' }) });
  const mCookie = ml.headers.getSetCookie()[0].split(';')[0];
  const mKey = (await (await fetch(`${BASE}/api/me/keys`, { method: 'POST', headers: { ...J, cookie: mCookie }, body: '{"name":"m"}' })).json()).key;

  let id = 0;
  const rpc = async (k, method, params) => {
    const r = await fetch(`${BASE}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${k}` }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
    return r.status === 200 ? (await r.json()) : r.status;
  };
  const call = async (k, name, args) => (await rpc(k, 'tools/call', { name, arguments: args })).result;
  const ok = async (k, name, args) => { const r = await call(k, name, args); assert.ok(!r.isError, `${name}: ${r.content[0].text}`); return JSON.parse(r.content[0].text); };

  assert.equal(await rpc('smk_wrong', 'ping'), 401);
  assert.equal(await rpc(undefined, 'ping'), 401);
  assert.equal((await rpc(key, 'initialize', { protocolVersion: '2025-06-18' })).result.serverInfo.name, 'square-marketing');
  const note = await fetch(`${BASE}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: '{"jsonrpc":"2.0","method":"notifications/initialized"}' });
  assert.equal(note.status, 202);
  assert.equal((await fetch(`${BASE}/mcp`)).status, 405);
  const names = (await rpc(key, 'tools/list')).result.tools.map((x) => x.name);
  for (const n of ['create_project', 'create_post', 'update_metric', 'delete_project', 'create_user']) assert.ok(names.includes(n), n);

  assert.equal((await ok(key, 'whoami', {})).user.email, 'a@x.al');
  const p = await ok(key, 'create_project', { name: 'Square Software' });
  const acc = await ok(key, 'create_account', { project_id: p.id, platform: 'linkedin', name: 'Square', url: 'https://www.linkedin.com/company/squaresoftware' });
  // per-project access: a member sees a project only after being added to it
  const err = async (k, name, args) => (await call(k, name, args)).content[0].text;
  assert.match(await err(mKey, 'list_tasks', { project_id: p.id }), /Project not found/);
  assert.ok(!(await ok(mKey, 'list_projects', {})).some((x) => x.id === p.id));
  assert.match(await err(key, 'create_task', { project_id: p.id, title: 'x', assignee_id: mUser.id }), /not on this project/);
  assert.ok((await ok(key, 'add_project_member', { project_id: p.id, user_id: mUser.id })).member_ids.includes(mUser.id));
  assert.ok((await ok(mKey, 'list_projects', {})).some((x) => x.id === p.id));
  const mine = await ok(mKey, 'create_project', { name: 'Mine' });
  assert.deepEqual([mine.created_by, mine.member_ids], [mUser.id, [mUser.id]]);
  assert.match(await err(mKey, 'add_project_member', { project_id: p.id, user_id: 1 }), /Only the project owner/);
  assert.match(await err(mKey, 'remove_project_member', { project_id: mine.id, user_id: mUser.id }), /owner can't be removed/);
  await ok(mKey, 'add_project_member', { project_id: mine.id, user_id: 1 });

  const post = await ok(mKey, 'create_post', { project_id: p.id, body: 'Hello', status: 'scheduled', scheduled_at: '2030-01-01T10:00:00Z', account_ids: [acc.id] });
  assert.deepEqual((await ok(mKey, 'update_post', { project_id: p.id, post_id: post.id, body: 'Hi' })).account_ids, [acc.id]);
  await ok(key, 'create_metric', { project_id: p.id, account_id: acc.id, date: '2026-12-01', followers: 10 });
  assert.equal((await ok(key, 'update_project', { project_id: p.id, brand: { tone: 'friendly' } })).brand.tone, 'friendly');

  // removing a member cuts their access; their old tasks stay editable
  const task = await ok(key, 'create_task', { project_id: p.id, title: 'T', assignee_id: mUser.id });
  assert.ok((await ok(mKey, 'my_tasks', {})).some((x) => x.id === task.id));
  const up = await fetch(`${BASE}/api/projects/${p.id}/media`, { method: 'POST', headers: { cookie, 'content-type': 'image/png', 'x-requested-with': 'fetch', 'x-file-name': 'a.png' }, body: new Uint8Array([1, 2, 3]) });
  const file = await up.json();
  const carousel = await ok(key, 'create_post', { project_id: p.id, body: 'Carousel', media_ids: [file.id] });
  assert.deepEqual(carousel.media_ids, [file.id]);
  assert.match(await err(key, 'create_post', { project_id: p.id, body: 'x', media_ids: [9999] }), /media library/);
  assert.equal((await fetch(BASE + file.url, { headers: { cookie: mCookie } })).status, 200);
  await ok(key, 'remove_project_member', { project_id: p.id, user_id: mUser.id });
  assert.equal((await fetch(BASE + file.url, { headers: { cookie: mCookie } })).status, 404);
  assert.match(await err(mKey, 'list_tasks', { project_id: p.id }), /Project not found/);
  assert.ok(!(await ok(mKey, 'my_tasks', {})).some((x) => x.id === task.id));
  assert.equal((await ok(key, 'update_task', { project_id: p.id, task_id: task.id, title: 'T2' })).title, 'T2');
  // a PDF can be attached to a task; deleting a file takes it out of its posts and tasks, which stay editable
  const pdf = await (await fetch(`${BASE}/api/projects/${p.id}/media`, { method: 'POST', headers: { cookie, 'content-type': 'application/pdf', 'x-requested-with': 'fetch', 'x-file-name': 'brief.pdf' }, body: new TextEncoder().encode('%PDF-1.4') })).json();
  assert.equal(pdf.mime, 'application/pdf');
  assert.equal((await ok(key, 'update_media', { project_id: p.id, media_id: pdf.id, category: '  Briefs  ' })).category, 'Briefs');
  assert.equal((await ok(key, 'list_media', { project_id: p.id })).find((x) => x.id === pdf.id).category, 'Briefs');
  const withFiles = await ok(key, 'update_task', { project_id: p.id, task_id: task.id, media_ids: [pdf.id, file.id] });
  assert.deepEqual(withFiles.media_ids, [pdf.id, file.id]);
  assert.match(await err(key, 'update_task', { project_id: p.id, task_id: task.id, media_ids: [9999] }), /media library/);
  await ok(key, 'delete_media', { project_id: p.id, media_id: file.id });
  assert.deepEqual((await ok(key, 'update_post', { project_id: p.id, post_id: carousel.id, body: 'Carousel 2' })).media_ids, []);
  assert.deepEqual((await ok(key, 'update_task', { project_id: p.id, task_id: task.id, title: 'T3' })).media_ids, [pdf.id]);
  // a post can say which task it was made for; deleting the task keeps the post
  const fromTask = await ok(key, 'create_post', { project_id: p.id, body: 'From task', task_id: task.id, media_ids: [pdf.id] });
  assert.equal(fromTask.task_id, task.id);
  assert.match(await err(key, 'create_post', { project_id: p.id, body: 'x', task_id: 9999 }), /not part of this project/);
  await ok(key, 'delete_task', { project_id: p.id, task_id: task.id });
  assert.equal((await ok(key, 'list_posts', { project_id: p.id })).find((x) => x.id === fromTask.id).task_id, null);

  // validation, roles, and IDs can't smuggle in another path
  assert.ok((await call(key, 'create_account', { project_id: p.id, platform: 'myspace', name: 'x', url: 'https://x.y' })).isError);
  assert.match((await call(mKey, 'delete_project', { project_id: p.id })).content[0].text, /Only admins/);
  assert.ok((await call(key, 'list_tasks', { project_id: '1/../../users' })).isError);
  assert.equal((await rpc(key, 'tools/call', { name: 'toString', arguments: {} })).error.code, -32602);

  // deleting the key cuts access at once
  await web('DELETE', `/api/me/keys/${keyId}`);
  assert.equal(await rpc(key, 'ping'), 401);
  assert.equal((await web('GET', '/api/me/keys')).length, 0);
});
