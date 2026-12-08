// Analytics from numbers entered by hand (copied from each platform's insights), per account and date.
import { locale } from '../i18n.js';
import { $, PLATFORMS, addDays, api, compact, emptyState, fmtDate, fmtNum, formDialog, html, icon, parseYmd, raw, setHtml, startOfDay, t, toast, todayYmd, ymd } from '../lib.js';

// Validated categorical palette (light surface #fff); colour follows the account, never its rank.
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const OTHER = '#9a9a9a';
const MEASURES = [['followers', 'Followers'], ['reach', 'Reach'], ['impressions', 'Impressions'], ['engagement', 'Engagement'], ['clicks', 'Link clicks']];
const PERIODS = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months'], ['all', 'All time']];

const niceTicks = (min, max, count = 4) => {
  if (min === max) { const pad = Math.max(1, Math.round(Math.abs(min) * 0.05)); min -= pad; max += pad; }
  const rough = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].find((m) => m * mag >= rough) * mag);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  return { lo, hi, ticks };
};

function entryDialog(ctx, accounts, entry = null, defaults = {}) {
  const base = `/projects/${ctx.pid}/metrics`;
  const num = (name, label, hint) => ({ name, label: t(label), type: 'number', min: 0, step: 1, half: true, optional: true, hint: hint && t(hint) });
  return formDialog({
    title: entry ? t('Edit numbers') : t('Add numbers'),
    fields: [
      { name: 'account_id', label: t('Account'), type: 'select', half: true, options: accounts.map((a) => ({ value: a.id, label: `${PLATFORMS[a.platform]?.name} · ${a.name}` })) },
      { name: 'date', label: t('Date'), type: 'date', half: true, required: true },
      num('followers', 'Followers', 'The count on that date'),
      num('reach', 'Reach', 'People reached'),
      num('impressions', 'Impressions', 'Times shown'),
      num('engagement', 'Engagement', 'Likes, comments, shares, saves'),
      num('clicks', 'Link clicks'),
      { name: 'notes', label: t('Notes'), optional: true, max: 500, placeholder: t('e.g. boosted post, campaign started') },
    ],
    values: entry || { account_id: accounts[0]?.id, date: todayYmd(), ...defaults },
    submit: entry ? t('Save') : t('Add numbers'),
    extra: html`<p class="f-hint">${t("Copy these from the platform's own insights page (Meta Business Suite, LinkedIn page analytics, TikTok Studio…). Followers is the total on the date. The other numbers cover the time since the previous entry, for example the past week.")}</p>`,
    onSubmit: (v) => api(entry ? `${base}/${entry.id}` : base, { method: entry ? 'PATCH' : 'POST', body: { ...v, account_id: Number(v.account_id) } }),
    onDelete: entry ? () => api(`${base}/${entry.id}`, { method: 'DELETE' }).then(() => ({ deleted: true })) : null,
    deleteLabel: t('Delete entry'),
  });
}

export async function render(main, ctx) {
  let [accounts, metrics] = await Promise.all([api(`/projects/${ctx.pid}/accounts`), api(`/projects/${ctx.pid}/metrics`)]);
  let period = localStorage.getItem('sm.an.period') || '90';
  let only = 'all';
  const colorOf = (id) => { const i = accounts.findIndex((a) => a.id === id); return i >= 0 && i < SERIES.length ? SERIES[i] : OTHER; };
  const accName = (id) => { const a = accounts.find((x) => x.id === id); return a ? `${a.name} · ${PLATFORMS[a.platform]?.name || a.platform}` : t('Removed account'); };

  if (!accounts.length) {
    setHtml(main, html`<div class="page">${emptyState({
      ic: icon.analytics, title: t('Add an account first'),
      text: t("Analytics are kept per social account. Add the project's accounts, then enter their numbers here."),
      actions: html`<a class="btn btn-primary" href="${ctx.url('accounts')}">${icon.plus}${t('Add accounts')}</a>`,
    })}</div>`);
    return;
  }

  const draw = () => {
    const from = period === 'all' ? null : ymd(addDays(startOfDay(new Date()), -Number(period)));
    const rows = metrics.filter((m) => (!from || m.date >= from) && (only === 'all' || m.account_id === Number(only)))
      .sort((a, b) => b.date.localeCompare(a.date) || a.account_id - b.account_id);
    const ids = only === 'all' ? accounts.map((a) => a.id) : [Number(only)];

    // headline numbers
    const sum = (k) => (rows.some((r) => r[k] != null) ? rows.reduce((s, r) => s + (r[k] || 0), 0) : null);
    let fNow = null, fStart = null, fSince = null, fPoints = 0;
    for (const id of ids) {
      const pts = rows.filter((r) => r.account_id === id && r.followers != null).sort((a, b) => a.date.localeCompare(b.date));
      if (!pts.length) continue;
      fNow = (fNow || 0) + pts[pts.length - 1].followers;
      fStart = (fStart || 0) + pts[0].followers;
      fPoints = Math.max(fPoints, pts.length);
      if (!fSince || pts[0].date < fSince) fSince = pts[0].date;
    }
    const reach = sum('reach');
    const engagement = sum('engagement');
    const rate = reach && engagement != null ? t('{p}% of reach', { p: ((engagement / reach) * 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }) : '';
    const delta = fPoints > 1 ? fNow - fStart : null;
    const tile = (label, value, sub = '', cls = '') => html`<div class="stat"><span class="stat-label">${label}</span><span class="stat-value">${compact(value)}</span>${sub ? html`<span class="stat-sub ${cls}">${sub}</span>` : ''}</div>`;

    setHtml(main, html`
      <div class="toolbar">
        <div class="seg" role="group" aria-label="${t('Period')}">${PERIODS.map(([k, label]) => html`<button class="seg-btn${period === k ? ' is-active' : ''}" type="button" aria-pressed="${period === k}" data-period="${k}">${t(label)}</button>`)}</div>
        <label class="select-label">${t('Account')}
          <select class="select" data-only><option value="all">${t('All accounts')}</option>${accounts.map((a) => html`<option value="${a.id}"${String(a.id) === only ? raw(' selected') : ''}>${accName(a.id)}</option>`)}</select>
        </label>
        <span class="grow"></span>
        <button class="btn btn-primary" type="button" data-add>${icon.plus}${t('Add numbers')}</button>
      </div>
      <div class="page">
        ${!metrics.length ? emptyState({
          ic: icon.analytics, title: t('No numbers yet'),
          text: t("Once a week (or month), copy each account's followers, reach and engagement from the platform's insights page into here. Charts and totals build up from those entries."),
          actions: html`<button class="btn btn-primary" type="button" data-add>${icon.plus}${t('Add the first numbers')}</button>`,
        }) : html`
        <div class="stats">
          ${tile(t('Followers'), fNow, delta == null ? '' : t('{sign}{n} since {date}', { sign: delta >= 0 ? '+' : '−', n: fmtNum(Math.abs(delta)), date: fmtDate(fSince) }), delta == null ? '' : delta >= 0 ? 'is-up' : 'is-down')}
          ${tile(t('Reach'), reach)}
          ${tile(t('Impressions'), sum('impressions'))}
          ${tile(t('Engagement'), engagement, rate)}
          ${tile(t('Link clicks'), sum('clicks'))}
        </div>
        ${rows.length ? html`
        <div class="cols">
          <section class="card chart-card"><div class="card-head"><h3>${t('Followers over time')}</h3></div><div class="chart" id="chart-followers"></div></section>
          <section class="card chart-card"><div class="card-head"><h3>${t('Reach by account')}</h3><span class="muted small">${t(PERIODS.find((p) => p[0] === period)[1])}</span></div><div class="bars" id="chart-reach"></div></section>
        </div>` : html`<p class="muted">${t('No entries in this period. Pick a longer period or add numbers.')}</p>`}
        <section class="section">
          <h3 class="section-title">${t('Entries')}</h3>
          ${rows.length ? html`<div class="table-wrap card"><table class="table">
            <thead><tr><th>${t('Date')}</th><th>${t('Account')}</th>${MEASURES.map(([, l]) => html`<th class="num">${t(l)}</th>`)}<th>${t('Notes')}</th><th><span class="sr">${t('Edit')}</span></th></tr></thead>
            <tbody>${rows.map((r) => html`<tr>
              <td>${fmtDate(r.date, { year: true })}</td>
              <td><span class="key-dot" style="background:${colorOf(r.account_id)}"></span>${accName(r.account_id)}</td>
              ${MEASURES.map(([k]) => html`<td class="num">${fmtNum(r[k])}</td>`)}
              <td class="notes">${r.notes}</td>
              <td><button class="icon-btn sm" type="button" data-edit="${r.id}" aria-label="${t('Edit entry of {date}', { date: fmtDate(r.date) })}">${icon.edit}</button></td>
            </tr>`)}</tbody></table></div>` : html`<p class="muted">${t('No entries in this period.')}</p>`}
        </section>`}
      </div>`);
    if (rows.length) {
      lineChart($('#chart-followers', main), rows, ids, from);
      reachBars($('#chart-reach', main), rows, ids);
    }
  };

  // ---------- followers line chart ----------
  function lineChart(el, rows, ids, from) {
    const series = ids.map((id) => ({ id, name: accName(id), color: colorOf(id), pts: rows.filter((r) => r.account_id === id && r.followers != null).map((r) => ({ tm: parseYmd(r.date).getTime(), v: r.followers })).sort((a, b) => a.tm - b.tm) }))
      .filter((s) => s.pts.length);
    if (!series.length) { setHtml(el, html`<p class="muted chart-empty">${t('No follower counts in this period.')}</p>`); return; }
    const W = Math.max(300, el.clientWidth || 600);
    const H = 240;
    const M = { t: 12, r: 16, b: 28, l: 52 };
    const all = series.flatMap((s) => s.pts);
    const t0 = from ? parseYmd(from).getTime() : Math.min(...all.map((p) => p.tm));
    const t1 = Math.max(startOfDay(new Date()).getTime(), ...all.map((p) => p.tm));
    const span = Math.max(t1 - t0, 86_400_000);
    const { lo, hi, ticks } = niceTicks(Math.min(...all.map((p) => p.v)), Math.max(...all.map((p) => p.v)));
    const x = (tm) => M.l + ((tm - t0) / span) * (W - M.l - M.r);
    const y = (v) => M.t + (1 - (v - lo) / (hi - lo)) * (H - M.t - M.b);
    const fmtTick = (v) => (hi >= 10_000 ? compact(v) : fmtNum(v));
    const xTicks = Array.from({ length: 5 }, (_, i) => t0 + (span * i) / 4);
    const dates = [...new Set(all.map((p) => p.tm))].sort((a, b) => a - b);

    setHtml(el, html`
      ${series.length > 1 ? html`<ul class="legend">${series.map((s) => html`<li><span class="key-line" style="background:${s.color}"></span>${s.name}</li>`)}</ul>` : html`<p class="legend-one muted">${series[0].name}</p>`}
      <div class="chart-box">
        <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0" aria-label="${t('Followers over time for {names}. Use the arrow keys to read each date; the table below has every value.', { names: series.map((s) => s.name).join(', ') })}">
          ${ticks.map((v) => html`<line class="grid" x1="${M.l}" x2="${W - M.r}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${M.l - 8}" y="${y(v) + 4}" text-anchor="end">${fmtTick(v)}</text>`)}
          <line class="axis" x1="${M.l}" x2="${W - M.r}" y1="${H - M.b}" y2="${H - M.b}"/>
          ${xTicks.map((tm, i) => html`<text class="tick" x="${x(tm)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}">${fmtDate(new Date(tm))}</text>`)}
          ${series.map((s) => html`<path class="line" d="${s.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.tm).toFixed(1)},${y(p.v).toFixed(1)}`).join('')}" stroke="${s.color}"/>`)}
          ${series.map((s) => (s.pts.length <= 40 ? s.pts : s.pts.slice(-1)).map((p) => html`<circle class="dot" cx="${x(p.tm)}" cy="${y(p.v)}" r="4" fill="${s.color}"/>`))}
          <line class="crosshair" y1="${M.t}" y2="${H - M.b}" visibility="hidden"/>
        </svg>
        <div class="tooltip" hidden></div>
      </div>`);

    const svg = $('svg', el);
    const tip = $('.tooltip', el);
    const cross = $('.crosshair', svg);
    let idx = -1;
    const show = (i) => {
      idx = Math.max(0, Math.min(dates.length - 1, i));
      const tm = dates[idx];
      const px = x(tm);
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
      const vals = series.map((s) => ({ s, p: s.pts.find((p) => p.tm === tm) })).filter((r) => r.p);
      setHtml(tip, html`<div class="tip-date">${fmtDate(new Date(tm), { year: true })}</div>${vals.map(({ s, p }) => html`<div class="tip-row"><span class="key-line" style="background:${s.color}"></span><b>${fmtNum(p.v)}</b><span>${s.name}</span></div>`)}`);
      tip.hidden = false;
      const scale = svg.getBoundingClientRect().width / W;
      const left = px * scale;
      tip.style.left = `${left + 14 + tip.offsetWidth > el.clientWidth ? left - tip.offsetWidth - 14 : left + 14}px`;
      tip.style.top = `${M.t * scale}px`;
    };
    const hide = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      let best = 0;
      dates.forEach((tm, i) => { if (Math.abs(x(tm) - px) < Math.abs(x(dates[best]) - px)) best = i; });
      show(best);
    });
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(idx < 0 ? dates.length - 1 : idx + (e.key === 'ArrowRight' ? 1 : -1)); }
      if (e.key === 'Escape') hide();
    });
  }

  // ---------- reach by account: ranked horizontal bars, one hue ----------
  function reachBars(el, rows, ids) {
    const data = ids.map((id) => ({ id, name: accName(id), v: rows.filter((r) => r.account_id === id).reduce((s, r) => s + (r.reach || 0), 0), has: rows.some((r) => r.account_id === id && r.reach != null) }))
      .filter((d) => d.has).sort((a, b) => b.v - a.v);
    if (!data.length) { setHtml(el, html`<p class="muted chart-empty">${t('No reach numbers in this period.')}</p>`); return; }
    const max = Math.max(...data.map((d) => d.v), 1);
    setHtml(el, html`${data.map((d) => html`
      <div class="bar-row" tabindex="0" aria-label="${d.name}: ${t('Reach')} ${fmtNum(d.v)}">
        <span class="bar-name">${d.name}</span>
        <span class="bar-track"><span class="bar" style="width:${Math.max(0.5, (d.v / max) * 100)}%"></span><span class="bar-value">${compact(d.v)}</span></span>
      </div>`)}<div class="tooltip" hidden></div>`);
    const tip = $('.tooltip', el);
    const showTip = (row, d) => {
      setHtml(tip, html`<div class="tip-row"><b>${fmtNum(d.v)}</b><span>${t('reached')} · ${d.name}</span></div>`);
      tip.hidden = false;
      tip.style.left = `${row.offsetLeft + 120}px`;
      tip.style.top = `${row.offsetTop - tip.offsetHeight - 4}px`;
    };
    [...el.querySelectorAll('.bar-row')].forEach((row, i) => {
      row.addEventListener('pointerenter', () => showTip(row, data[i]));
      row.addEventListener('focus', () => showTip(row, data[i]));
      row.addEventListener('pointerleave', () => { tip.hidden = true; });
      row.addEventListener('blur', () => { tip.hidden = true; });
    });
  }

  main.onclick = async (e) => {
    const p = e.target.closest('[data-period]');
    if (p) { period = p.dataset.period; localStorage.setItem('sm.an.period', period); draw(); return; }
    if (e.target.closest('[data-add]')) {
      const res = await entryDialog(ctx, accounts, null, only !== 'all' ? { account_id: Number(only) } : {});
      if (res) { metrics.push(res); toast(t('Numbers added.')); draw(); }
      return;
    }
    const ed = e.target.closest('[data-edit]');
    if (ed) {
      const m = metrics.find((x) => x.id === Number(ed.dataset.edit));
      const res = await entryDialog(ctx, accounts, m);
      if (res) {
        metrics = res.deleted ? metrics.filter((x) => x.id !== m.id) : metrics.map((x) => (x.id === m.id ? res : x));
        toast(res.deleted ? t('Entry deleted.') : t('Numbers saved.'));
        draw();
      }
    }
  };
  main.onchange = (e) => { if (e.target.matches('[data-only]')) { only = e.target.value; draw(); } };
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(draw, 150); });
  draw();
}
