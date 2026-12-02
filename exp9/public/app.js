// CodeMentor AI front end
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EX = {
    js: ['JavaScript', '// find the largest number in an array\nfunction findMax(nums) {\n  let max = nums[0];\n  for (const n of nums) {\n    if (n > max) max = n;\n  }\n  return max;\n}\n\nconsole.log(findMax([3, 9, 2, 7]));'],
    py: ['Python', 'def binary_search(arr, target):\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if arr[mid] == target:\n            return mid\n        if arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1\n\nprint(binary_search([1, 3, 5, 7, 9], 7))'],
    buggy: ['JavaScript', '// average marks of a class — has bugs!\nfunction average(marks) {\n  var total = 0;\n  for (var i = 0; i <= marks.length; i++) {\n    total += marks[i];\n  }\n  if (marks.length == 0) return 0;\n  return total / marks.length;\n}\n\nconsole.log(average([80, 90, 70]));'],
  };
  let cfg; let mode = 'explain'; let last = ''; const hist = [];

  const code = $('[data-code]'); const gutter = $('[data-gutter]');
  const syncGutter = () => { gutter.textContent = Array.from({ length: code.value.split('\n').length }, (_, i) => i + 1).join('\n'); gutter.scrollTop = code.scrollTop; };
  code.addEventListener('input', syncGutter); code.addEventListener('scroll', () => { gutter.scrollTop = code.scrollTop; });
  code.addEventListener('keydown', (e) => { // Tab inserts 2 spaces
    if (e.key === 'Tab') { e.preventDefault(); const s = code.selectionStart; code.setRangeText('  ', s, code.selectionEnd, 'end'); syncGutter(); }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ask(); }
  });

  async function init() {
    cfg = await (await fetch('/api/config')).json();
    const p = $('[data-provider]'); p.textContent = cfg.demo ? 'Demo mode — no API key' : `${cfg.active} · ${cfg.model}`; p.classList.add(cfg.demo ? 'demo' : 'live');
    $('[data-modes]').innerHTML = Object.entries(cfg.modes).map(([k, m]) => `<button role="radio" aria-checked="${k === mode}" data-mode="${k}"><span>${m.icon}</span>${m.label}</button>`).join('');
    const opts = cfg.langs.map((l) => `<option>${l}</option>`).join('');
    $('[data-lang]').innerHTML = opts; $('[data-target]').innerHTML = opts; $('[data-target]').value = 'Python';
    load('js');
  }
  function load(k) { const [lang, src] = EX[k]; $('[data-lang]').value = lang; code.value = src; syncGutter(); }
  document.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => load(b.dataset.ex)));
  $('[data-modes]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]'); if (!b) return; mode = b.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-checked', x === b));
    $('[data-target-wrap]').hidden = mode !== 'convert';
    if (mode === 'debug' && !/\bvar\b|<=/.test(code.value)) load('buggy');
  });

  async function ask() {
    $('[data-err]').textContent = ''; const go = $('[data-go]'); go.disabled = true;
    $('[data-out]').innerHTML = '<div class="skeleton"></div><div class="skeleton" style="width:80%"></div><div class="skeleton" style="width:60%"></div>';
    const t0 = performance.now();
    try {
      const body = { code: code.value, mode, lang: $('[data-lang]').value, target: $('[data-target]').value, level: $('[data-level]').value };
      const r = await fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.details ? Object.values(data.details).join(' · ') : data.error);
      last = data.text;
      $('[data-out]').innerHTML = window.renderMd(data.text);
      $('[data-tags]').innerHTML = [`<span class="tag orange">${esc(cfg.modes[mode].label)}</span>`, `<span class="tag ${data.demo ? 'warn' : 'ok'}">${esc(data.provider)}</span>`, `<span class="tag">${esc(data.model)}</span>`, `<span class="tag">${((performance.now() - t0) / 1000).toFixed(1)} s</span>`].join('');
      $('[data-copy]').disabled = false;
      hist.unshift({ mode, lang: body.lang, text: data.text, at: new Date() });
      $('[data-hist]').innerHTML = hist.slice(0, 8).map((h, i) => `<li><button data-h="${i}">${esc(cfg.modes[h.mode].label)} · ${esc(h.lang)}</button> · ${h.at.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</li>`).join('');
    } catch (e) { $('[data-err]').textContent = e.message; $('[data-out]').innerHTML = '<p class="muted">No answer.</p>'; }
    finally { go.disabled = false; }
  }
  $('[data-go]').addEventListener('click', ask);
  $('[data-hist]').addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (b) { last = hist[b.dataset.h].text; $('[data-out]').innerHTML = window.renderMd(last); } });
  $('[data-copy]').addEventListener('click', async (e) => { await navigator.clipboard.writeText(last); e.target.textContent = 'Copied ✓'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1500); });
  init();
})();
