// Media library: images, videos and PDFs uploaded to the server, shared by everyone on the project.
// Files can sit in a category, and be grouped into posts (a carousel) or attached to tasks.
import { $, $$, api, confirmDialog, copyText, fmtDate, fmtDateTime, fmtSize, formDialog, html, icon, setHtml, showDialog, t, toast } from '../lib.js';
import { POST_STATUS, openPostDialog } from './posts.js';

export const ACCEPT = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime', 'application/pdf'];
const isPdf = (f) => f.mime === 'application/pdf';
export const thumb = (f) => (isPdf(f) ? html`<span class="file-thumb">${icon.posts}<b>PDF</b></span>`
  : f.mime.startsWith('video/') ? html`<video src="${f.url}#t=0.1" preload="metadata" muted></video>` : html`<img src="${f.url}" alt="" loading="lazy">`);
const categoriesOf = (files) => [...new Set(files.map((f) => f.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));

// Uploads files one at a time into the project's library (into `category` when given); onSaved runs after each one.
export async function uploadFiles(pid, list, onSaved, category = '') {
  const ok = [...list].filter((f) => ACCEPT.includes(f.type));
  if (ok.length < list.length) toast(t('Some files were skipped: only images, videos and PDFs can be uploaded.'));
  for (let i = 0; i < ok.length; i++) {
    toast(t('Uploading {i} of {n}: {name}', { i: i + 1, n: ok.length, name: ok[i].name }));
    try {
      onSaved(await api(`/projects/${pid}/media`, {
        method: 'POST', raw: true, body: ok[i],
        headers: { 'Content-Type': ok[i].type, 'X-File-Name': encodeURIComponent(ok[i].name), 'X-Category': encodeURIComponent(category) },
      }));
    } catch (e) {
      toast(`${ok[i].name}: ${e.message}`, 'error');
      return;
    }
  }
  if (ok.length) toast(ok.length === 1 ? t('File uploaded.') : t('{n} files uploaded.', { n: ok.length }));
}

// The files of a post or task: picked from the library or uploaded, kept in order.
// Put `markup` in the dialog, call wire(dialog) once it is open, and read ids() when saving.
export function mediaField(ctx, media, initial, { label, doneLabel }) {
  const fileById = (id) => media.find((m) => m.id === id);
  let ids = initial.filter(fileById);
  const markup = html`
    <div class="field post-media-field">
      <span class="f-label">${label} <span class="f-opt">${t('optional')}</span></span>
      <div class="post-media" data-media aria-live="polite"></div>
      <input type="file" accept="${ACCEPT.join(',')}" multiple hidden data-media-file>
    </div>`;
  const wire = (d) => {
    const strip = $('[data-media]', d);
    const draw = () => setHtml(strip, html`
      ${ids.map(fileById).map((f, i) => html`
        <div class="pm-item" title="${f.name}">
          <a class="pm-open" href="${f.url}" target="_blank" rel="noopener" aria-label="${t('Open {name}', { name: f.name })}">${thumb(f)}</a>
          <span class="pm-n">${i + 1}</span>
          ${i ? html`<button class="pm-btn pm-left" type="button" data-move="${i}" aria-label="${t('Move {name} earlier', { name: f.name })}">${icon.chevLeft}</button>` : ''}
          <button class="pm-btn pm-del" type="button" data-unpick="${f.id}" aria-label="${t('Remove {name}', { name: f.name })}">${icon.close}</button>
        </div>`)}
      <button class="pm-add" type="button" data-library>${icon.media}<span>${t('From library')}</span></button>
      <button class="pm-add" type="button" data-upload>${icon.upload}<span>${t('Upload')}</span></button>`);
    draw();
    const fileIn = $('[data-media-file]', d);
    fileIn.addEventListener('change', async () => {
      await uploadFiles(ctx.pid, fileIn.files, (saved) => { media.unshift(saved); ids.push(saved.id); draw(); });
      fileIn.value = '';
    });
    strip.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.unpick) ids = ids.filter((id) => id !== Number(b.dataset.unpick));
      if (b.dataset.move) { const i = Number(b.dataset.move); [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; }
      if (b.dataset.upload != null) fileIn.click();
      if (b.dataset.library != null) {
        if (!media.length) { toast(t('The media library is empty. Upload files first.')); return; }
        const cats = categoriesOf(media);
        const pick = showDialog(html`
          <div class="modal-head"><h2>${t('Choose from the media library')}</h2><button class="icon-btn" type="button" data-close aria-label="${t('Close')}">${icon.close}</button></div>
          <div class="modal-body">
            ${cats.length ? html`<label class="select-label pick-cat">${t('Category')}
              <select class="select" data-pick-cat><option value="*">${t('All')}</option>${cats.map((c) => html`<option value="${c}">${c}</option>`)}<option value="">${t('No category')}</option></select></label>` : ''}
            <div class="media-grid pick-grid">${media.map((f) => html`
              <label class="media-tile pick-tile" title="${f.name}" data-cat="${f.category}">${thumb(f)}<span class="media-cap">${f.name}</span>
                <input type="checkbox" value="${f.id}"${ids.includes(f.id) ? html` checked` : ''} aria-label="${f.name}"></label>`)}</div>
          </div>
          <div class="modal-foot"><span class="grow"></span>
            <button class="btn btn-outline" type="button" data-close>${t('Cancel')}</button>
            <button class="btn btn-primary" type="button" data-done>${doneLabel}</button></div>`, 'is-wide');
        $('[data-pick-cat]', pick)?.addEventListener('change', (ev) => {
          $$('.pick-tile', pick).forEach((l) => { l.hidden = ev.target.value !== '*' && l.dataset.cat !== ev.target.value; });
        });
        $('[data-done]', pick).addEventListener('click', () => {
          const chosen = $$('input:checked', pick).map((i) => Number(i.value));
          // Keep the order already set, then add new picks in library order.
          ids = [...ids.filter((id) => chosen.includes(id)), ...chosen.filter((id) => !ids.includes(id))];
          pick.close();
          draw();
        });
        return;
      }
      draw();
    });
  };
  return { markup, wire, ids: () => ids };
}

export async function render(main, ctx) {
  let [files, posts] = await Promise.all([api(`/projects/${ctx.pid}/media`), api(`/projects/${ctx.pid}/posts`)]);
  let query = '';
  let sort = 'new';
  let view = 'all';
  let cat = '*'; // '*' every file, '' files without a category, otherwise that category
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
      <div class="cat-bar" role="group" aria-label="${t('Categories')}" data-cats></div>
      <div class="dropzone" data-dropzone>
        ${icon.upload}<span data-dz-text></span>
        <span class="f-hint">${t('PNG, JPG, GIF, WebP, AVIF, MP4, WebM, MOV or PDF')}</span>
        <input type="file" accept="${ACCEPT.join(',')}" multiple hidden data-file>
      </div>
      <div id="grid"></div>
      <div class="pick-bar" data-pickbar hidden></div>
    </div>`);

  // Asks for a category name; resolves with it ('' = no category), or null when cancelled.
  const askCategory = (title, current = '', required = false) => formDialog({
    title,
    fields: [{ name: 'category', label: t('Category'), placeholder: t('e.g. Logos, Event photos, Briefs'), max: 60, required, optional: !required }],
    values: { category: current },
    extra: html`<datalist id="cat-list">${categoriesOf(files).map((c) => html`<option value="${c}"></option>`)}</datalist>`,
    onOpen: (d, form) => form.elements.category.setAttribute('list', 'cat-list'),
    onSubmit: (v) => v.category.trim().replace(/\s+/g, ' '),
  });
  const setCategory = async (list, category) => {
    const saved = await Promise.all(list.map((f) => api(`/projects/${ctx.pid}/media/${f.id}`, { method: 'PATCH', body: { category } })));
    files = files.map((f) => saved.find((s) => s.id === f.id) || f);
  };

  const grid = $('#grid', main);
  const tile = (f) => html`
    <div class="media-item${picked.has(f.id) ? ' is-picked' : ''}">
      <button class="media-tile" type="button" data-id="${f.id}" title="${f.name}">
        ${thumb(f)}${f.mime.startsWith('video/') ? html`<span class="media-kind">${t('Video')}</span>` : ''}
        <span class="media-cap">${f.name}</span>
      </button>
      <label class="media-pick" title="${t('Select')}"><input type="checkbox" data-pick="${f.id}"${picked.has(f.id) ? html` checked` : ''} aria-label="${t('Select {name}', { name: f.name })}"></label>
    </div>`;
  const tiles = (list) => html`<div class="media-grid">${list.map(tile)}</div>`;

  const drawBar = () => {
    const bar = $('[data-pickbar]', main);
    bar.hidden = !picked.size;
    setHtml(bar, html`<b>${t('{n} selected', { n: picked.size })}</b>
      <button class="btn btn-sm" type="button" data-post-picked>${icon.plus}${t('New post with these')}</button>
      <button class="btn btn-sm" type="button" data-cat-picked>${icon.grid}${t('Move to category')}</button>
      <button class="btn btn-sm" type="button" data-clear>${t('Clear')}</button>`);
  };
  const drawCats = () => {
    const cats = categoriesOf(files);
    if (cat && cat !== '*' && !cats.includes(cat)) cats.push(cat); // a new, still empty category
    const n = (c) => files.filter((f) => f.category === c).length;
    const chip = (value, label, count) => html`<button class="cat-chip${cat === value ? ' is-active' : ''}" type="button" data-cat="${value}" aria-pressed="${cat === value}">${label}<span class="count">${count}</span></button>`;
    setHtml($('[data-cats]', main), html`
      ${chip('*', t('All'), files.length)}
      ${cats.map((c) => chip(c, c, n(c)))}
      ${files.some((f) => !f.category) && cats.length ? chip('', t('No category'), n('')) : ''}
      <button class="cat-chip cat-new" type="button" data-new-cat>${icon.plus}${t('New category')}</button>`);
    const into = cat && cat !== '*' ? cat : '';
    setHtml($('[data-dz-text]', main), html`${into ? t('Drag and drop files into “{cat}” here, or', { cat: into }) : t('Drag and drop images, videos or PDFs here, or')} <button type="button" class="link-btn" data-browse>${t('choose files')}</button>`);
  };
  const draw = () => {
    main.querySelectorAll('[data-view]').forEach((b) => { b.classList.toggle('is-active', b.dataset.view === view); b.setAttribute('aria-pressed', String(b.dataset.view === view)); });
    drawBar();
    drawCats();
    if (!files.length) { setHtml(grid, html`<p class="muted media-empty">${t('No files yet. Upload the photos, videos and PDFs this project uses.')}</p>`); return; }
    const named = (f) => (cat === '*' || f.category === cat) && f.name.toLowerCase().includes(query);
    const shown = files.filter(named).sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : sort === 'old' ? a.id - b.id : sort === 'size' ? b.size - a.size : b.id - a.id);
    if (view === 'all') { setHtml(grid, shown.length ? tiles(shown) : html`<p class="muted media-empty">${cat !== '*' && !query ? t('Nothing in this category yet. Upload files while it is selected, or move files here.') : t('No files match.')}</p>`); return; }

    // By post: each post with its files in carousel order (newest post first), then the files no post uses.
    const byId = new Map(files.map((f) => [f.id, f]));
    const groups = posts
      .map((p) => ({ p, list: p.media_ids.map((id) => byId.get(id)).filter(Boolean) }))
      .map((g) => ({ ...g, list: g.list.filter((f) => (cat === '*' || f.category === cat) && (!query || g.p.body.toLowerCase().includes(query) || named(f))) }))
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

  const upload = (list) => uploadFiles(ctx.pid, list, (saved) => { files.unshift(saved); draw(); }, cat === '*' ? '' : cat);

  const preview = (f) => {
    const by = f.uploaded_by ? ctx.userName(f.uploaded_by) : '';
    const inPosts = posts.filter((p) => p.media_ids.includes(f.id));
    const d = showDialog(html`
      <div class="modal-head"><h2 class="clamp1">${f.name}</h2><button class="icon-btn" type="button" data-close aria-label="${t('Close')}">${icon.close}</button></div>
      <div class="modal-body">
        <div class="preview">${isPdf(f) ? html`<a class="file-thumb big" href="${f.url}" target="_blank" rel="noopener">${icon.posts}<b>${t('Open PDF')}</b></a>`
          : f.mime.startsWith('video/') ? html`<video src="${f.url}" controls></video>` : html`<img src="${f.url}" alt="${f.name}">`}</div>
        <p class="meta-line">${fmtSize(f.size)} · ${by ? t('uploaded {date} by {name}', { date: fmtDate(f.created_at, { year: true }), name: by }) : t('uploaded {date}', { date: fmtDate(f.created_at, { year: true }) })}</p>
        <p class="meta-line">${t('Category')}: <b>${f.category || t('No category')}</b> · <button class="link-btn" type="button" data-recat>${t('Change')}</button></p>
        ${inPosts.length ? html`<p class="meta-line">${inPosts.length === 1 ? t('Used in 1 post') : t('Used in {n} posts', { n: inPosts.length })}</p>` : ''}
      </div>
      <div class="modal-foot">
        <button class="btn btn-danger-text" type="button" data-del>${icon.trash}${t('Delete')}</button><span class="grow"></span>
        <button class="btn btn-outline" type="button" data-link>${icon.link}${t('Copy link')}</button>
        <a class="btn btn-primary" href="${f.url}" download="${f.name}">${icon.download}${t('Download')}</a>
      </div>`, 'is-wide');
    $('[data-link]', d).addEventListener('click', () => copyText(new URL(f.url, location.origin).href));
    $('[data-recat]', d).addEventListener('click', async () => {
      const c = await askCategory(t('Category of {name}', { name: f.name }), f.category);
      if (c === null) return;
      try { await setCategory([f], c); d.close(); draw(); toast(t('Category saved.')); } catch (e) { toast(e.message, 'error'); }
    });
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
    const c = e.target.closest('[data-cat]');
    if (c) { cat = c.dataset.cat; draw(); return; }
    if (e.target.closest('[data-new-cat]')) {
      const name = await askCategory(t('New category'), '', true);
      if (name) { cat = name; draw(); toast(t('Upload files now, or select files and move them here.')); }
      return;
    }
    if (e.target.closest('[data-clear]')) { picked.clear(); draw(); return; }
    if (e.target.closest('[data-cat-picked]')) {
      const name = await askCategory(t('Move {n} files to a category', { n: picked.size }), cat === '*' ? '' : cat);
      if (name === null) return;
      try {
        await setCategory(files.filter((f) => picked.has(f.id)), name);
        picked.clear();
        draw();
        toast(t('Category saved.'));
      } catch (err) { toast(err.message, 'error'); }
      return;
    }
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
