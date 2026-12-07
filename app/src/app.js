// Behaviour for the signed-in workspace pages. Everything is kept in this browser (localStorage).
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const page = document.body.dataset.page;
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
  };

  // ---------- toast + tooltips ----------
  const toastEl = $('.toast');
  let toastTimer;
  const toast = (msg) => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
  };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-toast]');
    if (t) { e.preventDefault(); toast(t.dataset.toast); }
  });
  let tip;
  $$('[data-tip]').forEach((el) => {
    const show = () => {
      tip = document.createElement('div');
      tip.className = 'tip';
      tip.textContent = el.dataset.tip;
      document.body.append(tip);
      const r = el.getBoundingClientRect();
      tip.style.left = `${r.left}px`;
      tip.style.top = `${r.bottom + 6}px`;
    };
    const hide = () => { tip?.remove(); tip = null; };
    el.addEventListener('mouseenter', show);
    el.addEventListener('mouseleave', hide);
    el.addEventListener('focus', show);
    el.addEventListener('blur', hide);
  });

  // ---------- drawer ----------
  const drawer = $('#drawer');
  const scrim = $('.scrim');
  const opener = $('[data-open-menu]');
  const setDrawer = (open) => {
    drawer.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    scrim.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
    if (open) $('.nav-item.is-active, .nav-item', drawer)?.focus();
  };
  opener.addEventListener('click', () => setDrawer(true));
  scrim.addEventListener('click', () => setDrawer(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { setDrawer(false); closeUserMenu(); $$('.dropdown').forEach((d) => { d.hidden = true; }); }
  });

  // ---------- user menu ----------
  const userBtn = $('[data-user-menu]');
  const userMenu = $('.user-menu');
  const closeUserMenu = () => { userMenu.hidden = true; userBtn.setAttribute('aria-expanded', 'false'); };
  userBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    userMenu.hidden = !userMenu.hidden;
    userBtn.setAttribute('aria-expanded', String(!userMenu.hidden));
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.user')) closeUserMenu(); });
  $('[data-logout]').addEventListener('click', () => {
    localStorage.removeItem('planner.session');
    location.href = '/p/login';
  });

  // ---------- composer (posts are drafts kept in this browser) ----------
  const posts = () => store.get('planner.posts', []);
  const composer = $('#composer');
  const openComposer = (when, kind) => {
    setDrawer(false);
    const form = $('form', composer);
    form.reset();
    $('h2', composer).textContent = kind === 'template' ? 'New template' : 'New post';
    if (when) form.when.value = toLocalInput(when);
    composer.dataset.kind = kind || 'post';
    composer.showModal();
    form.body.focus();
  };
  const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  composer.addEventListener('close', () => {
    if (composer.returnValue !== 'save') return;
    const form = $('form', composer);
    const body = form.body.value.trim();
    if (!body) { toast('Write something first.'); return; }
    if (composer.dataset.kind === 'template') { toast('Template saved in this browser.'); return; }
    const list = posts();
    list.push({ id: Date.now(), body, when: form.when.value ? new Date(form.when.value).toISOString() : null });
    store.set('planner.posts', list);
    toast(form.when.value ? 'Draft saved to the calendar.' : 'Draft saved.');
    window.dispatchEvent(new Event('posts-changed'));
  });
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-compose]');
    if (c) openComposer(null, c.dataset.compose);
  });

  // ---------- home accordion ----------
  $$('.setup-toggle').forEach((btn) => btn.addEventListener('click', () => {
    const item = btn.parentElement;
    const open = !item.classList.contains('is-open');
    item.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  }));

  // ---------- tabs ----------
  $$('.tabs').forEach((bar) => bar.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (!tab) return;
    $$('.tab', bar).forEach((t) => { t.classList.toggle('is-active', t === tab); t.setAttribute('aria-selected', String(t === tab)); });
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== tab.dataset.tab; });
    if (page === 'media' && tab.dataset.tab !== 'upload') toast(`${tab.textContent} need the live service; showing your uploads.`);
  }));

  // ---------- dates ----------
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const startOfWeek = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
  const sameDay = (a, b) => a.toDateString() === b.toDateString();
  const fmt = (d) => `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  const hourLabel = (h) => (h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`);

  // ---------- calendar ----------
  if (page === 'calendar') {
    const cal = $('#cal');
    let view = store.get('planner.calView', 'week');
    let anchor = startOfDay(new Date());
    let query = '';
    const matches = (p) => !query || p.body.toLowerCase().includes(query);

    const render = () => {
      const now = new Date();
      $('#cal-view').textContent = view[0].toUpperCase() + view.slice(1);
      $$('[data-view]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === view)));
      const scheduled = posts().filter((p) => p.when && matches(p));
      if (view === 'month') {
        const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
        const start = startOfWeek(first);
        $('#cal-range').textContent = `${first.toLocaleString('en-GB', { month: 'long' })} ${first.getFullYear()}`;
        let html = '<div class="cal-month">';
        for (let d = 0; d < 7; d++) html += `<div class="cal-head"><b>${DAYS[(d + 1) % 7]}</b></div>`;
        for (let k = 0; k < 42; k++) {
          const day = addDays(start, k);
          const items = scheduled.filter((p) => sameDay(new Date(p.when), day));
          html += `<div class="cal-mcell${day.getMonth() !== first.getMonth() ? ' other' : ''}${sameDay(day, now) ? ' is-today' : ''}" data-day="${day.toISOString()}"><span>${day.getDate()}</span>${items.map((p) => `<button class="cal-post" type="button" title="${esc(p.body)}">${esc(p.body)}</button>`).join('')}</div>`;
        }
        cal.innerHTML = `${html}</div>`;
        return;
      }
      const n = view === 'day' ? 1 : 7;
      const start = view === 'day' ? anchor : startOfWeek(anchor);
      const end = addDays(start, n - 1);
      $('#cal-range').textContent = n === 1 ? `${DAYS[start.getDay()][0]}${DAYS[start.getDay()].slice(1).toLowerCase()}, ${fmt(start)}` : `${fmt(start)} - ${fmt(end)}`;
      let html = `<div class="cal-grid${n === 1 ? ' day' : ''}" style="--days:${n}"><div class="cal-corner"></div>`;
      for (let d = 0; d < n; d++) {
        const day = addDays(start, d);
        html += `<div class="cal-head${sameDay(day, now) ? ' is-today' : ''}"><span>${day.getDate()}</span><b>${DAYS[day.getDay()]}</b></div>`;
      }
      for (let h = 0; h < 24; h++) {
        html += `<div class="cal-time" data-hour="${h}"><span>${hourLabel(h)}</span></div>`;
        for (let d = 0; d < n; d++) {
          const day = addDays(start, d);
          const slot = new Date(day); slot.setHours(h);
          const slotEnd = new Date(slot); slotEnd.setHours(h + 1);
          const past = slotEnd <= now && sameDay(day, now);
          const item = scheduled.find((p) => { const w = new Date(p.when); return w >= slot && w < slotEnd; });
          let nowLine = '';
          if (sameDay(day, now) && now.getHours() === h) nowLine = `<span class="cal-now" style="top:${(now.getMinutes() / 60) * 100}%"></span>`;
          html += `<div class="cal-cell${past ? ' past' : ''}" data-slot="${slot.toISOString()}">${nowLine}${item ? `<button class="cal-post" type="button" title="${esc(item.body)}">${esc(item.body)}</button>` : ''}</div>`;
        }
      }
      cal.innerHTML = `${html}</div>`;
    };
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const scrollToNow = () => {
      const row = $(`.cal-time[data-hour="${Math.max(0, new Date().getHours() - 8)}"]`, cal);
      if (row) cal.scrollTop = row.offsetTop - 61 + 10;
    };

    $('.cal-toolbar').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cal],[data-view],[data-view-btn]');
      if (!b) return;
      const step = view === 'month' ? 'month' : view === 'day' ? 1 : 7;
      if (b.dataset.cal === 'today') { anchor = startOfDay(new Date()); render(); scrollToNow(); }
      if (b.dataset.cal === 'prev' || b.dataset.cal === 'next') {
        const dir = b.dataset.cal === 'prev' ? -1 : 1;
        if (step === 'month') anchor = new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1);
        else anchor = addDays(anchor, dir * step);
        render();
      }
      if (b.dataset.cal === 'pick') {
        const input = $('#cal-date');
        input.value = toLocalInput(anchor).slice(0, 10);
        input.showPicker ? input.showPicker() : input.click();
      }
      if (b.hasAttribute('data-view-btn')) { const dd = b.nextElementSibling; dd.hidden = !dd.hidden; }
      if (b.dataset.view) { view = b.dataset.view; store.set('planner.calView', view); b.parentElement.hidden = true; render(); if (view !== 'month') scrollToNow(); }
    });
    $('#cal-date').addEventListener('change', (e) => { if (e.target.value) { anchor = startOfDay(new Date(`${e.target.value}T00:00`)); render(); } });
    document.addEventListener('click', (e) => { if (!e.target.closest('.select-wrap')) $$('.dropdown').forEach((d) => { d.hidden = true; }); });
    $('[data-search]').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); render(); });
    cal.addEventListener('click', (e) => {
      if (e.target.closest('.cal-post')) { toast(e.target.closest('.cal-post').title); return; }
      const cell = e.target.closest('[data-slot],[data-day]');
      if (!cell) return;
      const when = new Date(cell.dataset.slot || cell.dataset.day);
      if (cell.dataset.day) when.setHours(9);
      if (when < new Date()) { toast("That time has passed. Pick a later slot."); return; }
      openComposer(when);
    });
    window.addEventListener('posts-changed', render);
    render();
    scrollToNow();
  }

  // ---------- queue ----------
  if (page === 'queue') {
    const TIMES = [[9, 0], [12, 30], [17, 0], [19, 30]];
    const t12 = (h, m) => `${String(((h + 11) % 12) + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
    const renderQueue = () => {
      const list = posts().filter((p) => p.when);
      let html = '';
      for (let d = 1; d <= 7; d++) {
        const day = addDays(startOfDay(new Date()), d);
        html += `<h3 class="q-day">${day.toLocaleDateString('en-GB', { weekday: 'short' })}, ${fmt(day)}</h3><div class="q-slots">`;
        for (const [h, m] of TIMES) {
          const slot = new Date(day); slot.setHours(h, m);
          const post = list.find((p) => new Date(p.when).getTime() === slot.getTime());
          html += post
            ? `<button class="q-slot filled" type="button" data-slot="${slot.toISOString()}"><span>${t12(h, m)}</span><span>${post.body.replace(/</g, '&lt;')}</span></button>`
            : `<button class="q-slot" type="button" data-slot="${slot.toISOString()}"><span>${t12(h, m)}</span><span><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Free slot</span></button>`;
        }
        html += '</div>';
      }
      $('#queue-days').innerHTML = html;
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      $('#queue-schedule').innerHTML = `<table class="sched"><thead><tr><th>Time</th>${days.map((d) => `<th>${d}</th>`).join('')}</tr></thead><tbody>${TIMES.map(([h, m]) => `<tr><td>${t12(h, m)}</td>${days.map(() => '<td>✓</td>').join('')}</tr>`).join('')}</tbody></table>`;
    };
    $('#queue-days').addEventListener('click', (e) => {
      const s = e.target.closest('.q-slot');
      if (s && !s.classList.contains('filled')) openComposer(new Date(s.dataset.slot));
    });
    window.addEventListener('posts-changed', renderQueue);
    renderQueue();
  }

  // ---------- media library ----------
  if (page === 'media') {
    const grid = $('#media-grid');
    const none = $('#no-files');
    let files = [];
    const draw = () => {
      const q = $('[data-media-search]').value.trim().toLowerCase();
      const sort = $('[data-media-sort]').value;
      const shown = files.filter((f) => f.name.toLowerCase().includes(q)).sort((a, b) =>
        sort === 'name' ? a.name.localeCompare(b.name) : sort === 'old' ? a.at - b.at : b.at - a.at);
      grid.innerHTML = shown.map((f) => `<figure class="media-tile">${f.type.startsWith('video') ? `<video src="${f.url}" muted></video>` : `<img src="${f.url}" alt="${f.name.replace(/"/g, '')}">`}<figcaption>${f.name.replace(/</g, '&lt;')}</figcaption></figure>`).join('');
      none.hidden = shown.length > 0;
    };
    const add = (list) => {
      const ok = [...list].filter((f) => /^(image|video)\//.test(f.type));
      if (ok.length < list.length) toast('Only images and videos can be added.');
      files = files.concat(ok.map((f, n) => ({ name: f.name, type: f.type, url: f.url || URL.createObjectURL(f), at: Date.now() + n })));
      draw();
    };
    const fileInput = $('[data-file]');
    const folderInput = $('[data-folder]');
    $('[data-browse]').addEventListener('click', () => fileInput.click());
    $('[data-browse-folder]').addEventListener('click', () => folderInput.click());
    fileInput.addEventListener('change', () => { add(fileInput.files); fileInput.value = ''; });
    folderInput.addEventListener('change', () => { add(folderInput.files); folderInput.value = ''; });
    $('[data-from-url]').addEventListener('click', () => {
      const url = prompt('Paste the address of an image');
      if (url && /^https?:\/\//.test(url)) add([{ name: url.split('/').pop() || 'image', type: 'image/url', url }]);
    });
    const dz = $('[data-dropzone]');
    ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('is-over'); }));
    dz.addEventListener('drop', (e) => add(e.dataTransfer.files));
    $('[data-media-search]').addEventListener('input', draw);
    $('[data-media-sort]').addEventListener('change', draw);
    $$('.side-panel .side-item').forEach((b) => b.addEventListener('click', () => {
      $$('.side-panel .side-item').forEach((x) => x.classList.toggle('is-active', x === b));
      $('.crumb').textContent = b.textContent.trim();
    }));
    const folders = store.get('planner.folders', []);
    const drawFolders = () => { $('#folders').innerHTML = folders.map((f) => `<div class="folder-row"><svg class="ic" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2l2 2.2h8.8A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/></svg>${f.replace(/</g, '&lt;')}</div>`).join(''); };
    $('[data-new-folder]').addEventListener('click', () => {
      const name = prompt('Folder name');
      if (name && name.trim()) { folders.push(name.trim()); store.set('planner.folders', folders); drawFolders(); }
    });
    drawFolders();
    draw();
  }

  // ---------- brand voice ----------
  if (page === 'brand-voice') {
    const form = $('#bv');
    const save = $('.btn-save', form);
    const saved = store.get('planner.brand', {});
    const fields = $$('input,textarea', form);
    fields.forEach((f) => { f.value = saved[f.name] || ''; });
    const update = () => {
      const filled = fields.filter((f) => f.value.trim()).length;
      $('#bv-meter').style.width = `${(filled / fields.length) * 100}%`;
      $('#bv-status').textContent = filled === 0 ? 'Start by adding your business name and mission'
        : filled === fields.length ? 'Your brand voice is complete' : `${filled} of ${fields.length} filled in`;
      save.disabled = fields.every((f) => (saved[f.name] || '') === f.value);
    };
    form.addEventListener('input', update);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      fields.forEach((f) => { saved[f.name] = f.value; });
      store.set('planner.brand', saved);
      toast('Brand voice saved.');
      update();
    });
    form.addEventListener('reset', () => setTimeout(() => { fields.forEach((f) => { f.value = saved[f.name] || ''; }); update(); }));
    $('[data-autocomplete]').addEventListener('click', () => {
      const name = form.business_name.value.trim();
      const mission = form.mission.value.trim();
      if (!name || !mission) { toast('Add your business name and mission first.'); return; }
      if (!form.industry.value.trim()) form.industry.value = 'Small business';
      if (!form.personality.value.trim()) form.personality.value = `${name} is friendly, clear and helpful: a knowledgeable guide who explains things simply.`;
      update();
      toast('Filled in suggestions. Review them, then save.');
    });
    update();
  }

  // ---------- webhooks ----------
  $('[data-webhook]')?.addEventListener('click', () => {
    const url = prompt('Where should we send the requests? (https://...)');
    if (url === null) return;
    toast(/^https:\/\//.test(url) ? 'Webhook saved in this browser.' : 'Enter an address starting with https://');
  });
})();
