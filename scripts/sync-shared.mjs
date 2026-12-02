// Copies the shared DAKSH.DEV brand files (shared/*) into every experiment's web folder.
// Run after editing anything in shared/:  node scripts/sync-shared.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES = ['brand.css', 'theme.css', 'brand.js', 'md.js'];
let copies = 0;
for (const dir of fs.readdirSync(root)) {
  if (!/^exp\d+$/.test(dir) && dir !== 'portal') continue;
  const pub = fs.existsSync(path.join(root, dir, 'public')) ? path.join(root, dir, 'public') : path.join(root, dir);
  if (!fs.existsSync(path.join(pub, 'index.html'))) continue;
  for (const f of FILES) { fs.copyFileSync(path.join(root, 'shared', f), path.join(pub, f)); copies++; }
  console.log(`  ${path.relative(root, pub)}/`);
}
console.log(`[sync] ${copies} files copied`);
