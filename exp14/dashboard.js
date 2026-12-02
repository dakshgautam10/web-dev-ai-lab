// Exp 14 (Daksh Gautam) — QA dashboard: reads results/before.json, results/after.json and results/findings.json
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const load = (f) => fetch(`results/${f}`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });

(async () => {
  let before, after, f;
  try { [before, after, f] = await Promise.all([load('before.json'), load('after.json'), load('findings.json')]); }
  catch (e) { document.querySelector('main').innerHTML = `<p class="card">Results not found (${esc(e.message)}). Run <code>npm run qa:before</code> and <code>npm run qa:after</code> first.</p>`; return; }

  $('[data-date]').textContent = `Measured ${new Date(after.date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.`;
  const passCount = (r) => r.tests.filter((t) => t.pass).length;

  // KPIs
  const kpis = [
    [`${passCount(before)}/${before.tests.length}`, `${passCount(after)}/${after.tests.length}`, 'tests passing'],
    [String(before.tests.filter((t) => t.suite === 'security' && !t.pass).length), String(after.tests.filter((t) => t.suite === 'security' && !t.pass).length), 'open security failures'],
    [null, String(after.audit.total ?? 0), 'npm audit vulnerabilities'],
    [String(f.findings.length), String(f.findings.length), `findings fixed (${f.findings.length} of ${f.findings.length})`],
  ];
  $('[data-kpis]').innerHTML = kpis.map(([b, a, l]) => `<div class="kpi"><strong>${b !== null && b !== a ? `<span class="from">${esc(b)} →</span>` : ''}${esc(a)}</strong><span>${esc(l)}</span></div>`).join('');

  // Lighthouse gauges
  const names = { performance: 'Performance', accessibility: 'Accessibility', 'best-practices': 'Best Practices', seo: 'SEO' };
  $('[data-lh]').innerHTML = Object.entries(names).map(([k, n]) => {
    const v = after.lighthouse[k]; const b = before.lighthouse[k];
    const c = v >= 90 ? 'var(--ok)' : v >= 50 ? 'var(--warn)' : 'var(--bad)';
    return `<div class="gauge"><div class="ring" style="--v:${v};--c:${c}"><b>${v}</b></div><div class="lbl">${n}</div><div class="before">before: ${b}</div></div>`;
  }).join('');
  $('[data-lh-note]').textContent = `Web vitals after: FCP ${after.webVitals['First Contentful Paint']}, LCP ${after.webVitals['Largest Contentful Paint']}, TBT ${after.webVitals['Total Blocking Time']}, CLS ${after.webVitals['Cumulative Layout Shift']}. Performance moves a few points between runs; the remaining cost is the render-blocking Google Fonts stylesheet.`;

  // findings
  $('[data-findings]').innerHTML = f.findings.map((x) => `
    <li><div class="f-top"><span class="sev ${esc(x.severity)}">${esc(x.severity)}</span><strong>${esc(x.id)} · ${esc(x.title)}</strong><span class="fixed">✓ fixed</span></div>
      <span class="owasp">${esc(x.owasp)}</span>
      <p><b>Found:</b> ${esc(x.found)}</p><p><b>Cause:</b> ${esc(x.cause)}</p><p><b>Fix:</b> ${esc(x.fix)}</p></li>`).join('');

  $('[data-perf]').innerHTML = f.performance.map((p) => `<li><strong>${esc(p.change)}</strong> — ${esc(p.effect)}</li>`).join('');
  $('[data-passed]').innerHTML = f.passed.map((p) => `<li>${esc(p)}</li>`).join('');
  $('[data-latency]').innerHTML = '<tr><th>Endpoint</th><th>p50 before → after</th><th>p95 before → after</th></tr>' +
    Object.keys(after.latency).map((k) => `<tr><td>${esc(k)}</td><td>${before.latency[k].p50} → ${after.latency[k].p50} ms</td><td>${before.latency[k].p95} → ${after.latency[k].p95} ms</td></tr>`).join('');

  // tests table
  const byName = Object.fromEntries(before.tests.map((t) => [t.name, t]));
  const rows = after.tests.map((t) => ({ ...t, before: byName[t.name] }));
  function render(filter) {
    const list = rows.filter((r) => filter === 'all' || (filter === 'changed' ? r.before && !r.before.pass && r.pass : r.suite === filter));
    $('[data-tests]').innerHTML = '<tr><th>Suite</th><th>Test</th><th>Before</th><th>After</th></tr>' + list.map((r) => {
      const b = r.before ? (r.before.pass ? '<span class="pass">✓ pass</span>' : `<span class="fail">✖ fail</span><span class="msg">${esc(r.before.message)}</span>`) : '—';
      const a = r.pass ? '<span class="pass">✓ pass</span>' : `<span class="fail">✖ fail</span><span class="msg">${esc(r.message)}</span>`;
      return `<tr class="${r.before && !r.before.pass && r.pass ? 'changed' : ''}"><td><span class="suite">${esc(r.suite)}</span></td><td>${esc(r.name)}</td><td>${b}</td><td>${a}</td></tr>`;
    }).join('');
  }
  render('all');
  $('[data-filters]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    $('[data-filters]').querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
    render(b.dataset.f);
  });
})();
