// Media library: images and videos uploaded to the server, shared by everyone on the project.
// Files can be grouped into posts (a carousel); "By post" shows them that way.
import { $, api, confirmDialog, copyText, fmtDate, fmtDateTime, fmtSize, html, icon, setHtml, showDialog, t, toast } from '../lib.js';
import { POST_STATUS, openPostDialog } from './posts.js';

export const ACCEPT = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime'];
export const thumb = (f) => (f.mime.startsWith('video/') ? html`<video src="${f.url}#t=0.1" preload="metadata" muted></video>` : html`<img src="${f.url}" alt="" loading="lazy">`);

// Uploads files one at a time into the project's library; onSaved runs after each one.
export async function uploadFiles(pid, list, onSaved) {
  const ok = [...list].filter((f) => ACCEPT.includes(f.type));
  if (ok.length < list.length) toast(t('Some files were skipped: only images and videos can be uploaded.'));
  for (let i = 0; i < ok.length; i++) {
    toast(t('Uploading {i} of {n}: {name}', { i: i + 1, n: ok.length, name: ok[i].name }));
    try {
      onSaved(await api(`/projects/${pid}/media`, {
        method: 'POST', raw: true, body: ok[i],
        headers: { 'Content-Type': ok[i].type, 'X-File-Name': encodeURIComponent(ok[i].name) },
      }));
    } catch (e) {
      toast(`${ok[i].name}: ${e.message}`, 'error');
      return;
    }
  }
  if (ok.length) toast(ok.length === 1 ? t('File uploaded.') : t('{n} files uploaded.', { n: ok.length }));
}

export async function render(main, ctx) {
  let [files, posts] = await Promise.all([api(`/projects/${ctx.pid}/media`), api(`/projects/${ctx.pid}/posts`)]);
  let query = '';
  let sort = 'new';
  let view = 'all';
  try { if (localStorage.getItem('sm.mediaView') === 'posts') view = 'posts'; } catch { /* default */ }
  const picked = new Set(); // insertion order = order in the new post

  setHtml(main, html`
    <div class="toolbar">
      <label class="search">${icon.search}<input type="search" placeholder="${t('Search by name')}" aria-label="${t('Search by name')}" data-q></label>
      <div class="seg" role="group" aria-label="${t('View')}">
        <button class="seg-btn" type="button" data-view="all">${t('All files')}</button>
        <button class="seg-btn" type="button" data-view="posts">${t('By post')}</button>
      </div>
      <label class="select-label">${t('Sort')}
        <select class="select" data-sort><option value="new">${t('Newest first')}</option><option value="old">${t('Oldest first')}</option><option value="name">${t('Name')}</option><option value="size">${t('Largest first')}</option></select>
      </label>
      <span class="grow"></span>
      <button class="btn btn-primary" type="button" data-browse>${icon.upload}${t('Upload')}</button>
    </div>
    <div class="page">
      <div class="dropzone" data-dropzone>
        ${icon.upload}<span>${t('Drag and drop images or videos here, or')} <button type="button" class="link-btn" data-browse>${t('choose files')}</button></span>
        <span class="f-hint">${t('PNG, JPG, GIF, WebP, AVIF, MP4, WebM or MOV')}</span>
        <input type="file" accept="${ACCEPT.join(',')}" multiple hidden data-file>
      </div>
      <div id="grid"></div>
      <div class="pick-bar" data-pickbar hidden></div>
    </div>`);

  const grid = $('#grid', main);
  const tile = (f) => html`
    <div class="media-item${picked.has(f.id) ? ' is-picked' : ''}">
      <button class="media-tile" type="button" data-id="${f.id}" title="${f.name}">
        ${thumb(f)}${f.mime.startsWith('video/') ? html`<span class="media-kind">${t('Video')}</span>` : ''}
        <span class="media-cap">${f.name}</span>
      </button>
      <label class="media-pick" title="${t('Select for a post')}"><input type="checkbox" data-pick="${f.id}"${picked.has(f.id) ? html` checked` : ''} aria-label="${t('Select {name}', { name: f.name })}"></label>
    </div>`;
  const tiles = (list) => html`<div class="media-grid">${list.map(tile)}</div>`;

  const drawBar = () => {
    const bar = $('[data-pickbar]', main);
    bar.hidden = !picked.size;
    setHtml(bar, html`<b>${t('{n} selected', { n: picked.size })}</b>
      <button class="btn btn-primary btn-sm" type="button" data-post-picked>${icon.plus}${t('New post with these')}</button>
      <button class="btn btn-outline btn-sm" type="button" data-clear>${t('Clear')}</button>`);
  };
  const draw = () => {
    main.querySelectorAll('[data-view]').forEach((b) => { b.classList.toggle('is-active', b.dataset.view === view); b.setAttribute('aria-pressed', String(b.dataset.view === view)); });
    drawBar();
    if (!files.length) { setHtml(grid, html`<p class="muted media-empty">${t('No files yet. Upload the photos and videos this project uses.')}</p>`); return; }
    const named = (f) => f.name.toLowerCase().includes(query);
    const shown = files.filter(named).sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : sort === 'old' ? a.id - b.id : sort === 'size' ? b.size - a.size : b.id - a.id);
    if (view === 'all') { setHtml(grid, shown.length ? tiles(shown) : html`<p class="muted media-empty">${t('No files match.')}</p>`); return; }

    // By post: each post with its files in carousel order (newest post first), then the files no post uses.
    const byId = new Map(files.map((f) => [f.id, f]));
    const groups = posts
      .map((p) => ({ p, list: p.media_ids.map((id) => byId.get(id)).filter(Boolean) }))
      .filter((g) => g.list.length)
      .map((g) => ({ ...g, list: g.p.body.toLowerCase().includes(query) ? g.list : g.list.filter(named) }))
      .filter((g) => g.list.length)
      .sort((a, b) => (b.p.scheduled_at || b.p.created_at).localeCompare(a.p.scheduled_at || a.p.created_at));
    const used = new Set(posts.flatMap((p) => p.media_ids));
    const loose = shown.filter((f) => !used.has(f.id));
    if (!groups.length && !loose.length) { setHtml(grid, html`<p class="muted media-empty">${t('No files match.')}</p>`); return; }
    setHtml(grid, html`
      ${groups.map(({ p, list }) => html`
        <section class="media-group">
          <button class="mg-head" type="button" data-post="${p.id}" title="${t('Open post')}">
            <span class="mg-title">${p.body}</span>
            <span class="muted">${p.scheduled_at ? fmtDateTime(p.scheduled_at) : t('No date')} · ${list.length === 1 ? t('1 file') : t('{n} files', { n: list.length })}</span>
            <span class="pill pill-${p.status}">${t(POST_STATUS[p.status])}</span>
          </button>
          ${tiles(list)}
        </section>`)}
      ${loose.length ? html`<section class="media-group"><h3 class="section-title">${t('Not in any post')} <span class="muted">(${loose.length})</span></h3>${tiles(loose)}</section>` : ''}`);
  };

  const upload = (list) => uploadFiles(ctx.pid, list, (saved) => { files.unshift(saved); draw(); });

  const preview = (f) => {
    const by = f.uploaded_by ? ctx.userName(f.uploaded_by) : '';
    const inPosts = posts.filter((p) => p.media_ids.includes(f.id));
    const d = showDialog(html`
      <div class="modal-head"><h2 class="clamp1">${f.name}</h2><button class="icon-btn" type="button" data-close aria-label="${t('Close')}">${icon.close}</button></div>
      <div class="modal-body">
        <div class="preview">${f.mime.startsWith('video/') ? html`<video src="${f.url}" controls></video>` : html`<img src="${f.url}" alt="${f.name}">`}</div>
        <p class="meta-line">${fmtSize(f.size)} · ${by ? t('uploaded {date} by {name}', { date: fmtDate(f.created_at, { year: true }), name: by }) : t('uploaded {date}', { date: fmtDate(f.created_at, { year: true }) })}</p>
        ${inPosts.length ? html`<p class="meta-line">${inPosts.length === 1 ? t('Used in 1 post') : t('Used in {n} posts', { n: inPosts.length })}</p>` : ''}
      </div>
      <div class="modal-foot">
        <button class="btn btn-danger-text" type="button" data-del>${icon.trash}${t('Delete')}</button><span class="grow"></span>
        <button class="btn btn-outline" type="button" data-link>${icon.link}${t('Copy link')}</button>
        <a class="btn btn-primary" href="${f.url}" download="${f.name}">${icon.download}${t('Download')}</a>
      </div>`, 'is-wide');
    $('[data-link]', d).addEventListener('click', () => copyText(new URL(f.url, location.origin).href));
    $('[data-del]', d).addEventListener('click', async () => {
      const text = t('{name} will be removed for everyone. This cannot be undone.', { name: f.name });
      if (!(await confirmDialog({ title: t('Delete this file?'), text: inPosts.length ? `${text} ${inPosts.length === 1 ? t('It will also be taken out of 1 post.') : t('It will also be taken out of {n} posts.', { n: inPosts.length })}` : text, confirm: t('Delete'), danger: true }))) return;
      try {
        await api(`/projects/${ctx.pid}/media/${f.id}`, { method: 'DELETE' });
        files = files.filter((x) => x.id !== f.id);
        posts.forEach((p) => { p.media_ids = p.media_ids.filter((id) => id !== f.id); });
        picked.delete(f.id);
        d.close();
        draw();
        toast(t('File deleted.'));
      } catch (e) { toast(e.message, 'error'); }
    });
  };

  const input = $('[data-file]', main);
  input.addEventListener('change', () => { upload(input.files); input.value = ''; });
  main.onclick = async (e) => {
    if (e.target.closest('[data-browse]')) input.click();
    const v = e.target.closest('[data-view]');
    if (v) { view = v.dataset.view; try { localStorage.setItem('sm.mediaView', view); } catch { /* ok */ } draw(); return; }
    if (e.target.closest('[data-clear]')) { picked.clear(); draw(); return; }
    if (e.target.closest('[data-post-picked]')) {
      const res = await openPostDialog(ctx, null, { media_ids: [...picked] });
      if (res) { posts.unshift(res); picked.clear(); toast(t('Post saved.')); draw(); }
      return;
    }
    const head = e.target.closest('[data-post]');
    if (head) {
      const post = posts.find((p) => p.id === Number(head.dataset.post));
      const res = await openPostDialog(ctx, post);
      if (res) {
        posts = res.deleted ? posts.filter((p) => p.id !== post.id) : posts.map((p) => (p.id === post.id ? res : p));
        files = await api(`/projects/${ctx.pid}/media`); // the dialog may have uploaded files
        toast(res.deleted ? t('Post deleted.') : t('Post saved.'));
        draw();
      }
      return;
    }
    const tl = e.target.closest('.media-tile');
    if (tl) preview(files.find((f) => f.id === Number(tl.dataset.id)));
  };
  main.onchange = (e) => {
    const box = e.target.closest('[data-pick]');
    if (!box) return;
    const id = Number(box.dataset.pick);
    if (box.checked) picked.add(id); else picked.delete(id);
    // No redraw, so keyboard focus stays on the checkbox; the same file can show in several groups.
    main.querySelectorAll(`[data-pick="${id}"]`).forEach((b) => { b.checked = box.checked; b.closest('.media-item').classList.toggle('is-picked', box.checked); });
    drawBar();
  };
  $('[data-q]', main).addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); draw(); });
  $('[data-sort]', main).addEventListener('change', (e) => { sort = e.target.value; draw(); });
  const dz = $('[data-dropzone]', main);
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('is-over'); }));
  dz.addEventListener('drop', (e) => upload(e.dataTransfer.files));
  draw();
}
