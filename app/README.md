# Square Marketing

Internal tool for Square: plan and track marketing per company project.
Each project has its own tasks, posts, calendar, social accounts, analytics, media library, templates and brand voice.

The interface is in **Albanian (default) and English**. Each person picks theirs on the login page, in the account menu or under Your profile, and it is saved to their profile.
To add or change text: write it in English inside `t('…')` in the code, and put the Albanian under the same English key in `src/js/i18n-sq.js` (missing keys show in English).

Needs **Node.js 22.13 or newer**. No database server and no extra packages: data lives in one SQLite file plus an `uploads/` folder.

## Run it

```bash
npm start
```

Open http://127.0.0.1:3000. The first visit asks you to create the **admin** account.
After that, the admin adds everyone else under **Team** (there is no public sign-up).

## Try it with sample data

```bash
npm run seed:demo   # once: fills a separate demo database (data-demo/)
npm run demo        # http://127.0.0.1:3001
```

The demo logins are at the top of `server/seed-demo.mjs`. The demo database is separate from the real one in `data/`.

## Options

| Option | Default | What it does |
|---|---|---|
| `--port=` / `PORT` | `3000` | Port to listen on |
| `--host=` / `HOST` | `127.0.0.1` | Use `0.0.0.0` to accept connections from other machines |
| `--data=` / `DATA_DIR` | `data` | Folder for the database and uploads. **Back this folder up.** |
| `MAX_UPLOAD_MB` | `100` | Largest file the media library accepts |
| `TRUST_PROXY=1` | off | Set when running behind a reverse proxy (nginx, Caddy), so client IPs and HTTPS are read from its headers |
| `COOKIE_SECURE=1` | off | Only send the login cookie over HTTPS. Turn on once the site is served over HTTPS |

To put it online for the team: run it on a server with `--host=127.0.0.1`, put nginx or Caddy in front with HTTPS,
and set `TRUST_PROXY=1 COOKIE_SECURE=1`.

## What is manual, and why

Posting to social networks and reading their statistics directly needs a developer app, API keys and an approval review
from each network (Meta, LinkedIn, TikTok…). Until those exist:

- **Social accounts** are links: clicking one opens the profile in a new tab.
- **Posts** are written and scheduled here, posted by hand, then marked **Published** with a link to the live post.
  A post still marked Scheduled after its time shows **Time passed**.
- **Analytics** come from numbers the team copies from each platform's insights page (followers, reach, impressions,
  engagement, link clicks), per account and date.

## Layout

- `server/`: the HTTP server and JSON API (`server.mjs`), database schema (`db.mjs`), login and sessions (`auth.mjs`)
- `src/`: the pages (`app.html`, `login.html`), styles (`app.css`), scripts (`js/`) and Square brand files (`brand/`)
- `build.mjs`: copies `src/` and the Outfit font into `dist/`, which the server serves
