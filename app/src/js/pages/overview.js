// A project's home: headline numbers, upcoming tasks and the next posts.
import { PLATFORMS, api, dueLabel, fmtDateTime, html, icon, initials, setHtml, t, toast } from '../lib.js';
import { openTaskDialog } from './tasks.js';

const tile = (label, value, href, cls = '') => html`
  <a class="stat ${cls}" href="${href}"><span class="stat-label">${cls === 'is-late' && value ? icon.warn : ''}${label}</span><span class="stat-value">${value}</span></a>`;

export async function render(main, ctx) {
  const [data, accounts] = await Promise.all([api(`/projects/${ctx.pid}/overview`), api(`/projects/${ctx.pid}/accounts`)]);
  const p = ctx.project;
  const c = data.counts;
  const acc = (id) => accounts.find((a) => a.id === id);

  setHtml(main, html`
    <div class="page">
      <div class="page-head">
        <div>
          <h2 class="page-title"><span class="dot lg" style="background:${p.color}"></span>${p.name}</h2>
          ${p.description ? html`<p class="muted">${p.description}</p>` : ''}
        </div>
        <div class="page-actions">
          <button class="btn btn-outline" type="button" data-new-task>${icon.plus}${t('New task')}</button>
          <button class="btn btn-primary" type="button" data-new-post>${icon.plus}${t('New post')}</button>
        </div>
      </div>

      <div class="stats">
        ${tile(t('Open tasks'), c.open_tasks, ctx.url('tasks'))}
        ${tile(t('Late tasks'), c.overdue_tasks, ctx.url('tasks'), c.overdue_tasks ? 'is-late' : '')}
        ${tile(t('Posts scheduled, next 7 days'), c.scheduled_7d, ctx.url('calendar'))}
        ${tile(t('Published, last 30 days'), c.published_30d, ctx.url('posts'))}
      </div>

      ${c.accounts ? '' : html`
      <div class="callout">
        ${icon.accounts}
        <div><b>${t("Add this project's social accounts")}</b><p class="muted">${t('Link each Facebook, Instagram, LinkedIn or other profile, so posts and analytics can point to them.')}</p></div>
        <a class="btn btn-outline btn-sm" href="${ctx.url('accounts')}">${t('Add accounts')}</a>
      </div>`}

      <div class="cols">
        <section class="card">
          <div class="card-head"><h3>${t('Upcoming tasks')}</h3><a class="link" href="${ctx.url('tasks')}">${t('All tasks')}</a></div>
          ${data.tasks.length ? html`<ul class="rows">${data.tasks.map((task) => {
            const due = dueLabel(task.due_date);
            return html`<li class="row">
              <button class="tick" type="button" data-done="${task.id}" aria-label="${t('Mark “{title}” as done', { title: task.title })}">${icon.check}</button>
              <a class="row-main" href="${ctx.url('tasks')}?task=${task.id}"><b>${task.title}</b><span class="muted">${task.status === 'doing' ? t('In progress') : t('To do')}${task.priority === 'high' ? ` · ${t('High priority')}` : ''}</span></a>
              ${task.assignee_id ? html`<span class="avatar sm" title="${ctx.userName(task.assignee_id)}">${initials(ctx.userName(task.assignee_id))}</span>` : ''}
              <span class="due ${due.cls}">${due.cls === 'is-late' ? icon.warn : ''}${due.text}</span>
            </li>`;
          })}</ul>` : html`<p class="card-empty">${t('No open tasks.')} <button class="link-btn" type="button" data-new-task>${t('Add one')}</button></p>`}
        </section>
        <section class="card">
          <div class="card-head"><h3>${t('Next posts')}</h3><a class="link" href="${ctx.url('calendar')}">${t('Calendar')}</a></div>
          ${data.posts.length ? html`<ul class="rows">${data.posts.map((post) => html`<li class="row">
              <a class="row-main" href="${ctx.url('posts')}?post=${post.id}"><b class="clamp1">${post.body}</b>
              <span class="muted">${fmtDateTime(post.scheduled_at)}${post.status === 'draft' ? ` · ${t('Draft')}` : ''}</span></a>
              <span class="badges">${post.account_ids.map(acc).filter(Boolean).map((a) => html`<span class="pbadge" title="${a.name}">${PLATFORMS[a.platform]?.badge}</span>`)}</span>
            </li>`)}</ul>` : html`<p class="card-empty">${t('Nothing scheduled.')} <button class="link-btn" type="button" data-new-post>${t('Plan a post')}</button></p>`}
        </section>
      </div>
    </div>`);

  main.onclick = async (e) => {
    if (e.target.closest('[data-new-task]')) {
      if (await openTaskDialog(ctx)) { toast(t('Task added.')); ctx.rerender(); }
    }
    const done = e.target.closest('[data-done]');
    if (done) {
      done.disabled = true;
      try {
        await api(`/projects/${ctx.pid}/tasks/${done.dataset.done}`, { method: 'PATCH', body: { status: 'done' } });
        toast(t('Task done.'));
        ctx.rerender();
      } catch (err) { toast(err.message, 'error'); done.disabled = false; }
    }
  };
}
