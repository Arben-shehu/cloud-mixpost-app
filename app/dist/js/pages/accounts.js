// A project's social accounts. Each is a named link to the profile; clicking it opens the profile in a new tab.
import { PLATFORMS, api, emptyState, formDialog, html, icon, setHtml, t, toast } from '../lib.js';

const host = (url) => { try { return new URL(url).host.replace(/^www\./, ''); } catch { return url; } };

function accountDialog(ctx, account = null) {
  const base = `/projects/${ctx.pid}/accounts`;
  return formDialog({
    title: account ? t('Edit account') : t('Add an account'),
    fields: [
      { name: 'platform', label: t('Platform'), type: 'select', options: Object.entries(PLATFORMS).map(([value, p]) => ({ value, label: p.name })) },
      { name: 'name', label: t('Account name'), required: true, max: 120, placeholder: t('e.g. Square Software or @square.al') },
      { name: 'url', label: t('Link to the profile or page'), type: 'url', required: true, placeholder: 'https://www.instagram.com/…' },
    ],
    values: account || { platform: 'instagram' },
    submit: account ? t('Save') : t('Add account'),
    onSubmit: (v) => api(account ? `${base}/${account.id}` : base, { method: account ? 'PATCH' : 'POST', body: v }),
    onDelete: account ? () => api(`${base}/${account.id}`, { method: 'DELETE' }).then(() => ({ deleted: true })) : null,
    deleteLabel: t('Remove account'),
  });
}

export async function render(main, ctx) {
  let accounts = await api(`/projects/${ctx.pid}/accounts`);
  const draw = () => setHtml(main, html`
    <div class="page">
      <div class="page-head">
        <div>
          <h2 class="page-title">${t('Social accounts')}</h2>
          <p class="muted">${t('The profiles this project posts to. Open one to post on it, then record the post as published.')}</p>
        </div>
        ${accounts.length ? html`<div class="page-actions"><button class="btn btn-primary" type="button" data-add>${icon.plus}${t('Add account')}</button></div>` : ''}
      </div>
      ${accounts.length ? html`<div class="acc-grid">${accounts.map((a) => html`
        <article class="acc-card">
          <a class="acc-open" href="${a.url}" target="_blank" rel="noopener noreferrer" title="${t('Open {name} in a new tab', { name: a.name })}">
            <span class="acc-badge" aria-hidden="true">${PLATFORMS[a.platform]?.badge}</span>
            <span class="acc-text"><b>${a.name}</b><span class="muted">${PLATFORMS[a.platform]?.name} · ${host(a.url)}</span></span>
            ${icon.external}
          </a>
          <button class="icon-btn sm acc-edit" type="button" data-edit="${a.id}" aria-label="${t('Edit {name}', { name: a.name })}">${icon.edit}</button>
        </article>`)}</div>
      <p class="f-hint note">${icon.link} ${t("Posting straight from here would need each network's developer app and API keys. Until those exist, accounts are links: you post on the platform and keep the record here.")}</p>`
      : emptyState({
        ic: icon.accounts, title: t('No accounts yet'),
        text: t('Add the Facebook, Instagram, LinkedIn, TikTok and other profiles for this project. Each one opens straight to the profile.'),
        actions: html`<button class="btn btn-primary" type="button" data-add>${icon.plus}${t('Add the first account')}</button>`,
      })}
    </div>`);

  main.onclick = async (e) => {
    if (e.target.closest('[data-add]')) {
      const res = await accountDialog(ctx);
      if (res) { accounts.push(res); toast(t('Account added.')); draw(); }
    }
    const ed = e.target.closest('[data-edit]');
    if (ed) {
      const a = accounts.find((x) => x.id === Number(ed.dataset.edit));
      const res = await accountDialog(ctx, a);
      if (res) {
        accounts = res.deleted ? accounts.filter((x) => x.id !== a.id) : accounts.map((x) => (x.id === a.id ? res : x));
        toast(res.deleted ? t('Account removed.') : t('Account saved.'));
        draw();
      }
    }
  };
  draw();
}
