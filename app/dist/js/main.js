// Boots every signed-in page: reads the address, loads the user and projects, draws the shell, then the page.
import { $, $$, api, html, icon, initials, setHtml, t, toast } from './lib.js';
import { LANGS, lang, setLang } from './i18n.js';

const PAGES = {
  projects: { title: 'Projects', load: () => import('./pages/projects.js') },
  team: { title: 'Team', load: () => import('./pages/team.js') },
  profile: { title: 'Your profile', load: () => import('./pages/profile.js') },
  overview: { title: 'Overview', load: () => import('./pages/overview.js') },
  tasks: { title: 'Tasks', load: () => import('./pages/tasks.js') },
  posts: { title: 'Posts', load: () => import('./pages/posts.js') },
  calendar: { title: 'Calendar', load: () => import('./pages/calendar.js'), fill: true },
  analytics: { title: 'Analytics', load: () => import('./pages/analytics.js') },
  media: { title: 'Media library', load: () => import('./pages/media.js') },
  templates: { title: 'Templates', load: () => import('./pages/templates.js') },
  accounts: { title: 'Social accounts', load: () => import('./pages/accounts.js') },
  settings: { title: 'Settings & brand', load: () => import('./pages/settings.js') },
};

const PROJECT_NAV = [
  [null, [['overview', icon.home], ['tasks', icon.tasks], ['posts', icon.posts], ['calendar', icon.calendar], ['analytics', icon.analytics]]],
  ['Content', [['media', icon.media], ['templates', icon.templates]]],
  ['Project', [['accounts', icon.accounts], ['settings', icon.settings]]],
];

function route() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const m = path.match(/^\/p\/(\d+)(?:\/([a-z-]+))?$/);
  if (m) return { pid: Number(m[1]), page: m[2] || 'overview' };
  return { pid: null, page: path.slice(1) };
}

const ctx = {
  me: null, users: [], projects: [], project: null, pid: null, page: null,
  url: (page, pid = ctx.pid) => `/p/${pid}${page && page !== 'overview' ? `/${page}` : ''}`,
  userName: (id) => ctx.users.find((u) => u.id === id)?.name || '',
  isAdmin: () => ctx.me?.role === 'admin',
  async refreshProjects() { ctx.projects = await api('/projects'); drawShell(); },
  rerender: () => renderPage(),
};

async function boot() {
  $('[data-open-menu]').setAttribute('aria-label', t('Open menu'));
  $('#drawer').setAttribute('aria-label', t('Main menu'));
  const r = route();
  ctx.pid = r.pid;
  ctx.page = r.page;
  if (!PAGES[ctx.page] || (ctx.pid == null && !['projects', 'team', 'profile'].includes(ctx.page))) {
    return notFound(t('That page does not exist.'));
  }
  try {
    const [me, users, projects, project] = await Promise.all([
      api('/me'), api('/users'), api('/projects'), ctx.pid != null ? api(`/projects/${ctx.pid}`).catch(() => null) : null,
    ]);
    Object.assign(ctx, { me: me.user, users, projects, project });
  } catch (e) {
    return notFound(e.message);
  }
  // The language saved on the profile wins (e.g. after switching on another device).
  if (ctx.me.lang && ctx.me.lang !== lang) { setLang(ctx.me.lang); location.reload(); return; }
  if (ctx.pid != null && !ctx.project) return notFound(t('This project does not exist or was deleted.'));
  if (ctx.page === 'team' && !ctx.isAdmin()) return notFound(t('Only admins can manage the team.'));
  drawShell();
  wireShell();
  await renderPage();
}

async function renderPage() {
  const page = PAGES[ctx.page];
  const main = $('#main');
  document.body.classList.toggle('page-fill', !!page.fill);
  document.title = `${t(page.title)}${ctx.project ? ` · ${ctx.project.name}` : ''} - Square Marketing`;
  $('.topbar-title').textContent = t(page.title);
  try {
    const mod = await page.load();
    await mod.render(main, ctx);
  } catch (e) {
    console.error(e);
    setHtml(main, html`<div class="page-error"><p>${e.message}</p><button class="btn btn-outline" type="button" data-reload>${t('Reload')}</button></div>`);
    $('[data-reload]', main).addEventListener('click', () => location.reload());
  }
}

function notFound(msg) {
  $('.topbar-title').textContent = t('Not found');
  setHtml($('#main'), html`<section class="empty"><div class="empty-tile">${icon.warn}</div><h2>${t('Nothing here')}</h2><p>${msg}</p>
    <div class="empty-actions"><a class="btn btn-primary" href="/projects">${t('Go to projects')}</a></div></section>`);
  document.body.classList.add('no-drawer');
}

// ---------- shell ----------
function drawShell() {
  const { project, page, me } = ctx;
  const nav = (href, label, ic, active) => html`<a class="nav-item${active ? ' is-active' : ''}" href="${href}"${active ? html` aria-current="page"` : ''}>${ic}<span>${label}</span></a>`;
  const projectNav = project ? PROJECT_NAV.map(([label, items]) => html`
    ${label ? html`<div class="nav-label">${t(label)}</div>` : ''}
    <div class="nav-group">${items.map(([slug, ic]) => nav(ctx.url(slug), t(PAGES[slug].title), ic, page === slug))}</div>`) : html`
    <div class="nav-group">${nav('/projects', t('All projects'), icon.grid, page === 'projects')}</div>
    ${ctx.projects.length ? html`<div class="nav-label">${t('Projects')}</div>
    <div class="nav-group">${ctx.projects.map((p) => html`<a class="nav-item" href="${ctx.url('overview', p.id)}"><span class="dot" style="background:${p.color}"></span><span>${p.name}</span></a>`)}</div>` : ''}`;

  setHtml($('#drawer'), html`
    <div class="drawer-head">
      <a class="brand" href="/projects" aria-label="${t('Square Marketing, all projects')}"><img src="/brand/square-tile-192.png" alt="" width="30" height="30"><span>Square <b>Marketing</b></span></a>
    </div>
    <div class="drawer-body">
      ${project ? html`
      <div class="switcher">
        <button class="switcher-btn" type="button" aria-haspopup="menu" aria-expanded="false" data-switcher aria-label="${t('Switch project')}: ${project.name}">
          <span class="dot" style="background:${project.color}"></span><span class="switcher-name">${project.name}</span>${icon.chevDown}
        </button>
        <div class="menu switcher-menu" role="menu" hidden>
          ${ctx.projects.filter((p) => p.id !== project.id).map((p) => html`<a role="menuitem" href="${ctx.url(page, p.id)}"><span class="dot" style="background:${p.color}"></span>${p.name}</a>`)}
          <a role="menuitem" href="/projects">${icon.grid}${t('All projects')}</a>
        </div>
      </div>
      ${project.archived ? html`<p class="archived-note">${icon.archive}${t('This project is archived.')}</p>` : ''}
      <button class="btn btn-primary btn-block" type="button" data-new-post>${icon.plus}${t('New post')}</button>` : ''}
      ${projectNav}
    </div>
    <div class="drawer-foot">
      ${project ? nav('/projects', t('All projects'), icon.grid, false) : ''}
      ${me.role === 'admin' ? nav('/team', t('Team'), icon.team, page === 'team') : ''}
    </div>`);

  setHtml($('.user'), html`
    <button class="user-btn" type="button" aria-haspopup="menu" aria-expanded="false" data-user-menu title="${me.name}" aria-label="${t('Account menu')}"><span class="avatar">${initials(me.name)}</span></button>
    <div class="menu user-menu" role="menu" hidden>
      <div class="menu-head"><b>${me.name}</b><span>${me.email}</span></div>
      <a role="menuitem" href="/profile">${icon.user}${t('Your profile')}</a>
      ${me.role === 'admin' ? html`<a role="menuitem" href="/team">${icon.team}${t('Team')}</a>` : ''}
      <div class="menu-lang" role="group" aria-label="${t('Language')}">
        ${icon.globe}<span>${t('Language')}</span>
        <span class="lang-switch">${Object.entries(LANGS).map(([code, name]) => html`<button type="button" data-lang="${code}" aria-pressed="${code === lang}"${code === lang ? html` class="is-active"` : ''}>${name}</button>`)}</span>
      </div>
      <button role="menuitem" type="button" data-logout>${icon.logout}${t('Log out')}</button>
    </div>`);
}

function wireShell() {
  const drawer = $('#drawer');
  const scrim = $('.scrim');
  const opener = $('[data-open-menu]');
  const setDrawer = (open) => {
    drawer.classList.toggle('is-open', open);
    scrim.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
  };
  opener.addEventListener('click', () => setDrawer(true));
  scrim.addEventListener('click', () => setDrawer(false));

  const closeMenus = (except) => $$('.menu').forEach((m) => {
    if (m === except) return;
    m.hidden = true;
    m.previousElementSibling?.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('click', async (e) => {
    const toggler = e.target.closest('[data-user-menu],[data-switcher]');
    if (toggler) {
      const menu = toggler.nextElementSibling;
      closeMenus(menu);
      menu.hidden = !menu.hidden;
      toggler.setAttribute('aria-expanded', String(!menu.hidden));
      return;
    }
    const langBtn = e.target.closest('[data-lang]');
    if (langBtn) {
      const code = langBtn.dataset.lang;
      if (code === lang) return;
      try {
        await api('/me', { method: 'PATCH', body: { lang: code } });
        setLang(code);
        location.reload();
      } catch (err) { toast(err.message, 'error'); }
      return;
    }
    if (!e.target.closest('.menu')) closeMenus();
    if (e.target.closest('[data-logout]')) {
      await api('/logout', { method: 'POST' }).catch(() => {});
      location.href = '/login';
    }
    if (e.target.closest('[data-new-post]')) {
      setDrawer(false);
      const { openPostDialog } = await import('./pages/posts.js');
      if (await openPostDialog(ctx)) {
        toast(t('Post saved.'));
        if (['posts', 'calendar', 'overview', 'media'].includes(ctx.page)) renderPage();
      }
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { setDrawer(false); closeMenus(); }
  });
}

boot();
