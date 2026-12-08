// All projects: one card per company project, plus the tasks assigned to me across them.
import { PROJECT_COLORS, api, dueLabel, emptyState, formDialog, html, icon, setHtml, t } from '../lib.js';

export const projectFields = () => [
  { name: 'name', label: t('Project name'), required: true, max: 100, placeholder: t('e.g. Square Software, a client, a campaign') },
  { name: 'description', label: t('Description'), type: 'textarea', rows: 3, optional: true, max: 1000, placeholder: t('What is this project about?') },
  { name: 'color', label: t('Colour'), type: 'swatches', options: PROJECT_COLORS },
];

export function newProjectDialog() {
  return formDialog({
    title: t('New project'),
    fields: projectFields(),
    submit: t('Create project'),
    onSubmit: (v) => api('/projects', { method: 'POST', body: v }),
  });
}

const stat = (label, n, cls = '') => html`<div class="pc-stat ${cls}"><dd>${n}</dd><dt>${label}</dt></div>`;

const card = (p) => html`
  <a class="project-card" href="/p/${p.id}">
    <span class="pc-bar" style="background:${p.color}"></span>
    <h3>${p.name}</h3>
    <p class="pc-desc">${p.description || t('No description yet.')}</p>
    <dl class="pc-stats">
      ${stat(t('Open tasks'), p.open_tasks)}
      ${p.overdue_tasks ? stat(t('Late'), p.overdue_tasks, 'is-late') : ''}
      ${stat(t('Scheduled posts'), p.scheduled_posts)}
      ${stat(t('Accounts'), p.accounts)}
    </dl>
  </a>`;

const taskRow = (task) => {
  const due = dueLabel(task.due_date);
  return html`<li><a class="row" href="/p/${task.project_id}/tasks?task=${task.id}">
    <span class="dot" style="background:${task.project_color}"></span>
    <span class="row-main"><b>${task.title}</b><span class="muted">${task.project_name}${task.status === 'doing' ? ` · ${t('In progress')}` : ''}</span></span>
    <span class="due ${due.cls}">${due.cls === 'is-late' ? icon.warn : ''}${due.text}</span>
  </a></li>`;
};

export async function render(main) {
  let archived = false;
  const draw = async () => {
    const [projects, mine] = await Promise.all([api(`/projects${archived ? '?archived=1' : ''}`), archived ? [] : api('/my-tasks')]);
    setHtml(main, html`
      <div class="page">
        <div class="page-head">
          <div>
            <h2 class="page-title">${archived ? t('Archived projects') : t('Projects')}</h2>
            <p class="muted">${t('Each project has its own tasks, posts, calendar, social accounts and analytics.')}</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-outline" type="button" data-archived>${archived ? t('Show active projects') : t('Show archived')}</button>
            ${archived ? '' : html`<button class="btn btn-primary" type="button" data-new-project>${icon.plus}${t('New project')}</button>`}
          </div>
        </div>
        ${projects.length ? html`<div class="project-grid">${projects.map(card)}</div>`
          : archived ? html`<p class="muted">${t('No archived projects.')}</p>`
          : emptyState({ ic: icon.grid, title: t('No projects yet'), text: t('Create a project for each brand, client or campaign you market. Tasks, posts and numbers are kept per project.'), actions: html`<button class="btn btn-primary" type="button" data-new-project>${icon.plus}${t('Create the first project')}</button>` })}
        ${archived ? '' : html`
        <section class="section">
          <h3 class="section-title">${t('My open tasks')}</h3>
          ${mine.length ? html`<ul class="rows card">${mine.map(taskRow)}</ul>` : html`<p class="muted">${t('Nothing is assigned to you right now.')}</p>`}
        </section>`}
      </div>`);
  };
  main.onclick = async (e) => {
    if (e.target.closest('[data-archived]')) { archived = !archived; await draw(); }
    if (e.target.closest('[data-new-project]')) {
      const p = await newProjectDialog();
      if (p) location.href = `/p/${p.id}`;
    }
  };
  await draw();
}
