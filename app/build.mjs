// Builds the static site into dist/: each page at its own path, fonts self-hosted.
import { rmSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { shell, PAGES, NAV, BODY_CLASS, WORKSPACE } from './src/pages.mjs';

const out = 'dist';
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'fonts'), { recursive: true });

const fonts = [
  ['@fontsource/inter/files/inter-latin-400-normal.woff2', 'inter-400.woff2'],
  ['@fontsource/inter/files/inter-latin-500-normal.woff2', 'inter-500.woff2'],
  ['@fontsource/inter/files/inter-latin-600-normal.woff2', 'inter-600.woff2'],
  ['@fontsource/onest/files/onest-latin-400-normal.woff2', 'onest-400.woff2'],
  ['@fontsource/onest/files/onest-latin-500-normal.woff2', 'onest-500.woff2'],
  ['@fontsource/onest/files/onest-latin-600-normal.woff2', 'onest-600.woff2'],
  ['@fontsource/onest/files/onest-latin-700-normal.woff2', 'onest-700.woff2'],
];
for (const [from, to] of fonts) copyFileSync(join('node_modules', from), join(out, 'fonts', to));

const logo = readFileSync('src/logo-mark.svg', 'utf8').trim();
writeFileSync(join(out, 'favicon.svg'), logo.replace('class="mark" ', 'xmlns="http://www.w3.org/2000/svg" '));
copyFileSync('src/favicon.ico', join(out, 'favicon.ico'));
copyFileSync('src/app.css', join(out, 'app.css'));
copyFileSync('src/app.js', join(out, 'app.js'));

const page = (file) => readFileSync(join('src', file), 'utf8').replaceAll('<!--LOGO_MARK-->', logo);
const signin = page('signin.html');
const account = page('account.html');
const routes = {
  'index.html': signin,
  'p/index.html': signin,
  'p/login/index.html': signin,
  'p/auth/sso/redirect/index.html': account,
  '404.html': signin,
};
for (const slug of Object.keys(PAGES)) {
  const path = NAV[slug][0];
  routes[join('p', WORKSPACE, path, 'index.html')] = shell(slug, PAGES[slug], { logo, bodyClass: BODY_CLASS[slug] || '' });
}
for (const [path, html] of Object.entries(routes)) {
  const target = join(out, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
}
console.log(`Built ${Object.keys(routes).length} pages into ${out}/`);
