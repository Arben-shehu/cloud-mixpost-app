// Task board for a project: To do / In progress / Done, with assignees, due dates and priority.
import { $, $$, api, dueLabel, fmtDate, formDialog, html, icon, initials, setHtml, t, toast } from '../lib.js';
import { mediaField } from './media.js';
import { POST_STATUS, openPostDialog } from './posts.js';

export const STATUSES = [['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']];
const PRIORITIES = [['normal', 'Normal'], ['high', 'High'], ['low', 'Low']];

// Who can be given tasks here: the project's members and admins (admins see every project).
const onProject = (ctx, u) => u.role === 'admin' || ctx.project.member_ids.includes(u.id);

function taskFields(ctx, task) {
  const people = ctx.users.filter((u) => (u.active && onProject(ctx, u)) || u.id === task?.assignee_id);
  return [
    { name: 'title', label: t('Task'), required: true, max: 200, placeholder: t('What needs doing?') },
    { name: 'notes', label: t('Notes'), type: 'textarea', rows: 4, optional: true, max: 5000, placeholder: t('Details, links, briefs…') },
    { name: 'status', label: t('Status'), type: 'select', half: true, options: STATUSES.map(([value, label]) => ({ value, label: t(label) })) },
    { name: 'priority', label: t('Priority'), type: 'select', half: true, options: PRIORITIES.map(([value, label]) => ({ value, label: t(label) })) },
    { name: 'assignee_id', label: t('Assigned to'), type: 'select', half: true, options: [{ value: '', label: t('Nobody yet') }, ...people.map((u) => ({ value: u.id, label: u.id === ctx.me.id ? `${u.name} (${t('me')})` : u.name }))] },
    { name: 'due_date', label: t('Due date'), type: 'date', half: true, optional: true },
  ];
}

// Resolves with the saved task, { deleted: true }, or null when cancelled.
export async function openTaskDialog(ctx, task = null, defaults = {}) {
  const base = `/projects/${ctx.pid}/tasks`;
  const [media, allPosts] = await Promise.all([api(`/projects/${ctx.pid}/media`), task ? api(`/projects/${ctx.pid}/posts`) : []]);
  const files = mediaField(ctx, media, task?.media_ids || [], { label: t('Photos and files'), doneLabel: t('Attach') });
  let posts = allPosts.filter((p) => p.task_id === task?.id);
  return formDialog({
    title: task ? t('Edit task') : t('New task'),
    fields: taskFields(ctx, task),
    values: task || { status: 'todo', priority: 'normal', assignee_id: '', ...defaults },
    submit: task ? t('Save') : t('Add task'),
    extra: html`${files.markup}
      ${task ? html`<div class="field task-posts">
        <span class="f-label">${t('Posts for this task')}</span>
        <div class="tp-list" data-task-posts></div>
        <button class="btn btn-outline btn-sm" type="button" data-task-post>${icon.plus}${t('Make a post from this task')}</button>
      </div>` : html`<p class="f-hint">${t('After saving, open the task again to make a post from it with these files.')}</p>`}
      ${task ? html`<p class="meta-line">${t('Added by {name} on {date}', { name: ctx.userName(task.created_by) || t('someone'), date: fmtDate(task.created_at, { year: true }) })}</p>` : ''}`,
    onOpen: (d) => {
      files.wire(d);
      if (!task) return;
      const list = $('[data-task-posts]', d);
      const draw = () => setHtml(list, posts.length ? html`${posts.map((p) => html`
        <button class="tp-row" type="button" data-open-post="${p.id}"><span class="tp-body">${p.body}</span><span class="pill pill-${p.status}">${t(POST_STATUS[p.status])}</span></button>`)}`
        : html`<p class="f-hint">${t('No posts yet. The post starts with this task’s files; pick the platforms and a template there.')}</p>`);
      draw();
      d.addEventListener('click', async (e) => {
        const open = e.target.closest('[data-open-post]');
        const make = e.target.closest('[data-task-post]');
        if (!open && !make) return;
        const before = open ? posts.find((p) => p.id === Number(open.dataset.openPost)) : null;
        const res = await openPostDialog(ctx, before, { task_id: task.id, media_ids: files.ids() });
        if (!res) return;
        posts = res.deleted ? posts.filter((p) => p.id !== before.id) : before ? posts.map((p) => (p.id === before.id ? res : p)) : [...posts, res];
        toast(res.deleted ? t('Post deleted.') : t('Post saved.'));
        draw();
      });
    },
    onSubmit: (v) => api(task ? `${base}/${task.id}` : base, {
      method: task ? 'PATCH' : 'POST',
      body: { ...v, assignee_id: v.assignee_id || null, due_date: v.due_date || null, media_ids: files.ids() },
    }),
    onDelete: task ? () => api(`${base}/${task.id}`, { method: 'DELETE' }).then(() => ({ deleted: true })) : null,
    deleteLabel: t('Delete task'),
  });
}

export async function render(main, ctx) {
  let tasks = await api(`/projects/${ctx.pid}/tasks`);
  let query = '';
  let who = localStorage.getItem('sm.tasks.who') || 'all';
  if (who !== 'all' && who !== 'me' && who !== 'none' && !ctx.users.some((u) => String(u.id) === who && onProject(ctx, u))) who = 'all';
  let showAllDone = false;

  setHtml(main, html`
    <div class="toolbar">
      <label class="search">${icon.search}<input type="search" placeholder="${t('Search tasks')}" aria-label="${t('Search tasks')}" data-q></label>
      <label class="select-label">${t('Show')}
        <select class="select" data-who>
          <option value="all">${t("Everyone's tasks")}</option>
          <option value="me">${t('Assigned to me')}</option>
          <option value="none">${t('Not assigned')}</option>
          ${ctx.users.filter((u) => u.active && u.id !== ctx.me.id && onProject(ctx, u)).map((u) => html`<option value="${u.id}">${u.name}</option>`)}
        </select>
      </label>
      <span class="grow"></span>
      <button class="btn btn-primary" type="button" data-new="todo">${icon.plus}${t('New task')}</button>
    </div>
    <div class="board" id="board"></div>`);
  $('[data-who]', main).value = who;

  const visible = (task) => {
    if (query && !`${task.title} ${task.notes}`.toLowerCase().includes(query)) return false;
    if (who === 'me') return task.assignee_id === ctx.me.id;
    if (who === 'none') return !task.assignee_id;
    if (who !== 'all') return String(task.assignee_id) === who;
    return true;
  };

  const card = (task) => {
    const due = task.status === 'done' ? { text: task.due_date ? fmtDate(task.due_date) : '', cls: '' } : dueLabel(task.due_date);
    const name = ctx.userName(task.assignee_id);
    return html`
      <article class="task-card${task.priority === 'high' ? ' is-high' : ''}${task.status === 'done' ? ' is-done' : ''}" draggable="true" tabindex="0" data-id="${task.id}" aria-label="${task.title}">
        <div class="tc-title">${task.title}</div>
        <div class="tc-meta">
          ${task.priority === 'high' ? html`<span class="prio">${icon.flag}${t('High')}</span>` : task.priority === 'low' ? html`<span class="prio is-low">${t('Low')}</span>` : ''}
          ${due.text && task.due_date ? html`<span class="due ${due.cls}">${due.cls === 'is-late' ? icon.warn : icon.clock}${due.text}</span>` : ''}
          ${task.notes ? html`<span class="has-notes" title="${t('Has notes')}">${icon.posts}</span>` : ''}
          ${task.media_ids.length ? html`<span class="has-notes has-files" title="${t('{n} attached files', { n: task.media_ids.length })}">${icon.media}${task.media_ids.length}</span>` : ''}
          <span class="grow"></span>
          ${name ? html`<span class="avatar sm" title="${name}">${initials(name)}</span>` : ''}
        </div>
      </article>`;
  };

  const drawBoard = () => {
    const shown = tasks.filter(visible);
    setHtml($('#board', main), html`${STATUSES.map(([status, label]) => {
      let col = shown.filter((task) => task.status === status);
      const total = col.length;
      if (status === 'done') {
        col = col.sort((a, b) => (b.updated_at || b.created_at).localeCompare(a.updated_at || a.created_at));
        if (!showAllDone) col = col.slice(0, 15);
      }
      return html`
        <section class="column" data-status="${status}" aria-label="${t(label)}">
          <header class="column-head"><h3>${t(label)}</h3><span class="count">${total}</span></header>
          <div class="column-body" data-drop="${status}">
            ${col.map(card)}
            ${status === 'done' && total > col.length ? html`<button class="link-btn more" type="button" data-more>${t('Show all {n} done tasks', { n: total })}</button>` : ''}
            ${total === 0 ? html`<p class="column-empty">${query || who !== 'all' ? t('No matching tasks') : status === 'done' ? t('Finished tasks land here') : t('Nothing here')}</p>` : ''}
          </div>
          ${status !== 'done' ? html`<button class="column-add" type="button" data-new="${status}">${icon.plus}${t('Add task')}</button>` : ''}
        </section>`;
    })}`);
  };

  const edit = async (task) => {
    const res = await openTaskDialog(ctx, task);
    if (!res) return;
    tasks = res.deleted ? tasks.filter((x) => x.id !== task.id) : tasks.map((x) => (x.id === task.id ? res : x));
    toast(res.deleted ? t('Task deleted.') : t('Task saved.'));
    drawBoard();
  };

  main.onclick = async (e) => {
    const add = e.target.closest('[data-new]');
    if (add) {
      const res = await openTaskDialog(ctx, null, { status: add.dataset.new, assignee_id: who === 'me' ? ctx.me.id : '' });
      if (res) { tasks.push(res); toast(t('Task added.')); drawBoard(); }
      return;
    }
    if (e.target.closest('[data-more]')) { showAllDone = true; drawBoard(); return; }
    const c = e.target.closest('.task-card');
    if (c) edit(tasks.find((x) => x.id === Number(c.dataset.id)));
  };
  main.onkeydown = (e) => {
    const c = e.target.closest?.('.task-card');
    if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); edit(tasks.find((x) => x.id === Number(c.dataset.id))); }
  };
  $('[data-q]', main).addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); drawBoard(); });
  $('[data-who]', main).addEventListener('change', (e) => { who = e.target.value; localStorage.setItem('sm.tasks.who', who); drawBoard(); });

  // drag a card to another column to change its status
  let dragId = null;
  main.ondragstart = (e) => {
    const c = e.target.closest?.('.task-card');
    if (!c) return;
    dragId = Number(c.dataset.id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(dragId));
    c.classList.add('is-dragging');
  };
  main.ondragend = () => { dragId = null; $$('.is-dragging,.is-over', main).forEach((el) => el.classList.remove('is-dragging', 'is-over')); };
  main.ondragover = (e) => {
    const col = e.target.closest?.('.column');
    if (!col || dragId == null) return;
    e.preventDefault();
    $$('.column.is-over', main).forEach((el) => el !== col && el.classList.remove('is-over'));
    col.classList.add('is-over');
  };
  main.ondrop = async (e) => {
    const col = e.target.closest?.('.column');
    if (!col || dragId == null) return;
    e.preventDefault();
    const task = tasks.find((x) => x.id === dragId);
    const status = col.dataset.status;
    if (!task || task.status === status) return;
    const before = task.status;
    task.status = status;
    drawBoard();
    try {
      const saved = await api(`/projects/${ctx.pid}/tasks/${task.id}`, { method: 'PATCH', body: { status } });
      Object.assign(task, saved);
    } catch (err) {
      task.status = before;
      drawBoard();
      toast(err.message, 'error');
    }
  };

  drawBoard();
  const open = new URLSearchParams(location.search).get('task');
  if (open) {
    history.replaceState(null, '', location.pathname);
    const found = tasks.find((x) => x.id === Number(open));
    if (found) edit(found);
  }
}
