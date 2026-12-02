// Runs the full QA pass on Exp 6 and saves results/<label>.json
//   node qa.mjs before   → baseline (the app as first generated with AI)
//   node qa.mjs after    → after the fixes
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { APP_DIR } from './lib/app-under-test.mjs';
import { measurePerformance } from './perf/measure.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const label = process.argv[2] || 'latest';
const outDir = path.join(here, 'results');
fs.mkdirSync(outDir, { recursive: true });

// 1) tests (unit + API + security) with the built-in runner, JUnit output
const junit = path.join(outDir, `${label}-junit.xml`);
console.log(`[qa:${label}] running tests…`);
const t = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=spec', '--test-reporter-destination=stdout', '--test-reporter=junit', `--test-reporter-destination=${junit}`, 'tests/unit.test.mjs', 'tests/api.test.mjs', 'tests/security.test.mjs'], { cwd: here, encoding: 'utf8' });
fs.writeFileSync(path.join(outDir, `${label}-tests.txt`), (t.stdout || '') + (t.stderr || ''));
const xml = fs.readFileSync(junit, 'utf8');
// JUnit XML escapes text (sometimes twice) — decode until nothing changes
const decodeOnce = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const unescape = (s) => { let prev; do { prev = s; s = decodeOnce(s); } while (s !== prev); return s; };
const tests = [];
for (const m of xml.matchAll(/<testcase name="([^"]*)"[^>]*?(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
  const failure = m[2] && /<failure/.test(m[2]) ? unescape((/message="([^"]*)"/.exec(m[2]) || [])[1] || 'failed') : null;
  const name = unescape(m[1]);
  const suite = name.startsWith('[A') ? 'security' : /^(User|Complaint|requireRole|signToken)/.test(name) ? 'unit' : 'api';
  tests.push({ suite, name, pass: !failure, message: failure });
}

// 2) dependency audit of the app
console.log(`[qa:${label}] npm audit…`);
const a = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['audit', '--json'], { cwd: APP_DIR, encoding: 'utf8', shell: process.platform === 'win32' });
let audit = {};
try { audit = JSON.parse(a.stdout).metadata.vulnerabilities; } catch { audit = { error: 'npm audit failed' }; }

// 3) performance
console.log(`[qa:${label}] performance (Lighthouse + latency)…`);
const perf = await measurePerformance();

const result = { label, date: new Date().toISOString(), app: 'Exp 6 — HostelFix (Daksh Gautam)', tests, audit, ...perf };
fs.writeFileSync(path.join(outDir, `${label}.json`), JSON.stringify(result, null, 2));
const passed = tests.filter((x) => x.pass).length;
console.log(`[qa:${label}] tests ${passed}/${tests.length} passed · audit ${JSON.stringify(audit)} · lighthouse ${JSON.stringify(perf.lighthouse)}`);
console.log(`[qa:${label}] latency ${JSON.stringify(perf.latency)}`);
console.log(`[qa:${label}] caching ${JSON.stringify(perf.caching)}`);
for (const f of tests.filter((x) => !x.pass)) console.log(`  ✖ ${f.name}\n      ${f.message}`);
