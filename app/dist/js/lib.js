// Shared helpers: API calls, safe HTML templating, dialogs, toasts, dates, icons.
import { locale, t, translateError } from './i18n.js';

export { t };

// ---------- API ----------
export async function api(path, { method = 'GET', body, headers = {}, raw = false } = {}) {
  const opts = { method, credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch', ...headers } };
  if (raw) opts.body = body;
  else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let res;
  try { res = await fetch(`/api${path}`, opts); } catch { throw new Error(t('Could not reach the server. Check your connection.')); }
  if (res.status === 401 && !path.startsWith('/login') && !path.startsWith('/me/password')) {
    location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
    throw new Error(t('Your session ended. Log in again.'));
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(translateError(data?.error || `Request failed (${res.status}).`));
  return data;
}

// ---------- safe HTML ----------
// html`...` escapes every interpolated value unless it came from html`` or raw().
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s ?? ''));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const part = (v) => (v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v));
export const html = (strings, ...vals) => new Raw(strings.reduce((out, s, i) => out + s + (i < vals.length ? part(vals[i]) : ''), ''));
export const setHtml = (el, tpl) => { el.innerHTML = tpl instanceof Raw ? tpl.s : esc(tpl); return el; };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------- toast ----------
let toastTimer;
export function toast(msg, kind = '') {
  let el = $('.toast');
  if (!el) {
    el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  el.textContent = msg;
  el.className = `toast${kind ? ` is-${kind}` : ''}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
}

// ---------- dates (shown in the chosen language) ----------
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const sameDay = (a, b) => a.toDateString() === b.toDateString();
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayYmd = () => ymd(new Date());
export const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const toLocalInput = (d) => `${ymd(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const asDate = (d) => (typeof d === 'string' ? (d.length === 10 ? parseYmd(d) : new Date(d)) : d);
export const fmtDate = (d, { year } = {}) => {
  const x = asDate(d);
  const showYear = year ?? x.getFullYear() !== new Date().getFullYear();
  return x.toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(showYear ? { year: 'numeric' } : {}) });
};
export const fmtTime = (d) => new Date(d).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const fmtDateTime = (d) => `${fmtDate(d)}, ${fmtTime(d)}`;
export const monthName = (d) => cap(d.toLocaleDateString(locale, { month: 'long' }));
export const weekdayShort = (d) => cap(d.toLocaleDateString(locale, { weekday: 'short' }).replace('.', ''));
export const fmtLongDate = (d) => cap(d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
export function dueLabel(due) {
  if (!due) return { text: t('No due date'), cls: '' };
  const days = Math.round((parseYmd(due) - startOfDay(new Date())) / 86_400_000);
  if (days < 0) return { text: days === -1 ? t('Yesterday') : `${fmtDate(due)} · ${t('late')}`, cls: 'is-late' };
  if (days === 0) return { text: t('Today'), cls: 'is-soon' };
  if (days === 1) return { text: t('Tomorrow'), cls: 'is-soon' };
  return { text: fmtDate(due), cls: '' };
}

// ---------- numbers ----------
export const fmtNum = (n) => (n == null ? '—' : Number(n).toLocaleString(locale));
export function compact(n) {
  if (n == null) return '—';
  const a = Math.abs(n);
  const short = (v, digits) => v.toLocaleString(locale, { maximumFractionDigits: digits });
  if (a >= 1e6) return `${short(n / 1e6, a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e4) return `${short(n / 1e3, a >= 1e5 ? 0 : 1)}K`;
  return Number(n).toLocaleString(locale);
}
export const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toLocaleString(locale, { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || '?';

// ---------- icons (24px line icons) ----------
const s = (body, fill) => raw(`<svg class="ic" viewBox="0 0 24 24" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true">${body}</svg>`);
export const icon = {
  menu: s('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  chevDown: s('<path d="M6 9l6 6 6-6"/>'),
  chevRight: s('<path d="M9 6l6 6-6 6"/>'),
  chevLeft: s('<path d="M15 6l-6 6 6 6"/>'),
  plus: s('<path d="M12 5v14M5 12h14"/>'),
  check: s('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  home: s('<path d="M3.5 10.5L12 4l8.5 6.5"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-6h4v6"/>'),
  analytics: s('<rect x="4" y="13" width="3.5" height="7"/><rect x="10.25" y="8" width="3.5" height="12"/><rect x="16.5" y="4" width="3.5" height="16"/>'),
  posts: s('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  calendar: s('<rect x="3.5" y="5" width="17" height="15.5" rx="1.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  tasks: s('<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M7.5 12l3 3 6-6.5"/>'),
  media: s('<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15.5l-5-5-9.5 9"/>'),
  templates: s('<path d="M5 9h14v9.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5z"/><path d="M6 9l1.2-4h9.6L18 9M5 13h14"/>'),
  accounts: s('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>'),
  settings: s('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  team: s('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14a6.5 6.5 0 0 1 3 6"/>'),
  user: s('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  grid: s('<rect x="3.5" y="3.5" width="7" height="7"/><rect x="13.5" y="3.5" width="7" height="7"/><rect x="3.5" y="13.5" width="7" height="7"/><rect x="13.5" y="13.5" width="7" height="7"/>'),
  search: s('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>'),
  upload: s('<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v4.5h16V15"/>'),
  external: s('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  edit: s('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  trash: s('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  copy: s('<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  download: s('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M4 15v4.5h16V15"/>'),
  close: s('<path d="M6 6l12 12M18 6L6 18"/>'),
  logout: s('<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>'),
  flag: s('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  clock: s('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  link: s('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  warn: s('<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5h.01"/>'),
  archive: s('<rect x="3" y="4" width="18" height="4"/><path d="M5 8v12h14V8M10 12h4"/>'),
  globe: s('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
};

// Platforms an account can live on. Badges are plain letters, not the networks' logos.
export const PLATFORMS = {
  facebook: { name: 'Facebook', badge: 'f' },
  instagram: { name: 'Instagram', badge: 'IG' },
  linkedin: { name: 'LinkedIn', badge: 'in' },
  tiktok: { name: 'TikTok', badge: 'TT' },
  x: { name: 'X (Twitter)', badge: 'X' },
  youtube: { name: 'YouTube', badge: 'YT' },
  threads: { name: 'Threads', badge: '@' },
  pinterest: { name: 'Pinterest', badge: 'P' },
  website: { name: t('Website'), badge: 'www' },
  other: { name: t('Other'), badge: '•' },
};

// Project colours: Square black first, then the validated chart palette.
export const PROJECT_COLORS = [
  ['#111114', t('Square black')], ['#257de0', t('Blue')], ['#f47230', t('Orange')], ['#00b894', t('Aqua')], ['#f2a600', t('Yellow')],
  ['#ee7fac', t('Pink')], ['#008a17', t('Green')], ['#6a4ce2', t('Violet')], ['#ec4647', t('Red')],
];

// ---------- dialogs ----------
const fieldHtml = (f, v) => {
  const id = `f-${f.name}`;
  const req = f.required ? raw(' required') : '';
  const label = f.label ? html`<label class="f-label" for="${id}">${f.label}${f.optional ? html` <span class="f-opt">${t('optional')}</span>` : ''}</label>` : '';
  const hint = f.hint ? html`<p class="f-hint">${f.hint}</p>` : '';
  let input;
  switch (f.type) {
    case 'textarea':
      input = html`<textarea id="${id}" name="${f.name}" rows="${f.rows || 4}" placeholder="${f.placeholder || ''}" maxlength="${f.max || 10000}"${req}>${v ?? ''}</textarea>`;
      break;
    case 'select':
      input = html`<select id="${id}" name="${f.name}"${req}>${f.options.map((o) => html`<option value="${o.value}"${String(o.value) === String(v ?? '') ? raw(' selected') : ''}>${o.label}</option>`)}</select>`;
      break;
    case 'checkboxes':
      input = f.options.length
        ? html`<div class="f-checks" id="${id}">${f.options.map((o) => html`<label class="f-check"><input type="checkbox" name="${f.name}" value="${o.value}"${(v || []).map(String).includes(String(o.value)) ? raw(' checked') : ''}><span>${o.label}</span></label>`)}</div>`
        : html`<p class="f-hint">${f.empty || t('Nothing to choose yet.')}</p>`;
      break;
    case 'swatches':
      input = html`<div class="f-swatches" role="radiogroup" aria-label="${f.label}">${f.options.map(([hex, name]) => html`<label class="swatch" title="${name}"><input type="radio" name="${f.name}" value="${hex}"${hex === (v || f.options[0][0]) ? raw(' checked') : ''}><span style="background:${hex}"></span><b class="sr">${name}</b></label>`)}</div>`;
      break;
    case 'checkbox':
      input = html`<label class="f-check"><input type="checkbox" id="${id}" name="${f.name}"${v ? raw(' checked') : ''}><span>${f.text}</span></label>`;
      break;
    default:
      input = html`<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${v ?? ''}" placeholder="${f.placeholder || ''}"${f.min != null ? html` min="${f.min}"` : ''}${f.step ? html` step="${f.step}"` : ''}${f.autocomplete ? html` autocomplete="${f.autocomplete}"` : ''} maxlength="${f.max || 2000}"${req}>`;
  }
  return html`<div class="field${f.half ? ' half' : ''}" data-field="${f.name}"${f.hidden ? raw(' hidden') : ''}>${label}${hint}${input}</div>`;
};

function readForm(form, fields) {
  const out = {};
  for (const f of fields) {
    if (f.type === 'checkboxes') out[f.name] = $$(`input[name="${f.name}"]:checked`, form).map((i) => i.value);
    else if (f.type === 'checkbox') out[f.name] = !!form.elements[f.name]?.checked;
    else if (f.type === 'swatches') out[f.name] = $(`input[name="${f.name}"]:checked`, form)?.value;
    else out[f.name] = form.elements[f.name]?.value ?? '';
  }
  return out;
}

function makeDialog(cls = '') {
  const d = document.createElement('dialog');
  d.className = `modal ${cls}`;
  document.body.append(d);
  d.addEventListener('close', () => setTimeout(() => d.remove(), 0));
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // click on the backdrop
  return d;
}

// A form in a dialog. onSubmit(values) may throw to show its message; resolves with onSubmit's result, or null on cancel.
export function formDialog({ title, fields, values = {}, submit = t('Save'), onSubmit, onDelete, deleteLabel = t('Delete'), extra, onOpen, wide }) {
  return new Promise((resolveDialog) => {
    const d = makeDialog(wide ? 'is-wide' : '');
    let result = null;
    setHtml(d, html`
      <form class="modal-form" novalidate>
        <div class="modal-head"><h2>${title}</h2><button class="icon-btn" type="button" data-close aria-label="${t('Close')}">${icon.close}</button></div>
        <div class="modal-body">${fields.map((f) => fieldHtml(f, values[f.name]))}${extra || ''}<p class="form-error" role="alert" hidden></p></div>
        <div class="modal-foot">
          ${onDelete ? html`<button class="btn btn-danger-text" type="button" data-delete>${icon.trash}${deleteLabel}</button>` : ''}
          <span class="grow"></span>
          <button class="btn btn-outline" type="button" data-close>${t('Cancel')}</button>
          <button class="btn btn-primary" type="submit">${submit}</button>
        </div>
      </form>`);
    const form = $('form', d);
    const err = $('.form-error', d);
    const busy = (on) => $$('button', d).forEach((b) => { b.disabled = on; });
    const fail = (e) => { err.textContent = e.message; err.hidden = false; busy(false); };
    $$('[data-close]', d).forEach((b) => b.addEventListener('click', () => d.close()));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      const missing = fields.find((f) => f.required && !f.hidden && !String(readForm(form, [f])[f.name] ?? '').trim());
      if (missing) { fail(new Error(t('{0} is required.').replace('{0}', missing.label))); form.elements[missing.name]?.focus(); return; }
      busy(true);
      try {
        result = await onSubmit(readForm(form, fields), form);
        d.close();
      } catch (ex) { fail(ex); }
    });
    $('[data-delete]', d)?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: `${deleteLabel}?`, text: t('This cannot be undone.'), confirm: deleteLabel, danger: true }))) return;
      busy(true);
      try { result = await onDelete(); d.close(); } catch (ex) { fail(ex); }
    });
    d.addEventListener('close', () => resolveDialog(result));
    d.showModal();
    onOpen?.(d, form);
    const first = $('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),textarea,select', form);
    first?.focus();
  });
}

export function confirmDialog({ title, text, confirm = 'OK', danger = false }) {
  return new Promise((resolveDialog) => {
    const d = makeDialog('is-small');
    let ok = false;
    setHtml(d, html`
      <div class="modal-head"><h2>${title}</h2></div>
      <div class="modal-body"><p class="muted">${text}</p></div>
      <div class="modal-foot"><span class="grow"></span>
        <button class="btn btn-outline" type="button" data-no>${t('Cancel')}</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-yes>${confirm}</button>
      </div>`);
    $('[data-no]', d).addEventListener('click', () => d.close());
    $('[data-yes]', d).addEventListener('click', () => { ok = true; d.close(); });
    d.addEventListener('close', () => resolveDialog(ok));
    d.showModal();
    $('[data-yes]', d).focus();
  });
}

// A dialog with arbitrary content (previews). Returns the <dialog>.
export function showDialog(content, cls = '') {
  const d = makeDialog(cls);
  setHtml(d, content);
  $$('[data-close]', d).forEach((b) => b.addEventListener('click', () => d.close()));
  d.showModal();
  return d;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('Copied.'));
  } catch {
    toast(t('Could not copy. Select the text and copy it by hand.'));
  }
}

// Empty state block.
export const emptyState = ({ ic, title, text, actions = '' }) => html`
  <section class="empty"><div class="empty-tile">${ic}</div><h2>${title}</h2><p>${text}</p>${actions ? html`<div class="empty-actions">${actions}</div>` : ''}</section>`;
