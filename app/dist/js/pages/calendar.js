// Calendar of a project's posts (by date and time) and tasks (by due date). Day, week and month views.
import { $, addDays, api, fmtLongDate, fmtTime, html, icon, monthName, parseYmd, sameDay, setHtml, startOfDay, t, toast, weekdayShort, ymd } from '../lib.js';
import { locale } from '../i18n.js';
import { POST_STATUS, isLate, openPostDialog } from './posts.js';
import { openTaskDialog } from './tasks.js';

const startOfWeek = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
const fmt = (d) => d.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`;
const VIEWS = [['day', 'Day'], ['week', 'Week'], ['month', 'Month']];

export async function render(main, ctx) {
  let [posts, tasks] = await Promise.all([api(`/projects/${ctx.pid}/posts`), api(`/projects/${ctx.pid}/tasks`)]);
  let view = ['day', 'week', 'month'].includes(localStorage.getItem('sm.calView')) ? localStorage.getItem('sm.calView') : 'week';
  let anchor = startOfDay(new Date());
  let query = '';
  let show = { posts: true, tasks: true };
  try { show = { ...show, ...JSON.parse(localStorage.getItem('sm.calShow') || '{}') }; } catch { /* defaults */ }

  setHtml(main, html`
    <div class="toolbar cal-toolbar">
      <div class="cal-left">
        <button class="btn btn-outline btn-sm" type="button" data-cal="today">${t('Today')}</button>
        <button class="icon-btn sm" type="button" data-cal="prev" aria-label="${t('Previous')}">${icon.chevLeft}</button>
        <button class="icon-btn sm" type="button" data-cal="next" aria-label="${t('Next')}">${icon.chevRight}</button>
        <input class="date-jump" type="date" data-jump aria-label="${t('Go to date')}" title="${t('Go to date')}">
        <h3 class="cal-range" id="cal-range" aria-live="polite"></h3>
      </div>
      <div class="cal-right">
        <label class="chip-toggle"><input type="checkbox" data-show="posts"${show.posts ? html` checked` : ''}><span class="key key-post"></span>${t('Posts')}</label>
        <label class="chip-toggle"><input type="checkbox" data-show="tasks"${show.tasks ? html` checked` : ''}><span class="key key-task"></span>${t('Task due dates')}</label>
        <div class="seg" role="group" aria-label="${t('View')}">
          ${VIEWS.map(([v, label]) => html`<button class="seg-btn" type="button" data-view="${v}">${t(label)}</button>`)}
        </div>
        <label class="search">${icon.search}<input type="search" placeholder="${t('Search')}" aria-label="${t('Search posts and tasks')}" data-q></label>
      </div>
    </div>
    <div class="cal" id="cal"></div>`);
  const cal = $('#cal', main);

  const matches = (text) => !query || text.toLowerCase().includes(query);
  const datedPosts = () => (show.posts ? posts.filter((p) => p.scheduled_at && matches(p.body)) : []);
  const datedTasks = () => (show.tasks ? tasks.filter((x) => x.due_date && matches(x.title)) : []);
  const postChip = (p) => html`<button class="cal-item post s-${p.status}${isLate(p) ? ' is-late' : ''}" type="button" data-post="${p.id}" title="${t(POST_STATUS[p.status])}${isLate(p) ? ` (${t('time passed')})` : ''}: ${p.body}">${p.scheduled_at ? html`<b>${fmtTime(p.scheduled_at)}</b> ` : ''}${p.media_ids.length ? html`<span class="cal-media" aria-label="${t('{n} photos or videos', { n: p.media_ids.length })}">${icon.media}${p.media_ids.length}</span> ` : ''}${p.body}</button>`;
  const taskChip = (x) => html`<button class="cal-item task${x.status === 'done' ? ' is-done' : ''}" type="button" data-task="${x.id}" title="${t('Task due')}: ${x.title}">${icon.check}${x.title}</button>`;

  const draw = () => {
    const now = new Date();
    main.querySelectorAll('[data-view]').forEach((b) => { b.classList.toggle('is-active', b.dataset.view === view); b.setAttribute('aria-pressed', String(b.dataset.view === view)); });
    if (query) return drawResults();
    const ps = datedPosts();
    const ts = datedTasks();
    const postsOn = (day) => ps.filter((p) => sameDay(new Date(p.scheduled_at), day)).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
    const tasksOn = (day) => ts.filter((x) => sameDay(parseYmd(x.due_date), day));

    if (view === 'month') {
      const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
      const start = startOfWeek(first);
      $('#cal-range', main).textContent = `${monthName(first)} ${first.getFullYear()}`;
      const cells = [];
      for (let k = 0; k < 42; k++) {
        const day = addDays(start, k);
        const items = [...tasksOn(day).map(taskChip), ...postsOn(day).map(postChip)];
        cells.push(html`<div class="cal-mcell${day.getMonth() !== first.getMonth() ? ' other' : ''}${sameDay(day, now) ? ' is-today' : ''}" data-day="${ymd(day)}">
          <span class="mday">${day.getDate()}</span>${items.slice(0, 3)}${items.length > 3 ? html`<button class="link-btn more" type="button" data-goto="${ymd(day)}">${t('+{n} more', { n: items.length - 3 })}</button>` : ''}</div>`);
      }
      setHtml(cal, html`<div class="cal-month">${Array.from({ length: 7 }, (_, i) => html`<div class="cal-head"><b>${weekdayShort(addDays(start, i))}</b></div>`)}${cells}</div>`);
      return;
    }

    const n = view === 'day' ? 1 : 7;
    const start = view === 'day' ? anchor : startOfWeek(anchor);
    const days = Array.from({ length: n }, (_, i) => addDays(start, i));
    $('#cal-range', main).textContent = n === 1 ? fmtLongDate(anchor) : `${fmt(days[0])} – ${fmt(days[6])} ${days[6].getFullYear()}`;
    const rows = [];
    if (show.tasks) {
      rows.push(html`<div class="cal-time allday"><span>${t('Tasks')}</span></div>`);
      days.forEach((day) => rows.push(html`<div class="cal-cell allday" data-due="${ymd(day)}">${tasksOn(day).map(taskChip)}</div>`));
    }
    for (let h = 0; h < 24; h++) {
      rows.push(html`<div class="cal-time" data-hour="${h}"><span>${hourLabel(h)}</span></div>`);
      days.forEach((day) => {
        const slot = new Date(day); slot.setHours(h);
        const end = new Date(slot); end.setHours(h + 1);
        const past = end <= now;
        const items = ps.filter((p) => { const w = new Date(p.scheduled_at); return w >= slot && w < end; });
        const nowLine = sameDay(day, now) && now.getHours() === h ? html`<span class="cal-now" style="top:${(now.getMinutes() / 60) * 100}%"></span>` : '';
        rows.push(html`<div class="cal-cell${past ? ' past' : ''}" data-slot="${slot.toISOString()}">${nowLine}${items.map(postChip)}</div>`);
      });
    }
    setHtml(cal, html`<div class="cal-grid" style="--days:${n}"><div class="cal-corner"></div>${days.map((day) => html`
      <div class="cal-head${sameDay(day, now) ? ' is-today' : ''}"><b>${weekdayShort(day)}</b><span>${day.getDate()}</span></div>`)}${rows}</div>`);
  };

  // While searching: every match on any date (newest first, undated last), not only the visible week or month.
  const drawResults = () => {
    const hits = [
      ...(show.posts ? posts.filter((p) => matches(p.body)).map((p) => ({ when: p.scheduled_at ? new Date(p.scheduled_at) : null, chip: postChip(p) })) : []),
      ...(show.tasks ? tasks.filter((x) => matches(`${x.title}\n${x.notes}`)).map((x) => ({ when: x.due_date ? parseYmd(x.due_date) : null, chip: taskChip(x) })) : []),
    ].sort((a, b) => (b.when ?? 0) - (a.when ?? 0));
    $('#cal-range', main).textContent = hits.length === 1 ? t('1 result') : t('{n} results', { n: hits.length });
    setHtml(cal, hits.length ? html`<ul class="cal-results">${hits.map((h) => html`
      <li><span class="cr-date">${h.when ? fmtLongDate(h.when) : t('No date')}</span>${h.chip}
        ${h.when ? html`<button class="link-btn cr-go" type="button" data-goto="${ymd(h.when)}">${t('Show in calendar')}</button>` : ''}</li>`)}</ul>`
      : html`<p class="muted cal-noresults">${t('Nothing matches your search.')}</p>`);
    cal.scrollTop = 0;
  };

  const scrollToNow = () => {
    const row = $(`.cal-time[data-hour="${Math.max(0, new Date().getHours() - 2)}"]`, cal);
    if (row) cal.scrollTop = row.offsetTop - 70;
  };

  main.onclick = async (e) => {
    const b = e.target.closest('[data-cal],[data-view],[data-goto]');
    if (b) {
      query = ''; $('[data-q]', main).value = ''; // moving around the calendar ends a search
      if (b.dataset.goto) { anchor = parseYmd(b.dataset.goto); view = 'day'; }
      if (b.dataset.view) { view = b.dataset.view; localStorage.setItem('sm.calView', view); }
      if (b.dataset.cal === 'today') anchor = startOfDay(new Date());
      if (b.dataset.cal === 'prev' || b.dataset.cal === 'next') {
        const dir = b.dataset.cal === 'prev' ? -1 : 1;
        anchor = view === 'month' ? new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1) : addDays(anchor, dir * (view === 'day' ? 1 : 7));
      }
      draw();
      if (view === 'month') cal.scrollTop = 0;
      else if (b.dataset.view || b.dataset.cal === 'today' || b.dataset.goto) scrollToNow();
      return;
    }
    const pc = e.target.closest('[data-post]');
    if (pc) {
      const post = posts.find((p) => p.id === Number(pc.dataset.post));
      const res = await openPostDialog(ctx, post);
      if (res) { posts = res.deleted ? posts.filter((p) => p.id !== post.id) : posts.map((p) => (p.id === post.id ? res : p)); toast(res.deleted ? t('Post deleted.') : t('Post saved.')); draw(); }
      return;
    }
    const tc = e.target.closest('[data-task]');
    if (tc) {
      const task = tasks.find((x) => x.id === Number(tc.dataset.task));
      const res = await openTaskDialog(ctx, task);
      if (res) { tasks = res.deleted ? tasks.filter((x) => x.id !== task.id) : tasks.map((x) => (x.id === task.id ? res : x)); toast(res.deleted ? t('Task deleted.') : t('Task saved.')); draw(); }
      return;
    }
    const due = e.target.closest('[data-due]');
    if (due) {
      const res = await openTaskDialog(ctx, null, { due_date: due.dataset.due });
      if (res) { tasks.push(res); toast(t('Task added.')); draw(); }
      return;
    }
    const cell = e.target.closest('[data-slot],[data-day]');
    if (!cell) return;
    const when = cell.dataset.slot ? new Date(cell.dataset.slot) : parseYmd(cell.dataset.day);
    // An earlier day in the month: open it, to see what happened that day.
    if (cell.dataset.day && when < startOfDay(new Date())) { anchor = when; view = 'day'; draw(); scrollToNow(); return; }
    if (cell.dataset.day) when.setHours(10);
    // An hour that is over: record a post that already went out.
    const done = cell.dataset.slot && when.getTime() + 3_600_000 <= Date.now();
    if (!done && when < new Date()) when.setTime(Date.now() + 3_600_000 - (Date.now() % 3_600_000)); // later today: the next full hour
    const res = await openPostDialog(ctx, null, { when, ...(done ? { status: 'published' } : {}) });
    if (res) { posts.push(res); toast(t('Post saved.')); draw(); }
  };
  main.onchange = (e) => {
    if (e.target.matches('[data-jump]')) {
      if (!e.target.value) return;
      anchor = parseYmd(e.target.value);
      query = ''; $('[data-q]', main).value = '';
      if (view === 'month') { draw(); cal.scrollTop = 0; } else { draw(); scrollToNow(); }
      return;
    }
    const s = e.target.closest('[data-show]');
    if (!s) return;
    show[s.dataset.show] = s.checked;
    localStorage.setItem('sm.calShow', JSON.stringify(show));
    draw();
  };
  main.oninput = (e) => {
    if (!e.target.matches('[data-q]')) return;
    query = e.target.value.trim().toLowerCase();
    draw();
  };

  draw();
  if (view !== 'month') scrollToNow();
}
