// MCP (Model Context Protocol) over HTTP at /mcp: every API action as a tool, run as the key's owner.
// `call(method, path, body)` runs an API route in-process, with the same checks as the web app.

const str = (description) => ({ type: 'string', description });
const int = (description) => ({ type: 'integer', description });
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const pid = { project_id: int('Project ID') };

const FIELDS = {
  tasks: {
    title: str('Task title'), notes: str('Notes'),
    status: { type: 'string', enum: ['todo', 'doing', 'done'] },
    priority: { type: 'string', enum: ['low', 'normal', 'high'] },
    assignee_id: { type: ['integer', 'null'], description: 'User ID from list_users' },
    due_date: { type: ['string', 'null'], description: 'YYYY-MM-DD' },
    media_ids: { type: 'array', items: { type: 'integer' }, description: 'Attached photos/PDFs (IDs from list_media)' },
  },
  posts: {
    body: str('Post text'),
    status: { type: 'string', enum: ['draft', 'scheduled', 'published'], description: 'scheduled needs scheduled_at' },
    scheduled_at: { type: ['string', 'null'], description: 'ISO date-time with zone, e.g. 2026-12-15T10:00:00+01:00' },
    published_url: str('Link to the live post (set when published)'),
    account_ids: { type: 'array', items: { type: 'integer' }, description: "IDs from this project's accounts" },
    media_ids: { type: 'array', items: { type: 'integer' }, description: 'Photos/videos of this post, in carousel order (IDs from list_media)' },
    task_id: { type: ['integer', 'null'], description: 'The task this post was made for (from list_tasks)' },
  },
  accounts: {
    platform: { type: 'string', enum: ['facebook', 'instagram', 'linkedin', 'tiktok', 'x', 'youtube', 'threads', 'pinterest', 'website', 'other'] },
    name: str('Account name / handle'), url: str('Profile URL'),
  },
  templates: { name: str('Template name'), body: str('Template text') },
  metrics: {
    account_id: int('Account ID'), date: str('YYYY-MM-DD'),
    followers: int('Followers'), reach: int('Reach'), impressions: int('Impressions'),
    engagement: int('Engagement'), clicks: int('Link clicks'), notes: str('Notes'),
  },
};
const REQUIRED = { tasks: ['title'], posts: ['body'], accounts: ['platform', 'name', 'url'], templates: ['name', 'body'], metrics: ['account_id', 'date'] };
const SINGULAR = { tasks: 'task', posts: 'post', accounts: 'account', templates: 'template', metrics: 'metric' };
const BRAND = ['business_name', 'mission', 'audience', 'tone', 'personality', 'hashtags', 'avoid', 'notes'];

const TOOLS = {
  whoami: { description: 'The user this key belongs to.', schema: obj({}), run: (call) => call('GET', '/api/me') },
  update_my_profile: {
    description: 'Change my display name or language (sq/en).',
    schema: obj({ name: str('Name'), lang: { type: 'string', enum: ['sq', 'en'] } }),
    run: (call, a) => call('PATCH', '/api/me', a),
  },
  list_users: { description: 'Team members.', schema: obj({}), run: (call) => call('GET', '/api/users') },
  create_user: {
    description: 'Add a team member (admin only).',
    schema: obj({ name: str('Name'), email: str('Email'), password: str('Min 8 chars'), role: { type: 'string', enum: ['admin', 'member'] } }, ['name', 'email', 'password']),
    run: (call, a) => call('POST', '/api/users', a),
  },
  update_user: {
    description: 'Edit a team member: name, email, role, active, password (admin only).',
    schema: obj({ user_id: int('User ID'), name: str('Name'), email: str('Email'), role: { type: 'string', enum: ['admin', 'member'] }, active: { type: 'boolean' }, password: str('New password') }, ['user_id']),
    run: (call, { user_id, ...a }) => call('PATCH', `/api/users/${user_id}`, a),
  },
  list_projects: {
    description: 'Projects with counts (open/overdue tasks, scheduled posts, accounts).',
    schema: obj({ archived: { type: 'boolean', description: 'List archived projects instead' } }),
    run: (call, a) => call('GET', `/api/projects${a.archived ? '?archived=1' : ''}`),
  },
  get_project: { description: 'One project, including brand voice, owner (created_by) and member_ids.', schema: obj(pid, ['project_id']), run: (call, a) => call('GET', `/api/projects/${a.project_id}`) },
  project_overview: { description: 'Project dashboard summary.', schema: obj(pid, ['project_id']), run: (call, a) => call('GET', `/api/projects/${a.project_id}/overview`) },
  create_project: {
    description: 'Create a project.',
    schema: obj({ name: str('Project name'), description: str('Description'), color: str('Hex colour, e.g. #111114') }, ['name']),
    run: (call, a) => call('POST', '/api/projects', a),
  },
  update_project: {
    description: 'Edit a project: name, description, color, archived, brand voice.',
    schema: obj({
      ...pid, name: str('Name'), description: str('Description'), color: str('Hex colour'), archived: { type: 'boolean' },
      brand: obj(Object.fromEntries(BRAND.map((k) => [k, str(k)]))),
    }, ['project_id']),
    run: (call, { project_id, ...a }) => call('PATCH', `/api/projects/${project_id}`, a),
  },
  delete_project: {
    description: 'Permanently delete a project and everything in it (admin only). Cannot be undone.',
    schema: obj(pid, ['project_id']), run: (call, a) => call('DELETE', `/api/projects/${a.project_id}`),
  },
  add_project_member: {
    description: 'Give a team member access to a project (project owner or admin). They then see and work in it.',
    schema: obj({ ...pid, user_id: int('User ID from list_users') }, ['project_id', 'user_id']),
    run: (call, a) => call('POST', `/api/projects/${a.project_id}/members`, { user_id: a.user_id }),
  },
  remove_project_member: {
    description: "Take a member's access to a project away (project owner or admin).",
    schema: obj({ ...pid, user_id: int('User ID') }, ['project_id', 'user_id']),
    run: (call, a) => call('DELETE', `/api/projects/${a.project_id}/members/${a.user_id}`),
  },
  my_tasks: { description: 'Open tasks assigned to me across projects.', schema: obj({}), run: (call) => call('GET', '/api/my-tasks') },
  list_media: { description: "Project's media library (file links are relative to https://sm.square.al).", schema: obj(pid, ['project_id']), run: (call, a) => call('GET', `/api/projects/${a.project_id}/media`) },
  update_media: {
    description: 'Rename a media file or set its category (empty string = no category).',
    schema: obj({ ...pid, media_id: int('Media ID'), name: str('File name'), category: str('Category, e.g. "Logos" or "Event 2026"') }, ['project_id', 'media_id']),
    run: (call, { project_id, media_id, ...a }) => call('PATCH', `/api/projects/${project_id}/media/${media_id}`, a),
  },
  delete_media: {
    description: 'Delete a media file.',
    schema: obj({ ...pid, media_id: int('Media ID') }, ['project_id', 'media_id']),
    run: (call, a) => call('DELETE', `/api/projects/${a.project_id}/media/${a.media_id}`),
  },
};

for (const [kind, fields] of Object.entries(FIELDS)) {
  const one = SINGULAR[kind];
  const idKey = `${one}_id`;
  TOOLS[`list_${kind}`] = { description: `List a project's ${kind}.`, schema: obj(pid, ['project_id']), run: (call, a) => call('GET', `/api/projects/${a.project_id}/${kind}`) };
  TOOLS[`create_${one}`] = {
    description: `Create a ${one} in a project.`, schema: obj({ ...pid, ...fields }, ['project_id', ...REQUIRED[kind]]),
    run: (call, { project_id, ...a }) => call('POST', `/api/projects/${project_id}/${kind}`, a),
  };
  TOOLS[`update_${one}`] = {
    description: `Edit a ${one}; only the fields you pass change.`, schema: obj({ ...pid, [idKey]: int(`${one} ID`), ...fields }, ['project_id', idKey]),
    run: (call, { project_id, [idKey]: id, ...a }) => call('PATCH', `/api/projects/${project_id}/${kind}/${id}`, a),
  };
  TOOLS[`delete_${one}`] = {
    description: `Delete a ${one}.`, schema: obj({ ...pid, [idKey]: int(`${one} ID`) }, ['project_id', idKey]),
    run: (call, a) => call('DELETE', `/api/projects/${a.project_id}/${kind}/${a[idKey]}`),
  };
}

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

// Returns the JSON-RPC response, or null for a notification (answered with 202).
export async function handleMcp(m, call) {
  if (m?.jsonrpc !== '2.0' || typeof m.method !== 'string') return rpcError(m?.id, -32600, 'Invalid request');
  if (m.id === undefined) return null;
  const ok = (result) => ({ jsonrpc: '2.0', id: m.id, result });
  switch (m.method) {
    case 'initialize': {
      const v = m.params?.protocolVersion;
      return ok({ protocolVersion: VERSIONS.includes(v) ? v : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'square-marketing', version: '1.0.0' } });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: t.schema })) });
    case 'tools/call': {
      const t = Object.hasOwn(TOOLS, m.params?.name) ? TOOLS[m.params.name] : null;
      if (!t) return rpcError(m.id, -32602, `Unknown tool: ${m.params?.name}`);
      const args = m.params.arguments || {};
      // IDs go into URL paths: only whole numbers, so an argument can't reach another route.
      const badId = Object.keys(args).find((k) => k.endsWith('_id') && args[k] !== null && !Number.isInteger(args[k]));
      if (badId) return ok({ content: [{ type: 'text', text: `${badId} must be a whole number.` }], isError: true });
      try {
        const out = await t.run(call, args);
        return ok({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] });
      } catch (e) {
        if (!e.status) console.error(e); // not an HttpError: a bug, keep the details in the log
        return ok({ content: [{ type: 'text', text: e.status ? e.message : 'Something went wrong on the server.' }], isError: true });
      }
    }
    default:
      return rpcError(m.id, -32601, `Method not found: ${m.method}`);
  }
}
