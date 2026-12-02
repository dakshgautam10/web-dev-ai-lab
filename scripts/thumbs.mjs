// Takes a screenshot of every experiment for the portal cards → portal/thumbs/expN.webp
// Starts each server app itself (local MongoDB, demo AI), takes the shot, stops it.
// Usage: node scripts/thumbs.mjs [numbers…]   (static pages are read from a server on :5701 serving dist/)
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'portal', 'thumbs'); fs.mkdirSync(OUT, { recursive: true });
const { default: puppeteer } = await import(pathToFileURL(path.join(root, 'exp14', 'node_modules', 'puppeteer-core', 'lib', 'esm', 'puppeteer', 'puppeteer-core.js')).href);
const STATIC = 'http://localhost:5701';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const login = (email, pass, btn) => async (page) => {
  await page.evaluate((e, p) => { document.querySelector('input[type=email]').value = e; document.querySelector('input[type=password]').value = p; }, email, pass);
  await page.click(btn); await wait(2500);
};
const JOBS = [
  { n: 1, url: 'https://portfolio1-green-kappa.vercel.app/' },
  { n: 2, url: `${STATIC}/exp2/` }, { n: 3, url: `${STATIC}/exp3/` }, { n: 4, url: `${STATIC}/exp4/` },
  { n: 5, app: 'exp5', port: 4105 },
  { n: 6, app: 'exp6', port: 4106, prep: login('daksh@hostelfix.test', 'Daksh@2026', '[data-form="login"] .btn-primary') },
  { n: 7, app: 'exp7', port: 4107 }, { n: 8, app: 'exp8', port: 4108 }, { n: 9, app: 'exp9', port: 4109 },
  { n: 10, app: 'exp10', port: 4110, prep: async (p) => { await p.click('[data-open-chat]'); await wait(400); await p.type('[data-input]', 'Show me the menu under 100'); await p.keyboard.press('Enter'); await wait(1500); } },
  { n: 11, app: 'exp11', port: 4111, prep: async (p) => { await p.click('[data-go]'); await wait(1500); } },
  { n: 12, app: 'exp12', port: 4112, prep: async (p) => { await p.evaluate(() => document.querySelector('[data-gallery] button')?.click()); await wait(1500); } },
  { n: 14, url: `${STATIC}/exp14/` },
  { n: 15, app: 'exp15', port: 4115, prep: login('daksh@wdigai.test', 'Daksh@2026', '[data-form="login"] .btn-primary') },
];
const only = process.argv.slice(2).map(Number);

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-first-run', '--hide-scrollbars'] });
for (const job of JOBS) {
  if (only.length && !only.includes(job.n)) continue;
  let child;
  try {
    let url = job.url;
    const running = job.app ? await fetch(`http://localhost:${job.port}/api/health`).then((r) => r.ok, () => false) : false;
    if (running) url = `http://localhost:${job.port}/`;
    else if (job.app) {
      const env = { ...process.env, PORT: String(job.port) }; delete env.GEMINI_API_KEY; delete env.OPENAI_API_KEY; delete env.MONGODB_URI;
      child = spawn(process.execPath, ['server.js'], { cwd: path.join(root, job.app), env, stdio: 'ignore' });
      url = `http://localhost:${job.port}/`;
      for (let i = 0; i < 80; i++) { try { if ((await fetch(`${url}api/health`)).ok) break; } catch { /* starting */ } await wait(250); }
    }
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 0.5 });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 90000 });
    await wait(1200);
    if (job.prep) await job.prep(page);
    await page.evaluate(() => window.scrollTo(0, 0)); await wait(300);
    await page.screenshot({ path: path.join(OUT, `exp${job.n}.webp`), type: 'webp', quality: 80 });
    console.log(`exp${job.n} ok`);
    await page.close();
  } catch (e) { console.log(`exp${job.n} FAIL ${e.message}`); }
  finally { child?.kill(); await wait(500); }
}
await browser.close();
