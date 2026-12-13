// JSON API. Every route needs a logged-in user unless marked { public: true }.
import { randomBytes } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rename, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { HttpError, bad, serveUpload } from './http.mjs';
import { V } from './validate.mjs';
import { burnTime, clearCookie, hashPassword, sessionCookie, verifyPassword } from './auth.mjs';
import { tx } from './db.mjs';

export const PLATFORMS = ['facebook', 'instagram', 'linkedin', 'tiktok', 'x', 'youtube', 'threads', 'pinterest', 'website', 'other'];
const MEDIA_TYPES = {
  'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp', 'image/avif': '.avif',
  'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov',
  'application/pdf': '.pdf',
};
const BRAND_FIELDS = ['business_name', 'mission', 'audience', 'tone', 'personality', 'hashtags', 'avoid', 'notes'];

const nowIso = () => new Date().toISOString();
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in the server's time zone
const notFound = (what) => new HttpError(404, `${what} not found.`);

export function registerApi(route, { db, sessions, apiKeys, throttle, uploadsDir, maxUpload }) {
  const q = {
    userCount: db.prepare('SELECT COUNT(*) AS n FROM users'),
    userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    userById: db.prepare('SELECT * FROM users WHERE id = ?'),
    users: db.prepare('SELECT * FROM users ORDER BY active DESC, name COLLATE NOCASE'),
    activeAdmins: db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1"),
    project: db.prepare('SELECT * FROM projects WHERE id = ?'),
    member: db.prepare('SELECT 1 AS ok FROM project_members WHERE project_id = ? AND user_id = ?'),
    memberIds: db.prepare('SELECT user_id FROM project_members WHERE project_id = ? ORDER BY user_id'),
  };
  const pubUser = (u) => u && { id: u.id, email: u.email, name: u.name, role: u.role, active: !!u.active, lang: u.lang || 'sq' };
  const LANGS = ['sq', 'en'];
  const requireAdmin = (c) => { if (c.user.role !== 'admin') throw new HttpError(403, 'Only admins can do that.'); };
  // Admins see every project; everyone else only the ones they were added to.
  const canSee = (pid, u) => u.role === 'admin' || !!q.member.get(pid, u.id);
  const getProject = (pid, user) => {
    const p = q.project.get(Number(pid) || 0);
    if (!p || !canSee(p.id, user)) throw notFound('Project');
    return p;
  };
  const requireOwner = (c, p) => {
    if (c.user.role !== 'admin' && p.created_by !== c.user.id) throw new HttpError(403, 'Only the project owner or an admin can change who is on it.');
  };
  const projectOut = (p) => {
    let brand = {};
    try { brand = JSON.parse(p.brand); } catch { /* keep empty */ }
    return {
      id: p.id, name: p.name, description: p.description, color: p.color, archived: !!p.archived, brand, created_at: p.created_at,
      created_by: p.created_by, member_ids: q.memberIds.all(p.id).map((r) => r.user_id),
    };
  };
  const login = (c, userId, remember) => {
    const s = sessions.create(userId, remember);
    c.res.setHeader('Set-Cookie', sessionCookie(s.token, { maxAge: s.maxAge, secure: c.secure }));
  };

  // ---------- session ----------
  route('GET', '/api/session', (c) => ({ needsSetup: q.userCount.get().n === 0, user: pubUser(c.user) }), { public: true });

  route('POST', '/api/setup', async (c) => {
    const name = V.str(c.body.name, 'Name', { required: true, max: 100 });
    const email = V.email(c.body.email);
    const hash = await hashPassword(V.password(c.body.password));
    const lang = V.oneOf(c.body.lang, 'Language', LANGS, 'sq');
    const id = tx(db, () => {
      if (q.userCount.get().n > 0) throw new HttpError(409, 'Setup is already done. Log in instead.');
      return Number(db.prepare("INSERT INTO users (email, name, password_hash, role, lang) VALUES (?, ?, ?, 'admin', ?)").run(email, name, hash, lang).lastInsertRowid);
    });
    login(c, id, true);
    return { user: pubUser(q.userById.get(id)) };
  }, { public: true });

  route('POST', '/api/login', async (c) => {
    const email = typeof c.body.email === 'string' ? c.body.email.trim().toLowerCase() : '';
    const password = typeof c.body.password === 'string' ? c.body.password : '';
    if (!email || !password) throw bad('Enter your email and password.');
    if (throttle.blocked(c.ip, email)) throw new HttpError(429, 'Too many attempts. Wait 15 minutes, then try again.');
    const u = q.userByEmail.get(email);
    let ok = false;
    if (u) ok = await verifyPassword(password, u.password_hash);
    else await burnTime(password);
    if (!ok) {
      throttle.fail(c.ip, email);
      throw new HttpError(401, 'Wrong email or password.');
    }
    if (!u.active) throw new HttpError(403, 'This account is turned off. Ask an admin to turn it back on.');
    throttle.clear(c.ip, email);
    login(c, u.id, c.body.remember === true);
    return { user: pubUser(u) };
  }, { public: true });

  route('POST', '/api/logout', (c) => {
    sessions.destroy(c.token);
    c.res.setHeader('Set-Cookie', clearCookie(c.secure));
    return { ok: true };
  }, { public: true });

  // ---------- me ----------
  route('GET', '/api/me', (c) => ({ user: pubUser(c.user) }));

  route('PATCH', '/api/me', (c) => {
    const u = q.userById.get(c.user.id);
    const name = c.body.name === undefined ? u.name : V.str(c.body.name, 'Name', { required: true, max: 100 });
    const lang = c.body.lang === undefined ? u.lang : V.oneOf(c.body.lang, 'Language', LANGS);
    db.prepare('UPDATE users SET name = ?, lang = ? WHERE id = ?').run(name, lang, c.user.id);
    return { user: pubUser(q.userById.get(c.user.id)) };
  });

  route('POST', '/api/me/password', async (c) => {
    const u = q.userById.get(c.user.id);
    if (typeof c.body.current !== 'string' || !(await verifyPassword(c.body.current, u.password_hash))) {
      throw bad('Your current password is not right.');
    }
    const hash = await hashPassword(V.password(c.body.next, 'New password'));
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, u.id);
    sessions.destroyAllFor(u.id, c.token); // log out other devices
    return { ok: true };
  });

  // ---------- team ----------
  // ---------- my MCP keys ----------
  route('GET', '/api/me/keys', (c) => db.prepare('SELECT id, name, created_at, last_used_at FROM api_keys WHERE user_id = ? ORDER BY id DESC').all(c.user.id));

  route('POST', '/api/me/keys', (c) => {
    const name = V.str(c.body.name, 'Name', { required: true, max: 100 });
    return { ...apiKeys.create(c.user.id, name), name };
  });

  route('DELETE', '/api/me/keys/:id', (c) => {
    if (!db.prepare('DELETE FROM api_keys WHERE id = ? AND user_id = ?').run(Number(c.params.id) || 0, c.user.id).changes) throw notFound('Key');
    return { ok: true };
  });

  route('GET', '/api/users', () => q.users.all().map(pubUser));

  route('POST', '/api/users', async (c) => {
    requireAdmin(c);
    const name = V.str(c.body.name, 'Name', { required: true, max: 100 });
    const email = V.email(c.body.email);
    const role = V.oneOf(c.body.role, 'Role', ['admin', 'member'], 'member');
    const hash = await hashPassword(V.password(c.body.password));
    if (q.userByEmail.get(email)) throw new HttpError(409, 'Someone on the team already uses that email.');
    const id = Number(db.prepare('INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)').run(email, name, hash, role).lastInsertRowid);
    return pubUser(q.userById.get(id));
  });

  route('PATCH', '/api/users/:id', async (c) => {
    requireAdmin(c);
    const u = q.userById.get(Number(c.params.id) || 0);
    if (!u) throw notFound('Team member');
    const name = c.body.name === undefined ? u.name : V.str(c.body.name, 'Name', { required: true, max: 100 });
    const email = c.body.email === undefined ? u.email : V.email(c.body.email);
    const role = c.body.role === undefined ? u.role : V.oneOf(c.body.role, 'Role', ['admin', 'member']);
    const active = c.body.active === undefined ? !!u.active : c.body.active === true;
    const password = c.body.password ? V.password(c.body.password, 'New password') : null;
    if (u.id === c.user.id && (role !== 'admin' || !active)) throw bad("You can't remove your own admin rights or turn off your own account.");
    if (u.role === 'admin' && u.active && (role !== 'admin' || !active) && q.activeAdmins.get().n <= 1) {
      throw bad('Keep at least one active admin.');
    }
    if (email !== u.email && q.userByEmail.get(email)) throw new HttpError(409, 'Someone on the team already uses that email.');
    const hash = password ? await hashPassword(password) : u.password_hash;
    db.prepare('UPDATE users SET name = ?, email = ?, role = ?, active = ?, password_hash = ? WHERE id = ?')
      .run(name, email, role, active ? 1 : 0, hash, u.id);
    if (password || !active) sessions.destroyAllFor(u.id, u.id === c.user.id ? c.token : null);
    return pubUser(q.userById.get(u.id));
  });

  // ---------- projects ----------
  const projectList = db.prepare(`
    SELECT p.*,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status != 'done') AS open_tasks,
      (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status != 'done' AND t.due_date < ?) AS overdue_tasks,
      (SELECT COUNT(*) FROM posts x WHERE x.project_id = p.id AND x.status = 'scheduled' AND x.scheduled_at >= ?) AS scheduled_posts,
      (SELECT COUNT(*) FROM accounts a WHERE a.project_id = p.id) AS accounts
    FROM projects p WHERE p.archived = ?
      AND (? = 'admin' OR EXISTS (SELECT 1 FROM project_members m WHERE m.project_id = p.id AND m.user_id = ?))
    ORDER BY p.name COLLATE NOCASE`);

  route('GET', '/api/projects', (c) => projectList.all(today(), nowIso(), c.query.get('archived') === '1' ? 1 : 0, c.user.role, c.user.id).map((p) => ({
    ...projectOut(p), open_tasks: p.open_tasks, overdue_tasks: p.overdue_tasks, scheduled_posts: p.scheduled_posts, accounts: p.accounts,
  })));

  const cleanProject = (s) => ({
    name: V.str(s.name, 'Project name', { required: true, max: 100 }),
    description: V.str(s.description, 'Description', { max: 1000 }),
    color: V.color(s.color),
  });

  route('POST', '/api/projects', (c) => {
    const p = cleanProject(c.body);
    const id = tx(db, () => {
      const id = db.prepare('INSERT INTO projects (name, description, color, created_by) VALUES (?, ?, ?, ?)')
        .run(p.name, p.description, p.color, c.user.id).lastInsertRowid;
      db.prepare('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)').run(id, c.user.id);
      return id;
    });
    return projectOut(getProject(id, c.user));
  });

  route('GET', '/api/projects/:pid', (c) => projectOut(getProject(c.params.pid, c.user)));

  route('PATCH', '/api/projects/:pid', (c) => {
    const cur = projectOut(getProject(c.params.pid, c.user));
    const p = cleanProject({ ...cur, ...c.body });
    const archived = c.body.archived === undefined ? cur.archived : c.body.archived === true;
    let brand = cur.brand;
    if (c.body.brand !== undefined) {
      if (!c.body.brand || typeof c.body.brand !== 'object') throw bad('Brand voice is not valid.');
      brand = Object.fromEntries(BRAND_FIELDS.map((k) => [k, V.str(c.body.brand[k], 'Brand voice field', { max: 3000 })]));
    }
    db.prepare('UPDATE projects SET name = ?, description = ?, color = ?, archived = ?, brand = ?, updated_at = ? WHERE id = ?')
      .run(p.name, p.description, p.color, archived ? 1 : 0, JSON.stringify(brand), nowIso(), cur.id);
    return projectOut(getProject(cur.id, c.user));
  });

  // ---------- project members ----------
  route('POST', '/api/projects/:pid/members', (c) => {
    const p = getProject(c.params.pid, c.user);
    requireOwner(c, p);
    const u = q.userById.get(V.id(c.body.user_id, 'Person', { required: true }));
    if (!u || !u.active) throw bad('That person is not on the team.');
    db.prepare('INSERT OR IGNORE INTO project_members (project_id, user_id) VALUES (?, ?)').run(p.id, u.id);
    return projectOut(getProject(p.id, c.user));
  });

  route('DELETE', '/api/projects/:pid/members/:uid', (c) => {
    const p = getProject(c.params.pid, c.user);
    requireOwner(c, p);
    const uid = Number(c.params.uid) || 0;
    if (uid === p.created_by) throw bad("The project's owner can't be removed from it.");
    if (!db.prepare('DELETE FROM project_members WHERE project_id = ? AND user_id = ?').run(p.id, uid).changes) throw notFound('Member');
    return projectOut(getProject(p.id, c.user));
  });

  route('DELETE', '/api/projects/:pid', async (c) => {
    requireAdmin(c);
    const p = getProject(c.params.pid, c.user);
    const files = db.prepare('SELECT stored_name FROM media WHERE project_id = ?').all(p.id);
    db.prepare('DELETE FROM projects WHERE id = ?').run(p.id);
    await Promise.all(files.map((f) => unlink(join(uploadsDir, f.stored_name)).catch(() => {})));
    return { ok: true };
  });

  route('GET', '/api/projects/:pid/overview', (c) => {
    const p = getProject(c.params.pid, c.user);
    const now = nowIso();
    const in7 = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const ago30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const n = (sql, ...args) => db.prepare(sql).get(p.id, ...args).n;
    return {
      counts: {
        open_tasks: n("SELECT COUNT(*) AS n FROM tasks WHERE project_id = ? AND status != 'done'"),
        overdue_tasks: n("SELECT COUNT(*) AS n FROM tasks WHERE project_id = ? AND status != 'done' AND due_date < ?", today()),
        scheduled_7d: n("SELECT COUNT(*) AS n FROM posts WHERE project_id = ? AND status = 'scheduled' AND scheduled_at >= ? AND scheduled_at < ?", now, in7),
        published_30d: n("SELECT COUNT(*) AS n FROM posts WHERE project_id = ? AND status = 'published' AND COALESCE(scheduled_at, updated_at, created_at) >= ?", ago30),
        drafts: n("SELECT COUNT(*) AS n FROM posts WHERE project_id = ? AND status = 'draft'"),
        accounts: n('SELECT COUNT(*) AS n FROM accounts WHERE project_id = ?'),
      },
      tasks: db.prepare(`SELECT * FROM tasks WHERE project_id = ? AND status != 'done'
        ORDER BY due_date IS NULL, due_date, priority = 'high' DESC, id LIMIT 8`).all(p.id),
      posts: db.prepare(`SELECT * FROM posts WHERE project_id = ? AND status != 'published' AND scheduled_at >= ?
        ORDER BY scheduled_at LIMIT 6`).all(p.id, now).map(ENTITIES.posts.out),
    };
  });

  route('GET', '/api/my-tasks', (c) => db.prepare(`
    SELECT t.*, p.name AS project_name, p.color AS project_color FROM tasks t JOIN projects p ON p.id = t.project_id
    WHERE t.assignee_id = ? AND t.status != 'done' AND p.archived = 0
      AND (? = 'admin' OR EXISTS (SELECT 1 FROM project_members m WHERE m.project_id = p.id AND m.user_id = t.assignee_id))
    ORDER BY t.due_date IS NULL, t.due_date, t.id LIMIT 50`).all(c.user.id, c.user.role));

  // ---------- project items: tasks, posts, accounts, templates, metrics ----------
  // The task a post was made for, which must be in the same project.
  const taskOf = (v, pid) => {
    const id = V.id(v, 'Task');
    if (id && !db.prepare('SELECT 1 FROM tasks WHERE id = ? AND project_id = ?').get(id, pid)) throw bad('That task is not part of this project.');
    return id;
  };
  const mediaIdsOf = (pid) => new Set(db.prepare('SELECT id FROM media WHERE project_id = ?').all(pid).map((r) => r.id));
  // Files from the project's media library, kept in the order given (a post's carousel order).
  const cleanMedia = (v, pid) => {
    const ids = Array.isArray(v) ? [...new Set(v.map(Number))] : [];
    const files = mediaIdsOf(pid);
    if (ids.some((id) => !files.has(id))) throw bad('One of the chosen files is not in this project\'s media library.');
    return JSON.stringify(ids);
  };
  const accountIdsOf = (pid) => new Set(db.prepare('SELECT id FROM accounts WHERE project_id = ?').all(pid).map((r) => r.id));
  const ENTITIES = {
    tasks: {
      order: "status = 'done', due_date IS NULL, due_date, id",
      clean: (s, pid, cur) => {
        const assignee = V.id(s.assignee_id, 'Assignee');
        // Checked only on change, so a task whose assignee later left the project can still be edited.
        if (assignee && assignee !== cur?.assignee_id) {
          const u = q.userById.get(assignee);
          if (!u || !canSee(pid, u)) throw bad('That person is not on this project.');
        }
        return {
          title: V.str(s.title, 'Title', { required: true, max: 200 }),
          notes: V.str(s.notes, 'Notes', { max: 5000 }),
          status: V.oneOf(s.status, 'Status', ['todo', 'doing', 'done'], 'todo'),
          priority: V.oneOf(s.priority, 'Priority', ['low', 'normal', 'high'], 'normal'),
          assignee_id: assignee,
          due_date: V.date(s.due_date, 'Due date'),
          media_ids: cleanMedia(s.media_ids, pid),
        };
      },
      out: (r) => ({ ...r, media_ids: JSON.parse(r.media_ids || '[]') }),
    },
    posts: {
      order: 'COALESCE(scheduled_at, created_at) DESC',
      clean: (s, pid) => {
        const status = V.oneOf(s.status, 'Status', ['draft', 'scheduled', 'published'], 'draft');
        const scheduled = V.datetime(s.scheduled_at, 'Date and time');
        if (status === 'scheduled' && !scheduled) throw bad('Pick a date and time to schedule the post.');
        const ids = Array.isArray(s.account_ids) ? [...new Set(s.account_ids.map(Number))] : [];
        const own = accountIdsOf(pid);
        if (ids.some((id) => !own.has(id))) throw bad('One of the chosen accounts is not part of this project.');
        return {
          body: V.str(s.body, 'Post text', { required: true, max: 10000 }),
          status,
          scheduled_at: scheduled,
          published_url: V.url(s.published_url, 'Link to the live post'),
          account_ids: JSON.stringify(ids),
          media_ids: cleanMedia(s.media_ids, pid),
          task_id: taskOf(s.task_id, pid),
        };
      },
      out: (r) => ({ ...r, account_ids: JSON.parse(r.account_ids || '[]'), media_ids: JSON.parse(r.media_ids || '[]') }),
    },
    accounts: {
      order: 'platform, name COLLATE NOCASE',
      clean: (s) => ({
        platform: V.oneOf(s.platform, 'Platform', PLATFORMS),
        name: V.str(s.name, 'Account name', { required: true, max: 120 }),
        url: V.url(s.url, 'Link', { required: true }),
      }),
      out: (r) => r,
    },
    templates: {
      order: 'name COLLATE NOCASE',
      clean: (s) => ({
        name: V.str(s.name, 'Template name', { required: true, max: 120 }),
        body: V.str(s.body, 'Template text', { required: true, max: 10000 }),
      }),
      out: (r) => r,
    },
    metrics: {
      order: 'date DESC, account_id',
      clean: (s, pid) => {
        const account = V.id(s.account_id, 'Account', { required: true });
        if (!accountIdsOf(pid).has(account)) throw bad('Pick one of this project\'s accounts.');
        const m = {
          account_id: account,
          date: V.date(s.date, 'Date', { required: true }),
          followers: V.int(s.followers, 'Followers'),
          reach: V.int(s.reach, 'Reach'),
          impressions: V.int(s.impressions, 'Impressions'),
          engagement: V.int(s.engagement, 'Engagement'),
          clicks: V.int(s.clicks, 'Link clicks'),
          notes: V.str(s.notes, 'Notes', { max: 500 }),
        };
        if (['followers', 'reach', 'impressions', 'engagement', 'clicks'].every((k) => m[k] == null)) throw bad('Enter at least one number.');
        return m;
      },
      out: (r) => r,
      conflict: 'There is already an entry for this account on that date. Edit that one instead.',
    },
  };

  const write = (kind, fn) => {
    try { return fn(); } catch (e) {
      if (ENTITIES[kind].conflict && /UNIQUE/.test(e.message)) throw new HttpError(409, ENTITIES[kind].conflict);
      throw e;
    }
  };

  for (const [kind, E] of Object.entries(ENTITIES)) {
    const label = kind === 'metrics' ? 'Entry' : kind[0].toUpperCase() + kind.slice(1, -1);
    const one = db.prepare(`SELECT * FROM ${kind} WHERE id = ? AND project_id = ?`);
    const getOne = (pid, id) => {
      const r = one.get(Number(id) || 0, pid);
      if (!r) throw notFound(label);
      return r;
    };

    route('GET', `/api/projects/:pid/${kind}`, (c) => {
      const p = getProject(c.params.pid, c.user);
      return db.prepare(`SELECT * FROM ${kind} WHERE project_id = ? ORDER BY ${E.order}`).all(p.id).map(E.out);
    });

    route('POST', `/api/projects/:pid/${kind}`, (c) => {
      const p = getProject(c.params.pid, c.user);
      const row = E.clean(c.body, p.id);
      const cols = Object.keys(row);
      const id = write(kind, () => db.prepare(`INSERT INTO ${kind} (project_id, created_by, ${cols.join(', ')}) VALUES (?, ?, ${cols.map(() => '?').join(', ')})`)
        .run(p.id, c.user.id, ...Object.values(row)).lastInsertRowid);
      return E.out(getOne(p.id, id));
    });

    route('PATCH', `/api/projects/:pid/${kind}/:id`, (c) => {
      const p = getProject(c.params.pid, c.user);
      const cur = E.out(getOne(p.id, c.params.id));
      const row = E.clean({ ...cur, ...c.body }, p.id, cur);
      const cols = Object.keys(row);
      write(kind, () => db.prepare(`UPDATE ${kind} SET ${cols.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ? AND project_id = ?`)
        .run(...Object.values(row), nowIso(), cur.id, p.id));
      return E.out(getOne(p.id, cur.id));
    });

    route('DELETE', `/api/projects/:pid/${kind}/:id`, (c) => {
      const p = getProject(c.params.pid, c.user);
      const cur = getOne(p.id, c.params.id);
      db.prepare(`DELETE FROM ${kind} WHERE id = ?`).run(cur.id);
      return { ok: true };
    });
  }

  // ---------- media ----------
  const mediaOut = (m) => ({ id: m.id, name: m.name, mime: m.mime, size: m.size, category: m.category, uploaded_by: m.uploaded_by, created_at: m.created_at, url: `/files/${m.id}` });
  const cleanCategory = (v) => V.str(v, 'Category', { max: 60 }).replace(/\s+/g, ' ');

  route('GET', '/api/projects/:pid/media', (c) => {
    const p = getProject(c.params.pid, c.user);
    return db.prepare('SELECT * FROM media WHERE project_id = ? ORDER BY id DESC').all(p.id).map(mediaOut);
  });

  route('POST', '/api/projects/:pid/media', async (c) => {
    const p = getProject(c.params.pid, c.user);
    const mime = (c.req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const ext = MEDIA_TYPES[mime];
    if (!ext) throw bad('Only images (PNG, JPG, GIF, WebP, AVIF), videos (MP4, WebM, MOV) and PDFs can be uploaded.', 415);
    if (Number(c.req.headers['content-length']) > maxUpload) throw bad(`Files can be at most ${Math.round(maxUpload / 1048576)} MB.`, 413);
    let name = 'upload';
    try { name = decodeURIComponent(String(c.req.headers['x-file-name'] || '')) || name; } catch { /* keep default */ }
    name = name.replace(/[\u0000-\u001f\\/]/g, '').trim().slice(0, 200) || `upload${ext}`;
    let category = '';
    try { category = cleanCategory(decodeURIComponent(String(c.req.headers['x-category'] || ''))); } catch (e) { if (e instanceof HttpError) throw e; }
    const stored = randomBytes(16).toString('hex') + ext;
    const tmp = join(uploadsDir, `${stored}.part`);
    let size = 0;
    const limit = new Transform({
      transform(chunk, _enc, cb) {
        size += chunk.length;
        cb(size > maxUpload ? bad(`Files can be at most ${Math.round(maxUpload / 1048576)} MB.`, 413) : null, chunk);
      },
    });
    try {
      await pipeline(c.req, limit, createWriteStream(tmp));
    } catch (e) {
      await unlink(tmp).catch(() => {});
      throw e instanceof HttpError ? e : bad('The upload did not finish. Try again.');
    }
    if (!size) {
      await unlink(tmp).catch(() => {});
      throw bad('That file is empty.');
    }
    await rename(tmp, join(uploadsDir, stored));
    const id = db.prepare('INSERT INTO media (project_id, name, mime, size, stored_name, category, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(p.id, name, mime, size, stored, category, c.user.id).lastInsertRowid;
    return mediaOut(db.prepare('SELECT * FROM media WHERE id = ?').get(id));
  }, { rawBody: true });

  // Rename a file or move it to another category (an empty category means "no category").
  route('PATCH', '/api/projects/:pid/media/:id', (c) => {
    const p = getProject(c.params.pid, c.user);
    const m = db.prepare('SELECT * FROM media WHERE id = ? AND project_id = ?').get(Number(c.params.id) || 0, p.id);
    if (!m) throw notFound('File');
    const name = c.body.name === undefined ? m.name : V.str(c.body.name, 'File name', { required: true, max: 200 }).replace(/[\u0000-\u001f\\/]/g, '');
    const category = c.body.category === undefined ? m.category : cleanCategory(c.body.category);
    db.prepare('UPDATE media SET name = ?, category = ? WHERE id = ?').run(name, category, m.id);
    return mediaOut(db.prepare('SELECT * FROM media WHERE id = ?').get(m.id));
  });

  route('DELETE', '/api/projects/:pid/media/:id', async (c) => {
    const p = getProject(c.params.pid, c.user);
    const m = db.prepare('SELECT * FROM media WHERE id = ? AND project_id = ?').get(Number(c.params.id) || 0, p.id);
    if (!m) throw notFound('File');
    tx(db, () => {
      db.prepare('DELETE FROM media WHERE id = ?').run(m.id);
      // Take the file out of the posts and tasks that used it, so they stay valid.
      for (const table of ['posts', 'tasks']) {
        const used = db.prepare(`SELECT x.id, x.media_ids FROM ${table} x WHERE x.project_id = ? AND EXISTS (SELECT 1 FROM json_each(x.media_ids) WHERE value = ?)`).all(p.id, m.id);
        const set = db.prepare(`UPDATE ${table} SET media_ids = ? WHERE id = ?`);
        for (const u of used) set.run(JSON.stringify(JSON.parse(u.media_ids).filter((id) => id !== m.id)), u.id);
      }
    });
    await unlink(join(uploadsDir, m.stored_name)).catch(() => {});
    return { ok: true };
  });

  route('GET', '/files/:id', async (c) => {
    const m = db.prepare('SELECT * FROM media WHERE id = ?').get(Number(c.params.id) || 0);
    if (!m || !canSee(m.project_id, c.user)) throw notFound('File');
    const file = join(uploadsDir, m.stored_name);
    try { await stat(file); } catch { throw notFound('File'); }
    await serveUpload(c.req, c.res, file, m);
  });
}
