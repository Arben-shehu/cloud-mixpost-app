// Log in with email and password. On the very first run (no users yet) it creates the first admin instead.
import { $, api, html, setHtml, t } from './lib.js';
import { LANGS, lang, setLang } from './i18n.js';

const next = (() => {
  const n = new URLSearchParams(location.search).get('next') || '';
  return /^\/(?![/\\])/.test(n) && !/[\\\r\n]/.test(n) ? n : '/projects';
})();
const root = $('#auth');
document.title = `${t('Log in')} - Square Marketing`;

// Language switch in the card's corner.
const card = $('.auth-card');
card.insertAdjacentHTML('afterbegin', html`<div class="lang-switch auth-lang" role="group" aria-label="${t('Language')}">${Object.entries(LANGS).map(([code, name]) =>
  html`<button type="button" data-lang="${code}" aria-pressed="${code === lang}"${code === lang ? html` class="is-active"` : ''}>${name}</button>`)}</div>`.s);
card.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lang]');
  if (b && b.dataset.lang !== lang) { setLang(b.dataset.lang); location.reload(); }
});

const loginForm = html`
  <h1>${t('Log in')}</h1>
  <form id="form" novalidate>
    <div class="field"><label class="f-label" for="email">${t('Email')}</label><input id="email" name="email" type="email" autocomplete="username" required autofocus></div>
    <div class="field"><label class="f-label" for="password">${t('Password')}</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>
    <label class="f-check"><input type="checkbox" name="remember"><span>${t('Keep me logged in for 30 days')}</span></label>
    <p class="form-error" role="alert" hidden></p>
    <button class="btn btn-primary btn-block btn-lg" type="submit">${t('Log in')}</button>
  </form>
  <p class="auth-note">${t('Forgot your password? Ask an admin to set a new one for you.')}</p>`;

const setupForm = html`
  <h1>${t('Set up Square Marketing')}</h1>
  <p class="muted">${t('Create the first admin account. You can add the rest of the team after that.')}</p>
  <form id="form" novalidate>
    <div class="field"><label class="f-label" for="name">${t('Your name')}</label><input id="name" name="name" autocomplete="name" required autofocus maxlength="100"></div>
    <div class="field"><label class="f-label" for="email">${t('Email')}</label><input id="email" name="email" type="email" autocomplete="username" required></div>
    <div class="field"><label class="f-label" for="password">${t('Password')}</label><p class="f-hint">${t('At least 8 characters.')}</p><input id="password" name="password" type="password" autocomplete="new-password" required minlength="8"></div>
    <p class="form-error" role="alert" hidden></p>
    <button class="btn btn-primary btn-block btn-lg" type="submit">${t('Create admin account')}</button>
  </form>`;

async function start() {
  let session;
  try { session = await api('/session'); } catch (e) {
    setHtml(root, html`<p class="form-error">${e.message}</p>`);
    return;
  }
  if (session.user) { location.replace(next); return; }
  const setup = session.needsSetup;
  setHtml(root, setup ? setupForm : loginForm);
  const form = $('#form');
  const err = $('.form-error', form);
  const show = (msg, field) => {
    err.textContent = msg;
    err.hidden = false;
    form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true;
    const el = form.elements;
    if (setup && !el.name.value.trim()) return show(t('Enter your name.'), el.name);
    if (!el.email.value.trim()) return show(t('Enter your email.'), el.email);
    if (!el.email.checkValidity()) return show(t('That email address does not look right.'), el.email);
    if (!el.password.value) return show(t('Enter your password.'), el.password);
    if (setup && el.password.value.length < 8) return show(t('Use at least 8 characters for the password.'), el.password);
    const btn = $('button[type=submit]', form);
    btn.disabled = true;
    try {
      const res = await api(setup ? '/setup' : '/login', {
        method: 'POST',
        body: setup
          ? { name: el.name.value, email: el.email.value, password: el.password.value, lang }
          : { email: el.email.value, password: el.password.value, remember: el.remember.checked },
      });
      // The language on this page is the one the person just chose: keep it and save it to their profile.
      if (!setup && res.user?.lang !== lang) await api('/me', { method: 'PATCH', body: { lang } }).catch(() => {});
      setLang(lang);
      location.replace(next);
    } catch (ex) {
      show(ex.message, /password|fjalëkalim/i.test(ex.message) ? el.password : null);
      btn.disabled = false;
    }
  });
}

start();
