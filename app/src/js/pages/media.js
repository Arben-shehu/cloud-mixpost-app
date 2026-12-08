// Media library: images and videos uploaded to the server, shared by everyone on the project.
import { $, api, confirmDialog, copyText, fmtDate, fmtSize, html, icon, setHtml, showDialog, t, toast } from '../lib.js';

const ACCEPT = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime'];

export async function render(main, ctx) {
  let files = await api(`/projects/${ctx.pid}/media`);
  let query = '';
  let sort = 'new';

  setHtml(main, html`
    <div class="toolbar">
      <label class="search">${icon.search}<input type="search" placeholder="${t('Search by name')}" aria-label="${t('Search by name')}" data-q></label>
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
      <div class="media-grid" id="grid"></div>
    </div>`);

  const grid = $('#grid', main);
  const draw = () => {
    const shown = files.filter((f) => f.name.toLowerCase().includes(query)).sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : sort === 'old' ? a.id - b.id : sort === 'size' ? b.size - a.size : b.id - a.id);
    if (!files.length) { setHtml(grid, html`<p class="muted media-empty">${t('No files yet. Upload the photos and videos this project uses.')}</p>`); return; }
    if (!shown.length) { setHtml(grid, html`<p class="muted media-empty">${t('No files match.')}</p>`); return; }
    setHtml(grid, html`${shown.map((f) => html`
      <button class="media-tile" type="button" data-id="${f.id}" title="${f.name}">
        ${f.mime.startsWith('video/') ? html`<video src="${f.url}#t=0.1" preload="metadata" muted></video><span class="media-kind">${t('Video')}</span>` : html`<img src="${f.url}" alt="" loading="lazy">`}
        <span class="media-cap">${f.name}</span>
      </button>`)}`);
  };

  const upload = async (list) => {
    const ok = [...list].filter((f) => ACCEPT.includes(f.type));
    if (ok.length < list.length) toast(t('Some files were skipped: only images and videos can be uploaded.'));
    for (let i = 0; i < ok.length; i++) {
      toast(t('Uploading {i} of {n}: {name}', { i: i + 1, n: ok.length, name: ok[i].name }));
      try {
        const saved = await api(`/projects/${ctx.pid}/media`, {
          method: 'POST', raw: true, body: ok[i],
          headers: { 'Content-Type': ok[i].type, 'X-File-Name': encodeURIComponent(ok[i].name) },
        });
        files.unshift(saved);
        draw();
      } catch (e) {
        toast(`${ok[i].name}: ${e.message}`, 'error');
        return;
      }
    }
    if (ok.length) toast(ok.length === 1 ? t('File uploaded.') : t('{n} files uploaded.', { n: ok.length }));
  };

  const preview = (f) => {
    const by = f.uploaded_by ? ctx.userName(f.uploaded_by) : '';
    const d = showDialog(html`
      <div class="modal-head"><h2 class="clamp1">${f.name}</h2><button class="icon-btn" type="button" data-close aria-label="${t('Close')}">${icon.close}</button></div>
      <div class="modal-body">
        <div class="preview">${f.mime.startsWith('video/') ? html`<video src="${f.url}" controls></video>` : html`<img src="${f.url}" alt="${f.name}">`}</div>
        <p class="meta-line">${fmtSize(f.size)} · ${by ? t('uploaded {date} by {name}', { date: fmtDate(f.created_at, { year: true }), name: by }) : t('uploaded {date}', { date: fmtDate(f.created_at, { year: true }) })}</p>
      </div>
      <div class="modal-foot">
        <button class="btn btn-danger-text" type="button" data-del>${icon.trash}${t('Delete')}</button><span class="grow"></span>
        <button class="btn btn-outline" type="button" data-link>${icon.link}${t('Copy link')}</button>
        <a class="btn btn-primary" href="${f.url}" download="${f.name}">${icon.download}${t('Download')}</a>
      </div>`, 'is-wide');
    $('[data-link]', d).addEventListener('click', () => copyText(new URL(f.url, location.origin).href));
    $('[data-del]', d).addEventListener('click', async () => {
      if (!(await confirmDialog({ title: t('Delete this file?'), text: t('{name} will be removed for everyone. This cannot be undone.', { name: f.name }), confirm: t('Delete'), danger: true }))) return;
      try {
        await api(`/projects/${ctx.pid}/media/${f.id}`, { method: 'DELETE' });
        files = files.filter((x) => x.id !== f.id);
        d.close();
        draw();
        toast(t('File deleted.'));
      } catch (e) { toast(e.message, 'error'); }
    });
  };

  const input = $('[data-file]', main);
  input.addEventListener('change', () => { upload(input.files); input.value = ''; });
  main.onclick = (e) => {
    if (e.target.closest('[data-browse]')) input.click();
    const tile = e.target.closest('.media-tile');
    if (tile) preview(files.find((f) => f.id === Number(tile.dataset.id)));
  };
  $('[data-q]', main).addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); draw(); });
  $('[data-sort]', main).addEventListener('change', (e) => { sort = e.target.value; draw(); });
  const dz = $('[data-dropzone]', main);
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('is-over'); }));
  dz.addEventListener('drop', (e) => upload(e.dataTransfer.files));
  draw();
}
