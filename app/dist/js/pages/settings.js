// Project details, its brand voice (the guide everyone writes posts by), and archive / delete.
import { $, PROJECT_COLORS, api, confirmDialog, html, icon, initials, setHtml, t, toast } from '../lib.js';

const BRAND = [
  ['business_name', 'Name people know it by', 'input', 'e.g. Square Software'],
  ['mission', 'What it does and why', 'area', 'One or two sentences.'],
  ['audience', 'Who we talk to', 'area', 'e.g. CTOs and founders of growing companies in the Balkans and EU'],
  ['tone', 'Tone of voice', 'area', 'e.g. confident, plain-spoken, warm; never salesy'],
  ['personality', 'If the brand were a person', 'area', ''],
  ['hashtags', 'Hashtags we use', 'input', '#SquareSoftware #Tirana'],
  ['avoid', 'Words and topics to avoid', 'area', ''],
  ['notes', 'Other notes for writers', 'area', 'Emoji use, languages, sign-offs…'],
];

export async function render(main, ctx) {
  const p = ctx.project;
  const b = p.brand || {};
  const progress = (n) => t('{n} of {total} filled in', { n, total: BRAND.length });
  const filled = () => BRAND.filter(([k]) => (b[k] || '').trim()).length;

  setHtml(main, html`
    <div class="page narrow">
      <form class="card form-card" data-form="project" novalidate>
        <h3>${t('Project')}</h3>
        <div class="field"><label class="f-label" for="p-name">${t('Project name')}</label><input id="p-name" name="name" maxlength="100" required value="${p.name}"></div>
        <div class="field"><label class="f-label" for="p-desc">${t('Description')} <span class="f-opt">${t('optional')}</span></label><textarea id="p-desc" name="description" rows="3" maxlength="1000">${p.description}</textarea></div>
        <div class="field"><span class="f-label">${t('Colour')}</span>
          <div class="f-swatches" role="radiogroup" aria-label="${t('Colour')}">${PROJECT_COLORS.map(([hex, name]) => html`<label class="swatch" title="${name}"><input type="radio" name="color" value="${hex}"${hex === p.color ? html` checked` : ''}><span style="background:${hex}"></span><b class="sr">${name}</b></label>`)}</div>
        </div>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-foot"><button class="btn btn-primary" type="submit">${t('Save project')}</button></div>
      </form>

      <section class="card form-card" data-members></section>

      <form class="card form-card" data-form="brand" novalidate>
        <h3>${t('Brand voice')}</h3>
        <p class="muted">${t('A short guide everyone on the project writes by. It shows up for anyone writing posts.')}</p>
        ${BRAND.map(([k, label, type, ph]) => html`<div class="field"><label class="f-label" for="b-${k}">${t(label)}</label>${type === 'area'
          ? html`<textarea id="b-${k}" name="${k}" rows="2" maxlength="3000" placeholder="${ph ? t(ph) : ''}">${b[k] || ''}</textarea>`
          : html`<input id="b-${k}" name="${k}" maxlength="3000" placeholder="${ph ? t(ph) : ''}" value="${b[k] || ''}">`}</div>`)}
        <p class="form-error" role="alert" hidden></p>
        <div class="form-foot"><span class="muted small" data-progress>${progress(filled())}</span><span class="grow"></span><button class="btn btn-primary" type="submit">${t('Save brand voice')}</button></div>
      </form>

      <section class="card form-card danger-zone">
        <h3>${t('Archive or delete')}</h3>
        <div class="dz-row">
          <div><b>${p.archived ? t('Bring this project back') : t('Archive this project')}</b><p class="muted">${p.archived ? t('It will show in the projects list again.') : t('Hides it from the projects list. Nothing is deleted and you can bring it back.')}</p></div>
          <button class="btn btn-outline" type="button" data-archive>${icon.archive}${p.archived ? t('Unarchive') : t('Archive')}</button>
        </div>
        ${ctx.isAdmin() ? html`<div class="dz-row">
          <div><b>${t('Delete this project')}</b><p class="muted">${t('Deletes its tasks, posts, accounts, numbers, templates and files for good.')}</p></div>
          <button class="btn btn-danger" type="button" data-delete>${icon.trash}${t('Delete project')}</button>
        </div>` : ''}
      </section>
    </div>`);

  // People on the project: the owner (who created it) or an admin adds and removes them.
  const membersBox = $('[data-members]', main);
  const drawMembers = () => {
    const pr = ctx.project;
    const canManage = ctx.isAdmin() || pr.created_by === ctx.me.id;
    const others = ctx.users.filter((u) => u.active && !pr.member_ids.includes(u.id));
    setHtml(membersBox, html`
      <h3>${t('People on this project')}</h3>
      <p class="muted">${t('Only these people and admins can see and work in this project.')}</p>
      <ul class="rows">${ctx.users.filter((u) => pr.member_ids.includes(u.id)).map((u) => html`
        <li class="row">
          <span class="avatar">${initials(u.name)}</span>
          <span class="row-main"><b>${u.name}${u.id === ctx.me.id ? ` (${t('you')})` : ''}</b><span class="muted">${u.email}</span></span>
          ${u.id === pr.created_by ? html`<span class="pill">${t('Owner')}</span>`
            : canManage ? html`<button class="icon-btn sm" type="button" data-remove-member="${u.id}" aria-label="${t('Remove {name} from the project', { name: u.name })}">${icon.trash}</button>` : ''}
        </li>`)}</ul>
      ${canManage && others.length ? html`<form class="form-foot" data-form="member">
        <label class="sr" for="m-add">${t('Person to add')}</label>
        <select class="select" id="m-add" name="user_id">${others.map((u) => html`<option value="${u.id}">${u.name}</option>`)}</select>
        <button class="btn btn-primary" type="submit">${icon.plus}${t('Add to project')}</button>
      </form>` : ''}`);
  };
  const changeMembers = async (path, method, msg) => {
    try {
      ctx.project = await api(`/projects/${p.id}/members${path}`, { method, body: method === 'POST' ? { user_id: Number(membersBox.querySelector('select').value) } : undefined });
      toast(msg);
      drawMembers();
    } catch (err) { toast(err.message, 'error'); }
  };
  membersBox.addEventListener('submit', (e) => {
    e.preventDefault();
    changeMembers('', 'POST', t('Added to the project.'));
  });
  drawMembers();

  const save = async (form, body, msg) => {
    const err = $('.form-error', form);
    const btn = $('[type=submit]', form);
    err.hidden = true;
    btn.disabled = true;
    try {
      ctx.project = await api(`/projects/${p.id}`, { method: 'PATCH', body });
      toast(msg);
      return true;
    } catch (e) {
      err.textContent = e.message;
      err.hidden = false;
      return false;
    } finally { btn.disabled = false; }
  };

  $('[data-form="project"]', main).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (await save(f, { name: f.elements.name.value, description: f.elements.description.value, color: $('input[name=color]:checked', f)?.value }, t('Project saved.'))) {
      document.title = `${t('Settings & brand')} · ${ctx.project.name} - Square Marketing`;
      await ctx.refreshProjects();
    }
  });
  const brandForm = $('[data-form="brand"]', main);
  brandForm.addEventListener('input', () => {
    $('[data-progress]', brandForm).textContent = progress(BRAND.filter(([k]) => brandForm.elements[k].value.trim()).length);
  });
  brandForm.addEventListener('submit', (e) => {
    e.preventDefault();
    save(brandForm, { brand: Object.fromEntries(BRAND.map(([k]) => [k, brandForm.elements[k].value])) }, t('Brand voice saved.'));
  });

  main.onclick = async (e) => {
    const rm = e.target.closest('[data-remove-member]');
    if (rm) changeMembers(`/${rm.dataset.removeMember}`, 'DELETE', t('Removed from the project.'));
    if (e.target.closest('[data-archive]')) {
      const archived = !ctx.project.archived;
      if (archived && !(await confirmDialog({ title: t('Archive this project?'), text: t('It will be hidden from the projects list. You can bring it back from “Show archived”.'), confirm: t('Archive') }))) return;
      try {
        await api(`/projects/${p.id}`, { method: 'PATCH', body: { archived } });
        location.href = archived ? '/projects' : location.pathname;
      } catch (err) { toast(err.message, 'error'); }
    }
    if (e.target.closest('[data-delete]')) {
      if (!(await confirmDialog({ title: t('Delete “{name}”?', { name: p.name }), text: t('Every task, post, account, number, template and file in it will be deleted for good. This cannot be undone.'), confirm: t('Delete project'), danger: true }))) return;
      try {
        await api(`/projects/${p.id}`, { method: 'DELETE' });
        location.href = '/projects';
      } catch (err) { toast(err.message, 'error'); }
    }
  };
}
