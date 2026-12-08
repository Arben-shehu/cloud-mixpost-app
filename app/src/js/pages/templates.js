// Reusable post texts for a project.
import { api, copyText, emptyState, formDialog, html, icon, setHtml, t, toast } from '../lib.js';
import { openPostDialog } from './posts.js';

function templateDialog(ctx, tpl = null) {
  const base = `/projects/${ctx.pid}/templates`;
  return formDialog({
    title: tpl ? t('Edit template') : t('New template'),
    wide: true,
    fields: [
      { name: 'name', label: t('Template name'), required: true, max: 120, placeholder: t('e.g. Weekly tip, Job opening, Event reminder') },
      { name: 'body', label: t('Text'), type: 'textarea', rows: 8, required: true, max: 10000, placeholder: t('Write the text. Use [brackets] for the parts you change each time.') },
    ],
    values: tpl || {},
    submit: tpl ? t('Save') : t('Create template'),
    onSubmit: (v) => api(tpl ? `${base}/${tpl.id}` : base, { method: tpl ? 'PATCH' : 'POST', body: v }),
    onDelete: tpl ? () => api(`${base}/${tpl.id}`, { method: 'DELETE' }).then(() => ({ deleted: true })) : null,
    deleteLabel: t('Delete template'),
  });
}

export async function render(main, ctx) {
  let templates = await api(`/projects/${ctx.pid}/templates`);
  const draw = () => setHtml(main, html`
    <div class="page">
      <div class="page-head">
        <div><h2 class="page-title">${t('Templates')}</h2><p class="muted">${t('Texts you post again and again. Start a new post from one in a click.')}</p></div>
        ${templates.length ? html`<div class="page-actions"><button class="btn btn-primary" type="button" data-new>${icon.plus}${t('New template')}</button></div>` : ''}
      </div>
      ${templates.length ? html`<div class="tpl-grid">${templates.map((tpl) => html`
        <article class="tpl-card card">
          <h3>${tpl.name}</h3>
          <p class="tpl-body">${tpl.body}</p>
          <div class="tpl-actions">
            <button class="btn btn-primary btn-sm" type="button" data-use="${tpl.id}">${t('Use in a post')}</button>
            <button class="icon-btn sm" type="button" data-copy="${tpl.id}" aria-label="${t('Copy text of {name}', { name: tpl.name })}" title="${t('Copy text')}">${icon.copy}</button>
            <button class="icon-btn sm" type="button" data-edit="${tpl.id}" aria-label="${t('Edit {name}', { name: tpl.name })}" title="${t('Edit')}">${icon.edit}</button>
          </div>
        </article>`)}</div>`
      : emptyState({
        ic: icon.templates, title: t('No templates yet'),
        text: t('Save the posts you write again and again as templates, then start a new post from one in a click.'),
        actions: html`<button class="btn btn-primary" type="button" data-new>${icon.plus}${t('Create a template')}</button>`,
      })}
    </div>`);

  const find = (id) => templates.find((x) => x.id === Number(id));
  main.onclick = async (e) => {
    if (e.target.closest('[data-new]')) {
      const res = await templateDialog(ctx);
      if (res) { templates.push(res); templates.sort((a, b) => a.name.localeCompare(b.name)); toast(t('Template saved.')); draw(); }
      return;
    }
    const use = e.target.closest('[data-use]');
    if (use && (await openPostDialog(ctx, null, { body: find(use.dataset.use).body }))) toast(t('Post saved. Find it under Posts.'));
    const cp = e.target.closest('[data-copy]');
    if (cp) copyText(find(cp.dataset.copy).body);
    const ed = e.target.closest('[data-edit]');
    if (ed) {
      const tpl = find(ed.dataset.edit);
      const res = await templateDialog(ctx, tpl);
      if (res) {
        templates = res.deleted ? templates.filter((x) => x.id !== tpl.id) : templates.map((x) => (x.id === tpl.id ? res : x));
        toast(res.deleted ? t('Template deleted.') : t('Template saved.'));
        draw();
      }
    }
  };
  draw();
}
