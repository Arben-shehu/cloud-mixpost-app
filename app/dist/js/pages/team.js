// Team (admins only): add people, change roles, reset passwords, turn accounts off.
import { api, formDialog, html, icon, initials, setHtml, t, toast } from '../lib.js';

const roleOpts = () => [
  { value: 'member', label: t('Member: works in the projects they are added to') },
  { value: 'admin', label: t('Admin: sees every project, manages the team and deletes projects') },
];

function memberDialog(user = null) {
  return formDialog({
    title: user ? t('Edit {name}', { name: user.name }) : t('Add a team member'),
    fields: [
      { name: 'name', label: t('Name'), required: true, max: 100 },
      { name: 'email', label: t('Email'), type: 'email', required: true, max: 200, autocomplete: 'off' },
      { name: 'role', label: t('Role'), type: 'select', options: roleOpts() },
      { name: 'password', label: user ? t('New password') : t('Password'), type: 'password', required: !user, optional: !!user, autocomplete: 'new-password',
        hint: user ? t('Leave empty to keep their current password. Setting one logs them out everywhere.') : t('At least 8 characters. Give it to them in person; they can change it under Your profile.') },
      ...(user ? [{ name: 'active', type: 'checkbox', text: t('Account is on (they can log in)') }] : []),
    ],
    values: user ? { ...user, password: '' } : { role: 'member' },
    submit: user ? t('Save') : t('Add member'),
    onSubmit: (v) => api(user ? `/users/${user.id}` : '/users', { method: user ? 'PATCH' : 'POST', body: user && !v.password ? { ...v, password: undefined } : v }),
  });
}

export async function render(main, ctx) {
  const draw = () => setHtml(main, html`
    <div class="page narrow">
      <div class="page-head">
        <div><h2 class="page-title">${t('Team')}</h2><p class="muted">${t('Everyone here can log in. Members work in the projects they are added to (under a project’s Settings); admins see all of them. There is no public sign-up: people get in only when an admin adds them.')}</p></div>
        <div class="page-actions"><button class="btn btn-primary" type="button" data-add>${icon.plus}${t('Add member')}</button></div>
      </div>
      <ul class="rows card">${ctx.users.map((u) => html`
        <li class="row${u.active ? '' : ' is-off'}">
          <span class="avatar">${initials(u.name)}</span>
          <span class="row-main"><b>${u.name}${u.id === ctx.me.id ? ` (${t('you')})` : ''}</b><span class="muted">${u.email}</span></span>
          <span class="pill${u.role === 'admin' ? ' pill-admin' : ''}">${u.role === 'admin' ? t('Admin') : t('Member')}</span>
          ${u.active ? '' : html`<span class="pill">${t('Turned off')}</span>`}
          <button class="icon-btn sm" type="button" data-edit="${u.id}" aria-label="${t('Edit {name}', { name: u.name })}">${icon.edit}</button>
        </li>`)}</ul>
    </div>`);

  main.onclick = async (e) => {
    if (e.target.closest('[data-add]')) {
      const u = await memberDialog();
      if (u) { ctx.users.push(u); toast(t('{name} can now log in.', { name: u.name })); draw(); }
    }
    const ed = e.target.closest('[data-edit]');
    if (ed) {
      const cur = ctx.users.find((u) => u.id === Number(ed.dataset.edit));
      const u = await memberDialog(cur);
      if (u) { ctx.users = ctx.users.map((x) => (x.id === u.id ? u : x)); toast(t('Saved.')); draw(); }
    }
  };
  draw();
}
