// The signed-in workspace pages: one shared shell (top bar + slide-out menu) and each page's content.
import { icons as i } from './icons.mjs';

export const WORKSPACE = '0f18d643-6a55-40af-8f07-4efeab8b4470';
const base = `/p/${WORKSPACE}`;

// slug → [path under the workspace, menu label, top bar title, info icon]
export const NAV = {
  home: ['', 'Home', 'Home'],
  analytics: ['analytics', 'Analytics', 'Analytics'],
  posts: ['posts', 'Posts', 'Posts'],
  calendar: ['calendar', 'Calendar', 'Calendar', false, 'Schedule'],
  queue: ['queue', 'Queue', 'Queue', true],
  media: ['media', 'Media Library', 'Media Library'],
  templates: ['templates', 'Templates', 'Templates'],
  accounts: ['accounts', 'Accounts', 'Social Accounts'],
  'brand-voice': ['brand-voice', 'Brand Voice', 'Brand Voice', true],
  webhooks: ['webhooks', 'Webhooks', 'Webhooks', true],
};
export const href = (slug) => `${base}/${NAV[slug][0]}`.replace(/\/$/, '/');

const navItem = (slug, current) =>
  `<a class="nav-item${slug === current ? ' is-active' : ''}" href="${href(slug)}"${slug === current ? ' aria-current="page"' : ''}>${i[slug === 'brand-voice' ? 'sparkles' : slug]}<span>${NAV[slug][1]}</span></a>`;

export function shell(slug, content, { logo, bodyClass = '' } = {}) {
  const [, , title, info, docTitle] = NAV[slug];
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${docTitle || title} - Planner</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script>if(!localStorage.getItem('planner.session')){sessionStorage.setItem('planner.next',location.pathname);location.replace('/p/login');}</script>
<link rel="stylesheet" href="/app.css">
</head>
<body class="app ${bodyClass}" data-page="${slug}">
<header class="topbar">
  <button class="icon-btn" type="button" data-open-menu aria-label="Open menu" aria-expanded="false" aria-controls="drawer">${i.menu}</button>
  <h1 class="topbar-title">${title}${info ? `<button class="info" type="button" data-tip="${info === true ? `About ${title}` : info}" aria-label="About ${title}">${i.info}</button>` : ''}</h1>
  <div class="topbar-right">
    <a class="trial" href="#" data-toast="Your trial ends in 7 days.">${i.clock}<span>Trial · 7 days left</span></a>
    <a class="help" href="#" data-toast="Help centre coming soon.">${i.help}<span>Help</span></a>
    <div class="user">
      <button class="user-btn" type="button" aria-haspopup="menu" aria-expanded="false" data-user-menu>${i.updown}<span class="avatar">AS</span></button>
      <div class="user-menu" role="menu" hidden>
        <a role="menuitem" href="${href('brand-voice')}">Workspace settings</a>
        <button role="menuitem" type="button" data-logout>${i.logout}Log out</button>
      </div>
    </div>
  </div>
</header>
<div class="scrim" data-close-menu hidden></div>
<nav class="drawer" id="drawer" aria-label="Main" aria-hidden="true">
  <div class="drawer-head">
    <a class="ws-logo" href="${href('home')}" aria-label="Home">${logo}</a>
    <span class="ws-sep">/</span>
    <button class="ws-name" type="button" data-toast="You only have one workspace.">My workspace${i.chevDown}</button>
  </div>
  <div class="drawer-body">
    <button class="btn btn-primary btn-block" type="button" data-compose>${i.plus}New post</button>
    <div class="nav-group">${navItem('home', slug)}${navItem('analytics', slug)}</div>
    <div class="nav-label">Content</div>
    <div class="nav-group">${['posts', 'calendar', 'queue', 'media', 'templates'].map((s) => navItem(s, slug)).join('')}</div>
    <div class="nav-label">Configuration</div>
    <div class="nav-group">${['accounts', 'brand-voice', 'webhooks'].map((s) => navItem(s, slug)).join('')}</div>
  </div>
</nav>
<main class="main" id="main">
${content}
</main>
<dialog class="composer" id="composer">
  <form method="dialog">
    <div class="composer-head"><h2>New post</h2><button class="icon-btn" value="cancel" aria-label="Close">${i.close}</button></div>
    <textarea name="body" rows="6" placeholder="What would you like to share?"></textarea>
    <label class="composer-when">Schedule for <input type="datetime-local" name="when"></label>
    <div class="composer-foot"><button class="btn btn-outline" value="cancel">Cancel</button><button class="btn btn-primary" value="save" data-save-post>Save draft</button></div>
  </form>
</dialog>
<div class="toast" role="status" aria-live="polite" hidden></div>
<script src="/app.js"></script>
</body>
</html>
`;
}

// ---------- empty-state pages ----------
const empty = ({ icon, title, text, actions, skeleton = '', top = '' }) => `
<section class="empty">
  ${top}
  <div class="empty-tile">${icon}</div>
  <h2>${title}</h2>
  <p>${text}</p>
  <div class="empty-actions">${actions}</div>
</section>
${skeleton}`;

const connect = (label = 'Connect account') =>
  `<a class="btn btn-primary" href="${href('accounts')}" data-connect>${i.plus}${label}</a>`;

const bar = (w, cls = '') => `<span class="sk ${cls}" style="width:${w}"></span>`;

const postsSkeleton = `<div class="skeleton sk-table" aria-hidden="true">${[
  ['568px', 3], ['426px', 2], ['631px', 1], ['363px', 2], ['505px', 3],
].map(([w, n]) => `<div class="sk-row"><span class="sk-check"></span><div class="sk-lines">${bar(w, 'sk-title')}${bar('263px', 'sk-sub')}</div>${bar('149px', 'sk-date')}<div class="sk-avatars">${'<span></span>'.repeat(n)}</div><span class="sk-pill"></span></div>`).join('')}</div>`;

const templatesSkeleton = `<div class="skeleton sk-grid3" aria-hidden="true">${[
  [3, true, 171], [2, true, 155], [4, true, 187], [3, false, 120], [2, false, 120], [3, false, 120],
].map(([lines, chip, h]) => `<div class="sk-card" style="height:${h}px">${bar('121px', 'sk-head')}${['241px', '221px', '155px', '96px'].slice(0, lines).map((w) => bar(w, 'sk-line')).join('')}${chip ? '<span class="sk-chip"></span>' : ''}</div>`).join('')}</div>`;

const accountsSkeleton = `<div class="skeleton sk-grid4" aria-hidden="true">${'<div class="sk-acc"><span class="sk-sq"><i></i></span><span class="sk-a1"></span><span class="sk-a2"></span></div>'.repeat(8)}</div>`;

const chartHeights = [52, 75, 63, 98, 87, 112, 91, 127, 106, 137, 121, 150];
const analyticsSkeleton = `<div class="skeleton" aria-hidden="true">
  <div class="sk-grid3 sk-stats">${'<div class="sk-card sk-stat"><span class="sk sk-head"></span><span class="sk sk-big"></span></div>'.repeat(3)}</div>
  <div class="sk-card sk-chart"><span class="sk sk-head" style="width:212px"></span><div class="sk-bars">${chartHeights.map((h) => `<span style="height:${h}px"></span>`).join('')}</div></div>
</div>`;

const homeContent = `
<section class="setup card" data-accordion>
  <div class="setup-head"><h2>Finish setup</h2><span class="muted">0 of 2 done</span></div>
  <div class="setup-item is-open">
    <button class="setup-toggle" type="button" aria-expanded="true">${i.check}<span class="setup-title">Connect your first account</span>${i.chevDown}</button>
    <div class="setup-body">
      <p>Pick a platform to publish to. Everything else on this page starts working once one account is in.</p>
      <a class="btn btn-primary btn-sm" href="${href('accounts')}">Connect an account</a>
    </div>
  </div>
  <div class="setup-item">
    <button class="setup-toggle" type="button" aria-expanded="false">${i.check}<span class="setup-title">Write your first post</span>${i.chevRight}</button>
    <div class="setup-body">
      <p>Draft something now; it waits here until an account is connected.</p>
      <button class="btn btn-primary btn-sm" type="button" data-compose>Write a post</button>
    </div>
  </div>
</section>`;

const calendarContent = `
<div class="toolbar cal-toolbar">
  <div class="cal-left">
    <button class="btn btn-outline btn-xs" type="button" data-cal="today">Today</button>
    <button class="icon-btn sm" type="button" data-cal="prev" aria-label="Previous">${i.chevLeft}</button>
    <button class="icon-btn sm" type="button" data-cal="next" aria-label="Next">${i.chevRight}</button>
    <button class="cal-range" type="button" data-cal="pick"><span id="cal-range"></span>${i.chevDown}</button>
    <input class="cal-date" type="date" id="cal-date" tabindex="-1" aria-label="Pick a date">
  </div>
  <div class="cal-right">
    <div class="select-wrap">
      <button class="btn btn-outline btn-xs cal-view" type="button" aria-haspopup="listbox" data-view-btn><span id="cal-view">Week</span>${i.chevDown}</button>
      <div class="dropdown" role="listbox" hidden>
        <button role="option" type="button" data-view="day">Day</button>
        <button role="option" type="button" data-view="week" aria-selected="true">Week</button>
        <button role="option" type="button" data-view="month">Month</button>
      </div>
    </div>
    <label class="search">${i.search}<input type="search" placeholder="Search by keyword" aria-label="Search by keyword" data-search></label>
    <button class="btn btn-primary btn-xs" type="button" data-toast="No accounts or tags to filter by yet.">${i.filter}Filters</button>
  </div>
</div>
<div class="cal" id="cal"></div>`;

const queueContent = `
<div class="split">
  <aside class="side-panel">
    <div class="side-label">Accounts<button class="icon-btn xs" type="button" aria-label="Search accounts" data-toast="No accounts to search yet.">${i.search}</button></div>
    <button class="side-item is-active" type="button">Shared</button>
    <p class="side-empty">List is empty</p>
  </aside>
  <section class="split-main">
    <div class="tabs" role="tablist">
      <button role="tab" class="tab is-active" aria-selected="true" data-tab="queue">Queue</button>
      <button role="tab" class="tab" aria-selected="false" data-tab="schedule">Posting Schedule</button>
    </div>
    <div class="subhead"><h2>Shared</h2><span class="tz">${i.clock}UTC</span></div>
    <div class="tab-panel" data-panel="queue"><div id="queue-days"></div></div>
    <div class="tab-panel" data-panel="schedule" hidden><div id="queue-schedule"></div></div>
  </section>
</div>`;

const mediaContent = `
<div class="tabs tabs-top" role="tablist">
  <button role="tab" class="tab is-active" aria-selected="true" data-tab="upload">Upload</button>
  <button role="tab" class="tab" aria-selected="false" data-tab="stock">Stock Photos</button>
  <button role="tab" class="tab" aria-selected="false" data-tab="gifs">GIFs</button>
</div>
<div class="split">
  <aside class="side-panel">
    <button class="side-item with-icon is-active" type="button">${i.home}Home</button>
    <button class="side-item with-icon" type="button">${i.star}Favourites</button>
    <button class="side-item with-icon" type="button">${i.recent}Recents</button>
    <div class="side-label folders">Folders<span><button class="icon-btn xs" type="button" aria-label="Search folders" data-toast="No folders yet.">${i.search}</button><button class="icon-btn xs" type="button" aria-label="New folder" data-new-folder>${i.folderPlus}</button></span></div>
    <div id="folders"></div>
  </aside>
  <section class="split-main">
    <div class="subhead media-bar">
      <span class="crumb">Home</span>
      <div class="media-tools">
        <label class="search">${i.search}<input type="search" placeholder="Search by name" aria-label="Search by name" data-media-search></label>
        <button class="btn btn-primary btn-xs" type="button" data-toast="Nothing to filter yet.">${i.filter}Filters</button>
        <label class="sort">${i.sort}<select aria-label="Sort" data-media-sort><option value="new">Newest first</option><option value="old">Oldest first</option><option value="name">Name</option></select>${i.chevDown}</label>
      </div>
    </div>
    <div class="media-body">
      <div class="dropzone" data-dropzone>
        ${i.upload}<span class="dz-text">Drag &amp; drop files or folders here, or <button type="button" class="link-btn" data-browse>Browse</button></span><span class="dz-hint">Image and video only</span>
        <div class="dz-actions">
          <button type="button" class="dz-act" data-browse-folder>${i.folder}Upload folder</button>
          <button type="button" class="dz-act" data-toast="AI images need a connected plan.">${i.sparklesFill}AI</button>
          <button type="button" class="dz-act" data-from-url>${i.link}From URL</button>
        </div>
        <input type="file" accept="image/*,video/*" multiple hidden data-file>
        <input type="file" webkitdirectory multiple hidden data-folder>
      </div>
      <div class="media-grid" id="media-grid"></div>
      <p class="no-files" id="no-files"><span class="warn-tile">${i.warn}</span>No files found.</p>
    </div>
  </section>
</div>`;

const field = (id, label, hint, type, ph = '') => `
  <div class="bv-field">
    <label for="${id}">${label}</label>${hint ? `<p class="hint">${hint}</p>` : ''}
    ${type === 'area' ? `<textarea id="${id}" name="${id}" rows="3"></textarea>` : `<input id="${id}" name="${id}" type="text" placeholder="${ph}">`}
  </div>`;

const brandContent = `
<form class="bv" id="bv" autocomplete="off">
  <section class="card bv-card">
    <h2>Identity</h2>
    ${field('business_name', 'Business Name', '', 'text', 'e.g. Acme Corp')}
    ${field('mission', 'Mission', 'What does your business do and why?', 'area')}
    ${field('industry', 'Industry', '', 'text', 'e.g. SaaS, Fashion, Healthcare')}
    ${field('personality', 'Personality', 'Describe your brand as if it were a person', 'area')}
  </section>
  <div class="bv-foot">
    <button class="btn btn-primary btn-save" type="submit" disabled>Save</button>
    <button class="btn-text" type="reset">Reset</button>
    <div class="bv-progress"><span class="bv-meter"><i id="bv-meter"></i></span><span id="bv-status">Start by adding your business name and mission</span></div>
    <button class="btn btn-gold" type="button" data-autocomplete>${i.sparklesFill}Autocomplete with AI</button>
  </div>
</form>`;

export const PAGES = {
  home: homeContent,
  analytics: empty({ icon: i.analytics, title: 'No accounts to analyse yet', text: 'Connect a social account to follow its reach, engagement and audience growth here, with a summary across all your platforms.', actions: connect(), skeleton: analyticsSkeleton }),
  posts: empty({ icon: i.posts, title: 'No posts yet', text: 'Connect an account so your posts have somewhere to go. You can start a draft in the meantime.', actions: `${connect()}<button class="btn btn-outline" type="button" data-compose>Compose a post</button>`, skeleton: postsSkeleton }),
  calendar: calendarContent,
  queue: queueContent,
  media: mediaContent,
  templates: empty({ icon: i.templates, title: 'No templates yet', text: 'Save the posts you write again and again as templates, then start a new post from one in a click.', actions: `<button class="btn btn-primary" type="button" data-compose="template">${i.plus}Create Template</button>`, skeleton: templatesSkeleton }),
  accounts: empty({ icon: i.accounts, title: 'No accounts connected yet', text: "Connect the social accounts you publish to. Each one is ready for posts, the calendar and analytics as soon as it's connected.", actions: `<button class="btn btn-primary" type="button" data-toast="Connecting accounts needs the live service; this copy can't reach it.">${i.plus}Connect account</button>`, skeleton: accountsSkeleton }),
  'brand-voice': brandContent,
  webhooks: empty({ icon: i.webhooks, title: 'No webhooks yet', text: 'Get a request at your own URL when posts are created, scheduled, published or fail, and when accounts change.', actions: `<button class="btn btn-primary" type="button" data-webhook>${i.plus}Create webhook</button>` }),
};

export const BODY_CLASS = { calendar: 'page-fill', queue: 'page-fill', media: 'page-fill', 'brand-voice': 'page-bv', home: 'page-pad' };
