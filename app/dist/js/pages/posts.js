// Posts for a project. Publishing is done by hand on each platform, so a post moves Draft → Scheduled → Published.
import { $, $$, PLATFORMS, api, copyText, emptyState, fmtDate, fmtDateTime, formDialog, html, icon, setHtml, showDialog, t, toLocalInput, toast } from '../lib.js';
import { locale } from '../i18n.js';
import { ACCEPT, thumb, uploadFiles } from './media.js';

export const POST_STATUS = { draft: 'Draft', scheduled: 'Scheduled', published: 'Published' };
export const isLate = (p) => p.status === 'scheduled' && p.scheduled_at && new Date(p.scheduled_at) < new Date();

// Resolves with the saved post, { deleted: true }, or null when cancelled.
export async function openPostDialog(ctx, post = null, defaults = {}) {
  const [accounts, templates, media] = await Promise.all([api(`/projects/${ctx.pid}/accounts`), post ? [] : api(`/projects/${ctx.pid}/templates`), api(`/projects/${ctx.pid}/media`)]);
  const fileById = (id) => media.find((m) => m.id === id);
  let mediaIds = (post ? post.media_ids : defaults.media_ids || []).filter(fileById); // carousel order
  const base = `/projects/${ctx.pid}/posts`;
  const values = post
    ? { ...post, scheduled_at: post.scheduled_at ? toLocalInput(new Date(post.scheduled_at)) : '' }
    : { status: defaults.status || (defaults.when ? 'scheduled' : 'draft'), scheduled_at: defaults.when ? toLocalInput(defaults.when) : '', body: defaults.body || '', account_ids: [] };
  const fields = [
    ...(templates.length ? [{ name: '_template', label: t('Start from a template'), type: 'select', optional: true, options: [{ value: '', label: t('Blank post') }, ...templates.map((tpl) => ({ value: tpl.id, label: tpl.name }))] }] : []),
    { name: 'body', label: t('Post text'), type: 'textarea', rows: 7, required: true, max: 10000, placeholder: t('What would you like to share?') },
    { name: 'account_ids', label: t('Post to'), type: 'checkboxes', options: accounts.map((a) => ({ value: a.id, label: `${PLATFORMS[a.platform]?.name || a.platform} · ${a.name}` })), empty: t('No social accounts yet. Add them under Social accounts.') },
    { name: 'status', label: t('Status'), type: 'select', half: true, options: Object.entries(POST_STATUS).map(([value, label]) => ({ value, label: t(label) })) },
    { name: 'scheduled_at', label: t('Date and time'), type: 'datetime-local', half: true, optional: true },
    { name: 'published_url', label: t('Link to the live post'), type: 'url', optional: true, placeholder: 'https://…', hidden: values.status !== 'published' },
  ];
  const brand = ctx.project?.brand || {};
  const guide = [['tone', 'Tone'], ['audience', 'Audience'], ['hashtags', 'Hashtags'], ['avoid', 'Avoid'], ['notes', 'Notes']].filter(([k]) => (brand[k] || '').trim());
  return formDialog({
    title: post ? t('Edit post') : t('New post'),
    wide: true,
    fields,
    values,
    submit: post ? t('Save') : t('Save post'),
    extra: html`
      <div class="field post-media-field">
        <span class="f-label">${t('Photos and videos')} <span class="f-opt">${t('optional')}</span></span>
        <div class="post-media" data-media aria-live="polite"></div>
        <input type="file" accept="${ACCEPT.join(',')}" multiple hidden data-media-file>
      </div>
      ${guide.length ? html`<details class="brand-tip"><summary>${t('Brand voice for {name}', { name: ctx.project.name })}</summary><dl>${guide.map(([k, label]) => html`<dt>${t(label)}</dt><dd>${brand[k]}</dd>`)}</dl></details>` : ''}
      <div class="post-tools">
        <span class="char-count" aria-live="polite"></span>
        <button class="btn btn-outline btn-sm" type="button" data-copy>${icon.copy}${t('Copy text')}</button>
      </div>
      <p class="f-hint">${t('Posting happens on each platform by hand: copy the text, post it there, then set the status to Published and paste the link.')}</p>
      ${post ? html`<p class="meta-line">${t('Written by {name} on {date}', { name: ctx.userName(post.created_by) || t('someone'), date: fmtDate(post.created_at, { year: true }) })}</p>` : ''}`,
    onOpen: (d, form) => {
      const body = form.elements.body;
      const count = $('.char-count', d);
      const update = () => { count.textContent = t('{n} characters', { n: body.value.length.toLocaleString(locale) }); };
      body.addEventListener('input', update);
      update();
      $('[data-copy]', d).addEventListener('click', () => copyText(body.value));
      const strip = $('[data-media]', d);
      const drawMedia = () => setHtml(strip, html`
        ${mediaIds.map(fileById).map((f, i) => html`
          <div class="pm-item" title="${f.name}">${thumb(f)}<span class="pm-n">${i + 1}</span>
            ${i ? html`<button class="pm-btn pm-left" type="button" data-move="${i}" aria-label="${t('Move {name} earlier', { name: f.name })}">${icon.chevLeft}</button>` : ''}
            <button class="pm-btn pm-del" type="button" data-unpick="${f.id}" aria-label="${t('Remove {name} from the post', { name: f.name })}">${icon.close}</button>
          </div>`)}
        <button class="pm-add" type="button" data-library>${icon.media}<span>${t('From library')}</span></button>
        <button class="pm-add" type="button" data-upload>${icon.upload}<span>${t('Upload')}</span></button>`);
      drawMedia();
      const fileIn = $('[data-media-file]', d);
      fileIn.addEventListener('change', async () => {
        await uploadFiles(ctx.pid, fileIn.files, (saved) => { media.unshift(saved); mediaIds.push(saved.id); drawMedia(); });
        fileIn.value = '';
      });
      strip.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.unpick) mediaIds = mediaIds.filter((id) => id !== Number(b.dataset.unpick));
        if (b.dataset.move) { const i = Number(b.dataset.move); [mediaIds[i - 1], mediaIds[i]] = [mediaIds[i], mediaIds[i - 1]]; }
        if (b.dataset.upload != null) fileIn.click();
        if (b.dataset.library != null) {
          if (!media.length) { toast(t('The media library is empty. Upload files first.')); return; }
          const pick = showDialog(html`
            <div class="modal-head"><h2>${t('Choose from the media library')}</h2><button class="icon-btn" type="button" data-close aria-label="${t('Close')}">${icon.close}</button></div>
            <div class="modal-body"><div class="media-grid pick-grid">${media.map((f) => html`
              <label class="media-tile pick-tile" title="${f.name}">${thumb(f)}<span class="media-cap">${f.name}</span>
                <input type="checkbox" value="${f.id}"${mediaIds.includes(f.id) ? html` checked` : ''} aria-label="${f.name}"></label>`)}</div></div>
            <div class="modal-foot"><span class="grow"></span>
              <button class="btn btn-outline" type="button" data-close>${t('Cancel')}</button>
              <button class="btn btn-primary" type="button" data-done>${t('Add to post')}</button></div>`, 'is-wide');
          $('[data-done]', pick).addEventListener('click', () => {
            const chosen = $$('input:checked', pick).map((i) => Number(i.value));
            // Keep the order already set, then add new picks in library order.
            mediaIds = [...mediaIds.filter((id) => chosen.includes(id)), ...chosen.filter((id) => !mediaIds.includes(id))];
            pick.close();
            drawMedia();
          });
          return;
        }
        drawMedia();
      });
      form.elements._template?.addEventListener('change', (e) => {
        const tpl = templates.find((x) => String(x.id) === e.target.value);
        if (tpl) { body.value = tpl.body; update(); }
      });
      const url = $('[data-field="published_url"]', d);
      form.elements.status.addEventListener('change', (e) => {
        url.hidden = e.target.value !== 'published';
        if (e.target.value === 'scheduled' && !form.elements.scheduled_at.value) form.elements.scheduled_at.focus();
      });
    },
    onSubmit: (v) => api(post ? `${base}/${post.id}` : base, {
      method: post ? 'PATCH' : 'POST',
      body: {
        body: v.body,
        status: v.status,
        scheduled_at: v.scheduled_at ? new Date(v.scheduled_at).toISOString() : null,
        published_url: v.status === 'published' ? v.published_url : '',
        account_ids: v.account_ids.map(Number),
        media_ids: mediaIds,
      },
    }),
    onDelete: post ? () => api(`${base}/${post.id}`, { method: 'DELETE' }).then(() => ({ deleted: true })) : null,
    deleteLabel: t('Delete post'),
  });
}

export async function render(main, ctx) {
  let [posts, accounts] = await Promise.all([api(`/projects/${ctx.pid}/posts`), api(`/projects/${ctx.pid}/accounts`)]);
  let tab = 'all';
  let query = '';
  const acc = (id) => accounts.find((a) => a.id === id);

  const draw = () => {
    const counts = { all: posts.length, draft: 0, scheduled: 0, published: 0 };
    posts.forEach((p) => { counts[p.status] += 1; });
    const shown = posts
      .filter((p) => (tab === 'all' || p.status === tab) && (!query || p.body.toLowerCase().includes(query)))
      .sort((a, b) => {
        if (tab === 'scheduled') return (a.scheduled_at || '').localeCompare(b.scheduled_at || '');
        return (b.scheduled_at || b.created_at).localeCompare(a.scheduled_at || a.created_at);
      });
    setHtml(main, html`
      <div class="toolbar">
        <div class="seg" role="tablist" aria-label="${t('Filter by status')}">
          ${[['all', 'All'], ['draft', 'Drafts'], ['scheduled', 'Scheduled'], ['published', 'Published']].map(([k, label]) => html`
            <button class="seg-btn${tab === k ? ' is-active' : ''}" type="button" role="tab" aria-selected="${tab === k}" data-tab="${k}">${t(label)}<span class="count">${counts[k]}</span></button>`)}
        </div>
        <label class="search">${icon.search}<input type="search" placeholder="${t('Search posts')}" aria-label="${t('Search posts')}" value="${query}" data-q></label>
        <span class="grow"></span>
        <button class="btn btn-primary" type="button" data-new>${icon.plus}${t('New post')}</button>
      </div>
      <div class="page">
        ${posts.length === 0 ? emptyState({
          ic: icon.posts, title: t('No posts yet'),
          text: t('Write posts here, plan when they go out, and keep a record of what was published and where.'),
          actions: html`<button class="btn btn-primary" type="button" data-new>${icon.plus}${t('Write a post')}</button>`,
        }) : shown.length === 0 ? html`<p class="muted">${t('No posts match.')}</p>` : html`
        <div class="post-list card">
          ${shown.map((p) => html`
            <button class="post-row" type="button" data-id="${p.id}">
              <span class="pr-body">${p.body}</span>
              <span class="badges">${p.media_ids.length ? html`<span class="pbadge pb-media" title="${t('{n} photos or videos', { n: p.media_ids.length })}">${icon.media}${p.media_ids.length}</span>` : ''}${p.account_ids.map(acc).filter(Boolean).map((a) => html`<span class="pbadge" title="${PLATFORMS[a.platform]?.name}: ${a.name}">${PLATFORMS[a.platform]?.badge}</span>`)}</span>
              <span class="pr-when">${p.scheduled_at ? fmtDateTime(p.scheduled_at) : t('No date')}</span>
              ${isLate(p) ? html`<span class="pill is-late">${icon.warn}${t('Time passed')}</span>` : html`<span class="pill pill-${p.status}">${t(POST_STATUS[p.status])}</span>`}
            </button>`)}
        </div>
        ${shown.some(isLate) ? html`<p class="f-hint">${icon.warn} ${t('“Time passed” means the post is still marked Scheduled after its time. Post it and mark it Published, or pick a new time.')}</p>` : ''}`}
      </div>`);
  };

  const edit = async (post) => {
    const res = await openPostDialog(ctx, post);
    if (!res) return;
    posts = res.deleted ? posts.filter((p) => p.id !== post.id) : posts.map((p) => (p.id === post.id ? res : p));
    toast(res.deleted ? t('Post deleted.') : t('Post saved.'));
    draw();
  };

  main.onclick = async (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) { tab = tabBtn.dataset.tab; draw(); return; }
    if (e.target.closest('[data-new]')) {
      const res = await openPostDialog(ctx);
      if (res) { posts.unshift(res); accounts = await api(`/projects/${ctx.pid}/accounts`); toast(t('Post saved.')); draw(); }
      return;
    }
    const row = e.target.closest('.post-row');
    if (row) edit(posts.find((p) => p.id === Number(row.dataset.id)));
  };
  main.oninput = (e) => {
    if (!e.target.matches('[data-q]')) return;
    query = e.target.value.trim().toLowerCase();
    const pos = e.target.selectionStart;
    draw();
    const q = $('[data-q]', main);
    q.focus();
    q.setSelectionRange(pos, pos);
  };

  draw();
  const open = new URLSearchParams(location.search).get('post');
  if (open) {
    history.replaceState(null, '', location.pathname);
    const p = posts.find((x) => x.id === Number(open));
    if (p) edit(p);
  }
}
