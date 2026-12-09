// Your profile: name, language, password and keys to connect Claude (MCP).
import { $, api, confirmDialog, copyText, fmtDateTime, html, setHtml, t, toast } from '../lib.js';
import { LANGS, lang, setLang } from '../i18n.js';

export async function render(main, ctx) {
  setHtml(main, html`
    <div class="page narrow">
      <form class="card form-card" data-form="name" novalidate>
        <h3>${t('Your details')}</h3>
        <div class="field"><label class="f-label" for="me-name">${t('Name')}</label><input id="me-name" name="name" maxlength="100" required value="${ctx.me.name}" autocomplete="name"></div>
        <div class="field"><label class="f-label" for="me-lang">${t('Language')}</label>
          <select id="me-lang" name="lang">${Object.entries(LANGS).map(([code, name]) => html`<option value="${code}"${code === lang ? html` selected` : ''}>${name}</option>`)}</select>
        </div>
        <div class="field"><span class="f-label">${t('Email')}</span><p class="muted">${ctx.me.email} · ${ctx.me.role === 'admin' ? t('Admin') : t('Member')}</p><p class="f-hint">${t('An admin can change your email under Team.')}</p></div>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-foot"><button class="btn btn-primary" type="submit">${t('Save')}</button></div>
      </form>
      <form class="card form-card" data-form="password" novalidate>
        <h3>${t('Change password')}</h3>
        <input type="text" name="username" autocomplete="username" value="${ctx.me.email}" hidden>
        <div class="field"><label class="f-label" for="pw-cur">${t('Current password')}</label><input id="pw-cur" name="current" type="password" required autocomplete="current-password"></div>
        <div class="field"><label class="f-label" for="pw-new">${t('New password')}</label><p class="f-hint">${t('At least 8 characters. You stay logged in here; other devices are logged out.')}</p><input id="pw-new" name="next" type="password" required minlength="8" autocomplete="new-password"></div>
        <p class="form-error" role="alert" hidden></p>
        <div class="form-foot"><button class="btn btn-primary" type="submit">${t('Change password')}</button></div>
      </form>
      <section class="card form-card" data-mcp>
        <h3>${t('Connect to Claude')}</h3>
        <p class="muted">${t('Give Claude access to Square Marketing as you: it can read and change projects, posts, tasks, accounts and analytics, with the same rights you have. Each key is personal; delete it to cut access.')}</p>
        <div data-new-key></div>
        <ul class="rows" data-keys></ul>
        <form data-form="key" novalidate>
          <div class="field"><label class="f-label" for="key-name">${t('Key name')}</label><p class="f-hint">${t('Where you will use it, e.g. "Claude Code on my laptop".')}</p><input id="key-name" name="name" maxlength="100" required autocomplete="off"></div>
          <p class="form-error" role="alert" hidden></p>
          <div class="form-foot"><button class="btn btn-primary" type="submit">${t('Create key')}</button></div>
        </form>
      </section>
    </div>`);

  const keysEl = $('[data-keys]', main);
  const drawKeys = async () => {
    const keys = await api('/me/keys');
    setHtml(keysEl, html`${keys.map((k) => html`
      <li class="row">
        <span class="row-main"><b>${k.name}</b><span class="muted">${t('Created {date}', { date: fmtDateTime(k.created_at) })} · ${k.last_used_at ? t('Last used {date}', { date: fmtDateTime(k.last_used_at) }) : t('Never used')}</span></span>
        <button class="btn btn-sm btn-danger-text" type="button" data-del-key="${k.id}">${t('Delete')}</button>
      </li>`)}`);
  };
  keysEl.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-del-key]');
    if (!b) return;
    if (!(await confirmDialog({ title: t('Delete this key?'), text: t('Claude stops working with it right away.'), confirm: t('Delete'), danger: true }))) return;
    try { await api(`/me/keys/${b.dataset.delKey}`, { method: 'DELETE' }); toast(t('Key deleted.')); } catch (ex) { toast(ex.message, 'error'); }
    drawKeys();
  });
  drawKeys().catch((ex) => toast(ex.message, 'error'));

  const handle = (sel, run) => $(sel, main).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const err = $('.form-error', f);
    err.hidden = true;
    $('[type=submit]', f).disabled = true;
    try { await run(f); } catch (ex) { err.textContent = ex.message; err.hidden = false; } finally { $('[type=submit]', f).disabled = false; }
  });
  handle('[data-form="name"]', async (f) => {
    const newLang = f.elements.lang.value;
    const { user } = await api('/me', { method: 'PATCH', body: { name: f.elements.name.value, lang: newLang } });
    ctx.me = user;
    setLang(newLang);
    toast(t('Saved.'));
    location.reload();
  });
  handle('[data-form="key"]', async (f) => {
    if (!f.elements.name.value.trim()) throw new Error(t('Give the key a name.'));
    const k = await api('/me/keys', { method: 'POST', body: { name: f.elements.name.value } });
    const cmd = `claude mcp add --transport http --scope user square-marketing ${location.origin}/mcp --header "Authorization: Bearer ${k.key}"`;
    setHtml($('[data-new-key]', main), html`
      <div class="callout">
        <p><b>${t('Copy this now: it is shown only once.')}</b></p>
        <p class="f-hint">${t('Claude Code: run this in a terminal, then start a new Claude session.')}</p>
        <pre class="small" style="white-space: pre-wrap; word-break: break-all">${cmd}</pre>
        <p><button class="btn btn-sm btn-primary" type="button" data-copy>${t('Copy command')}</button></p>
        <p class="f-hint">${t('Other MCP apps: server URL {url}, header Authorization: Bearer and the key.', { url: `${location.origin}/mcp` })}</p>
      </div>`);
    $('[data-copy]', main).addEventListener('click', () => copyText(cmd));
    f.reset();
    drawKeys();
  });
  handle('[data-form="password"]', async (f) => {
    if (!f.elements.current.value || !f.elements.next.value) throw new Error(t('Fill in both passwords.'));
    await api('/me/password', { method: 'POST', body: { current: f.elements.current.value, next: f.elements.next.value } });
    f.reset();
    toast(t('Password changed.'));
  });
}
