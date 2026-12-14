// Builds dist/: the pages, styles, scripts and brand files from src/, plus self-hosted Outfit fonts.
import { cpSync, copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const out = 'dist';
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'fonts'), { recursive: true });

for (const w of [400, 500, 600, 700]) {
  copyFileSync(join('node_modules', `@fontsource/outfit/files/outfit-latin-${w}-normal.woff2`), join(out, 'fonts', `outfit-${w}.woff2`));
}
for (const f of ['app.html', 'login.html', 'app.css']) copyFileSync(join('src', f), join(out, f));
cpSync(join('src', 'js'), join(out, 'js'), { recursive: true });
cpSync(join('src', 'brand'), join(out, 'brand'), { recursive: true });
copyFileSync(join('src', 'brand', 'favicon.ico'), join(out, 'favicon.ico'));

console.log(`Built into ${out}/`);
