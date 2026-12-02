// PERFORMANCE — Lighthouse scores for the page + API latency (p50 / p95) + caching headers
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import { startApp, call, DEMO } from '../lib/app-under-test.mjs';

const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] * 10) / 10; };

export async function measurePerformance() {
  const app = await startApp();
  try {
    const admin = (await call(app.base, 'POST', '/api/auth/login', { body: DEMO.warden })).json.token;
    const student = (await call(app.base, 'POST', '/api/auth/login', { body: DEMO.student })).json.token;
    // realistic data: 300 complaints
    for (let i = 0; i < 300; i++) {
      await call(app.base, 'POST', '/api/complaints', { token: student, body: { title: `Complaint number ${i}`, description: `Test complaint ${i} with a little bit of text for the list.`, category: ['Electrical', 'Plumbing', 'Wi-Fi', 'Cleaning'][i % 4], priority: ['low', 'medium', 'high'][i % 3] } });
    }
    const latency = {};
    for (const [name, url] of [['GET /api/complaints', '/api/complaints'], ['GET /api/auth/me', '/api/auth/me']]) {
      for (let w = 0; w < 10; w++) await call(app.base, 'GET', url, { token: admin }); // warm up
      const times = [];
      let bytes = 0;
      for (let i = 0; i < 150; i++) { const r = await call(app.base, 'GET', url, { token: admin }); times.push(r.ms); bytes = r.text.length; }
      latency[name] = { p50: pct(times, 50), p95: pct(times, 95), bytes };
    }

    const cssHead = (await call(app.base, 'GET', '/app.css')).headers;
    const indexHead = (await call(app.base, 'GET', '/')).headers;
    const caching = {
      'app.css Cache-Control': cssHead.get('cache-control') || '(none)',
      'app.css Content-Encoding': cssHead.get('content-encoding') || '(none)',
      'index.html Content-Encoding': indexHead.get('content-encoding') || '(none)',
    };

    const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
    let scores = {}; let metrics = {};
    try {
      const r = await lighthouse(app.base + '/', { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'], formFactor: 'desktop', screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttlingMethod: 'simulate' });
      scores = Object.fromEntries(Object.entries(r.lhr.categories).map(([k, c]) => [k, Math.round(c.score * 100)]));
      const a = r.lhr.audits;
      metrics = {
        'First Contentful Paint': a['first-contentful-paint']?.displayValue,
        'Largest Contentful Paint': a['largest-contentful-paint']?.displayValue,
        'Total Blocking Time': a['total-blocking-time']?.displayValue,
        'Cumulative Layout Shift': a['cumulative-layout-shift']?.displayValue,
      };
      const failing = Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode === 'binary' || (x.score !== null && x.score < 0.5 && ['numeric', 'metricSavings'].includes(x.scoreDisplayMode)));
      metrics.issues = failing.slice(0, 8).map((x) => x.title);
    } finally {
      await chrome.kill();
    }
    return { lighthouse: scores, webVitals: metrics, latency, caching };
  } finally {
    await app.stop();
  }
}
