// Starts the whole lab on this laptop with ONE command:  npm start   (in the lab folder)
//   portal + static pages → http://localhost:5701
//   server apps (Exp 5–12, 15) → ports 4105–4115
// Press Ctrl+C once to stop everything.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APPS = [['exp5', 4105, 'Lost & Found Desk'], ['exp6', 4106, 'HostelFix'], ['exp7', 4107, 'EventHub API'], ['exp8', 4108, 'ResultDesk'],
  ['exp9', 4109, 'CodeMentor AI'], ['exp10', 4110, 'Brew & Byte'], ['exp11', 4111, 'PitchCraft'], ['exp12', 4112, 'PosterLab'], ['exp15', 4115, 'wDigAI']];

// 1) install packages once if a folder has none yet
for (const [dir] of APPS) {
  if (!fs.existsSync(path.join(root, dir, 'node_modules'))) {
    console.log(`[setup] npm install in ${dir} (first run only)…`);
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--no-audit', '--no-fund'], { cwd: path.join(root, dir), stdio: 'inherit', shell: process.platform === 'win32' });
  }
}

// 2) build the portal and serve dist/ on :5701
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-static.mjs')], { stdio: 'inherit' });
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const dist = path.join(root, 'dist');
const web = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(dist, path.normalize(p));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}).listen(5701);

// 3) start every server app
const children = APPS.map(([dir, port, name]) => {
  const child = spawn(process.execPath, ['--env-file-if-exists=.env', 'server.js'], { cwd: path.join(root, dir), env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.on('data', (d) => { const t = String(d).trim(); if (t && !/ExperimentalWarning|DeprecationWarning|trace-deprecation|\.env not found/.test(t)) console.log(`[${dir}] ${t.split('\n')[0]}`); });
  child.on('exit', (code) => { if (code) console.log(`[${dir}] ${name} stopped (exit ${code}) — is port ${port} already in use?`); });
  return child;
});

// 4) wait until each one answers /api/health, then print the table
const up = async (port) => { for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://localhost:${port}/api/health`)).ok) return true; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); } return false; };
const results = await Promise.all(APPS.map(([, port]) => up(port)));
console.log('\n  Daksh Gautam · Web Development using AI Lab — running locally\n');
console.log('  Portal (all 15)        http://localhost:5701');
APPS.forEach(([dir, port, name], i) => console.log(`  ${(`Exp ${dir.slice(3)} ${name}`).padEnd(22)} http://localhost:${port}   ${results[i] ? '✓ ready' : '✗ not started'}`));
console.log('\n  Press Ctrl+C to stop everything.\n');

const stop = () => { children.forEach((c) => c.kill()); web.close(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
