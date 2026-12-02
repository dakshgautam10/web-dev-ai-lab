// Builds the static site for Vercel → dist/   (node scripts/build-static.mjs)
//   /            portal — all 15 experiments with live status
//   /exp2–exp4/  static experiments
//   /exp14/      QA dashboard (page + results JSON)
// Server experiments (5–12, 15) run on Render and are linked from the portal.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const skip = (src) => !/node_modules|PROMPT\.md$|README\.md$|[\/]\.data/.test(src);

execFileSync(process.execPath, [path.join(root, 'scripts', 'sync-shared.mjs')], { stdio: 'ignore' }); // fresh brand files
fs.mkdirSync(dist, { recursive: true });
for (const f of fs.readdirSync(dist)) if (f !== '.vercel') fs.rmSync(path.join(dist, f), { recursive: true, force: true }); // keep the Vercel link

fs.cpSync(path.join(root, 'portal'), dist, { recursive: true, filter: skip });
for (const f of ['brand.css', 'theme.css', 'brand.js']) fs.copyFileSync(path.join(root, 'shared', f), path.join(dist, f));
for (const dir of ['exp2', 'exp3', 'exp4']) fs.cpSync(path.join(root, dir), path.join(dist, dir), { recursive: true, filter: skip });
const qa = path.join(dist, 'exp14'); fs.mkdirSync(path.join(qa, 'results'), { recursive: true });
for (const f of ['index.html', 'dashboard.css', 'skin.css', 'dashboard.js', 'brand.css', 'theme.css', 'brand.js']) fs.copyFileSync(path.join(root, 'exp14', f), path.join(qa, f));
for (const f of ['before.json', 'after.json', 'findings.json']) fs.copyFileSync(path.join(root, 'exp14', 'results', f), path.join(qa, 'results', f));

console.log(`[build] Daksh's lab portal → dist/ (${fs.readdirSync(dist, { recursive: true }).length} files)`);
