// Your profile: name, language and password.
import { $, api, html, setHtml, t, toast } from '../lib.js';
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
    </div>`);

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
  handle('[data-form="password"]', async (f) => {
    if (!f.elements.current.value || !f.elements.next.value) throw new Error(t('Fill in both passwords.'));
    await api('/me/password', { method: 'POST', body: { current: f.elements.current.value, next: f.elements.next.value } });
    f.reset();
    toast(t('Password changed.'));
  });
}
