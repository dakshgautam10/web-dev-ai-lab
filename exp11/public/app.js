// PitchCraft front end
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const st = { type: 'cold', tone: 'confident', length: 'normal', text: '', undo: [] };
  let cfg;

  const pills = (sel, list, key) => {
    $(sel).innerHTML = list.map((v) => `<button type="button" aria-pressed="${v === st[key]}" data-v="${v}">${v}</button>`).join('');
    $(sel).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; st[key] = b.dataset.v; $(sel).querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
  };

  async function init() {
    cfg = await (await fetch('/api/config')).json();
    const p = $('[data-provider]'); p.textContent = cfg.demo ? 'Demo mode — no API key' : `${cfg.active} · ${cfg.model}`; p.classList.add(cfg.demo ? 'demo' : 'live');
    $('[data-types]').innerHTML = Object.entries(cfg.types).map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === st.type}" data-t="${k}"><span>${t.icon}</span>${t.label}</button>`).join('');
    $('[data-types]').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; st.type = b.dataset.t; document.querySelectorAll('[data-t]').forEach((x) => x.setAttribute('aria-checked', x === b)); });
    pills('[data-tones]', cfg.tones, 'tone'); pills('[data-lengths]', cfg.lengths, 'length');
    $('[data-refines]').innerHTML = cfg.refines.map((r) => `<button type="button" data-r="${r}" disabled>${r}</button>`).join('');
    // profile: saved edits in localStorage, otherwise Daksh's defaults
    let saved = null; try { saved = JSON.parse(localStorage.getItem('pc-profile')); } catch { /* ignore */ }
    document.querySelectorAll('[data-p]').forEach((i) => { i.value = saved?.[i.dataset.p] ?? cfg.profile[i.dataset.p]; i.addEventListener('input', saveProfile); });
  }
  const profile = () => Object.fromEntries([...document.querySelectorAll('[data-p]')].map((i) => [i.dataset.p, i.value]));
  function saveProfile() { try { localStorage.setItem('pc-profile', JSON.stringify(profile())); } catch { /* ignore */ } }

  function show(text, meta) {
    st.text = text;
    $('[data-paper]').textContent = text; $('[data-edit]').value = text;
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    $('[data-count]').textContent = `${words} words · ${text.length} characters · ~${Math.max(1, Math.round(words / 200))} min read`;
    if (meta) $('[data-tags]').innerHTML = [`<span class="tag orange">${esc(cfg.types[st.type].label)}</span>`, `<span class="tag ${meta.demo ? 'warn' : 'ok'}">${esc(meta.provider)}</span>`, `<span class="tag">${esc(meta.model)}</span>`, `<span class="tag">${(meta.ms / 1000).toFixed(1)} s</span>`].join('');
    ['[data-copy]', '[data-download]', '[data-toggle-edit]'].forEach((s) => { $(s).disabled = false; });
    document.querySelectorAll('[data-r]').forEach((b) => { b.disabled = false; });
    $('[data-undo]').disabled = st.undo.length === 0;
  }

  async function write(refine) {
    $('[data-err]').textContent = '';
    const body = { type: st.type, tone: st.tone, length: st.length, role: $('[data-role]').value, company: $('[data-company]').value, notes: $('[data-notes]').value, profile: profile(), ...(refine ? { refine: { action: refine, text: currentText() } } : {}) };
    $('[data-paper]').hidden = false; $('[data-edit]').hidden = true;
    $('[data-paper]').innerHTML = '<div class="skeleton"></div><div class="skeleton" style="width:85%"></div><div class="skeleton" style="width:70%"></div>';
    $('[data-go]').disabled = true;
    try {
      const r = await fetch('/api/write', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.details ? Object.values(data.details).join(' · ') : data.error);
      if (refine) st.undo.push(st.text); else st.undo = [];
      show(data.text, data);
    } catch (e) { $('[data-err]').textContent = e.message; if (st.text) show(st.text); else $('[data-paper]').innerHTML = '<p class="muted">Nothing yet.</p>'; }
    finally { $('[data-go]').disabled = false; }
  }
  const currentText = () => ($('[data-edit]').hidden ? st.text : $('[data-edit]').value);

  $('[data-go]').addEventListener('click', () => write());
  $('[data-refines]').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) write(b.dataset.r); });
  $('[data-undo]').addEventListener('click', () => { const prev = st.undo.pop(); if (prev !== undefined) show(prev); });
  $('[data-toggle-edit]').addEventListener('click', (e) => {
    const editing = $('[data-edit]').hidden; $('[data-edit]').hidden = !editing; $('[data-paper]').hidden = editing;
    if (!editing) show($('[data-edit]').value); e.target.textContent = editing ? '✓ Done' : '✏️ Edit';
  });
  $('[data-copy]').addEventListener('click', async (e) => { await navigator.clipboard.writeText(currentText()); e.target.textContent = 'Copied ✓'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1500); });
  $('[data-download]').addEventListener('click', () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([currentText()], { type: 'text/plain' }));
    a.download = `pitchcraft-${st.type}-${(profile().name || 'me').toLowerCase().replace(/\s+/g, '-')}.txt`; a.click(); URL.revokeObjectURL(a.href);
  });
  init();
})();
