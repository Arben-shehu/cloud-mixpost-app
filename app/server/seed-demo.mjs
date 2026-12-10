// Fills a SEPARATE demo database with sample projects, so the app can be tried out.
// Usage: npm run seed:demo   then   npm run demo   (opens on http://127.0.0.1:3001)
// It refuses to run on a database that already has users, so it can't touch real data.
//
// Demo logins (demo database only, never use these for the real one):
//   admin:  demo.admin@example.test   / demo-square-2026
//   member: demo.member@example.test  / demo-square-2026
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, tx } from './db.mjs';
import { hashPassword } from './auth.mjs';

const DEMO_PASSWORD = 'demo-square-2026';
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const APP_DIR = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dataDir = resolve(APP_DIR, arg('data') || 'data-demo');
const db = openDb(join(dataDir, 'square-marketing.db'));

if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) {
  console.error(`The database in ${dataDir} already has users. Seeding only runs on an empty demo database.`);
  process.exit(1);
}

const day = (n, h = 10, m = 0) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d; };
const ymd = (d) => d.toLocaleDateString('en-CA');
const hash = await hashPassword(DEMO_PASSWORD);

tx(db, () => {
  const user = db.prepare('INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, ?)');
  const admin = Number(user.run('demo.admin@example.test', 'Demo Admin', hash, 'admin').lastInsertRowid);
  const member = Number(user.run('demo.member@example.test', 'Demo Member', hash, 'member').lastInsertRowid);

  const project = db.prepare('INSERT INTO projects (name, description, color, brand, created_by) VALUES (?, ?, ?, ?, ?)');
  const account = db.prepare('INSERT INTO accounts (project_id, platform, name, url, created_by) VALUES (?, ?, ?, ?, ?)');
  const task = db.prepare('INSERT INTO tasks (project_id, title, notes, status, priority, assignee_id, due_date, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const post = db.prepare('INSERT INTO posts (project_id, body, status, scheduled_at, published_url, account_ids, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const template = db.prepare('INSERT INTO templates (project_id, name, body, created_by) VALUES (?, ?, ?, ?)');
  const metric = db.prepare('INSERT INTO metrics (project_id, account_id, date, followers, reach, impressions, engagement, clicks, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');

  // Project 1
  const p1 = Number(project.run('Demo: Company brand', 'Our own channels: hiring, case studies and company news.', '#111114', JSON.stringify({
    business_name: 'Demo Company', mission: 'We build software for growing companies.', audience: 'Founders, CTOs and engineers.',
    tone: 'Confident, plain-spoken, warm. Never salesy.', personality: '', hashtags: '#DemoCompany #Software', avoid: 'Buzzwords, empty superlatives.', notes: 'Posts in English; Albanian for local events.',
  }), admin).lastInsertRowid);
  const li = Number(account.run(p1, 'linkedin', 'Demo Company', 'https://www.linkedin.com/company/example', admin).lastInsertRowid);
  const ig = Number(account.run(p1, 'instagram', '@demo.company', 'https://www.instagram.com/example', admin).lastInsertRowid);
  const fb = Number(account.run(p1, 'facebook', 'Demo Company', 'https://www.facebook.com/example', admin).lastInsertRowid);
  task.run(p1, 'Write the Q1 case study post', 'Interview the project lead first.', 'doing', 'high', member, ymd(day(2)), admin);
  task.run(p1, 'Shoot office photos for Instagram', '', 'todo', 'normal', member, ymd(day(5)), admin);
  task.run(p1, 'Update LinkedIn banner', '', 'todo', 'low', admin, ymd(day(-1)), admin);
  task.run(p1, 'Plan next month\'s content calendar', '', 'todo', 'normal', admin, ymd(day(9)), admin);
  task.run(p1, 'Collect numbers for the monthly report', '', 'done', 'normal', member, ymd(day(-3)), admin);
  post.run(p1, 'We are hiring a senior frontend engineer. Remote-friendly, based in Tirana. Apply via the link in our profile.', 'scheduled', day(1, 9, 30).toISOString(), '', JSON.stringify([li, fb]), admin);
  post.run(p1, 'Behind the scenes: our team at work this week.', 'scheduled', day(3, 17).toISOString(), '', JSON.stringify([ig]), member);
  post.run(p1, 'Case study draft: how we cut a client\'s page load time in half.', 'draft', day(6, 11).toISOString(), '', JSON.stringify([li]), member);
  post.run(p1, 'Thank you to everyone who joined our meetup!', 'published', day(-4, 18).toISOString(), 'https://www.linkedin.com/feed/update/example', JSON.stringify([li, ig, fb]), admin);
  template.run(p1, 'Job opening', 'We are hiring a [role]. [One line about the team]. Apply: [link]', admin);
  template.run(p1, 'Weekly tip', 'Tip of the week: [tip]. What would you add? #DemoCompany', admin);
  let f = [3200, 1850, 940];
  for (let w = 12; w >= 0; w--) {
    const date = ymd(day(-w * 7));
    [li, ig, fb].forEach((acc, i) => {
      f[i] += Math.round(15 + Math.random() * (i === 0 ? 60 : 30));
      const reach = Math.round((i === 0 ? 4200 : i === 1 ? 2600 : 900) * (0.7 + Math.random() * 0.6));
      metric.run(p1, acc, date, f[i], reach, Math.round(reach * 1.6), Math.round(reach * 0.05), Math.round(reach * 0.01), admin);
    });
  }

  // Project 2
  const p2 = Number(project.run('Demo: Spring campaign', 'A client campaign: launch posts and paid boosts.', '#f47230', '{}', admin).lastInsertRowid);
  const tt = Number(account.run(p2, 'tiktok', '@demo.campaign', 'https://www.tiktok.com/@example', admin).lastInsertRowid);
  account.run(p2, 'website', 'Campaign page', 'https://example.com/spring', admin);
  task.run(p2, 'Get the client to approve the launch video', '', 'todo', 'high', admin, ymd(day(1)), admin);
  task.run(p2, 'Brief the designer on story templates', '', 'doing', 'normal', member, ymd(day(4)), admin);
  const addMember = db.prepare('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)');
  for (const pid of [p1, p2]) for (const uid of [admin, member]) addMember.run(pid, uid);
  post.run(p2, 'Spring is here. Something new is coming on Monday.', 'scheduled', day(2, 12).toISOString(), '', JSON.stringify([tt]), admin);
});

console.log(`Demo data is ready in ${dataDir}. Start it with: npm run demo`);
db.close();
