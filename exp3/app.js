// BunkMeter — every feature is plain JavaScript + DOM APIs (no libraries). Built by Daksh Gautam.
// Comments name the DOM technique each block demonstrates.
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);   // querySelector with data-* hooks
  const KEY = 'bunkmeter-daksh-v1';

  // ---------- state ----------
  const seed = [
    { id: 1, name: 'Operating Systems', att: 31, tot: 38 },
    { id: 2, name: 'Computer Networks', att: 22, tot: 32 },
    { id: 3, name: 'Compiler Design', att: 27, tot: 34 },
  ];
  let state = load() || { subjects: seed, target: 75, log: [] };
  let filter = 'all'; let query = ''; let undoStack = [];

  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ } }

  // ---------- maths ----------
  const pct = (s) => (s.tot ? (s.att / s.tot) * 100 : 100);
  // classes you can still skip and stay ≥ target:  att / (tot + x) ≥ t  →  x ≤ att/t − tot
  const canBunk = (s, t) => Math.max(0, Math.floor(s.att / (t / 100) - s.tot));
  // classes you must attend in a row to reach target: (att + x) / (tot + x) ≥ t → x ≥ (t·tot − att) / (1 − t)
  const mustAttend = (s, t) => Math.max(0, Math.ceil(((t / 100) * s.tot - s.att) / (1 - t / 100)));

  // ---------- header: live date + greeting (textContent, setInterval) ----------
  function tickHeader() {
    const now = new Date();
    $('[data-date]').textContent = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const h = now.getHours();
    $('[data-greet]').textContent = `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, Daksh 👋 — let's keep it above ${state.target}%.`;
  }
  tickHeader(); setInterval(tickHeader, 60_000);

  // ---------- render list: template.content.cloneNode + classList + style.width ----------
  const list = $('[data-list]'); const tpl = $('#t-subject');
  function render() {
    const t = state.target;
    const shown = state.subjects.filter((s) => {
      const p = pct(s);
      if (filter === 'safe' && p < t) return false;
      if (filter === 'danger' && p >= t) return false;
      return s.name.toLowerCase().includes(query);
    });
    list.replaceChildren(...shown.map((s) => {
      const node = tpl.content.firstElementChild.cloneNode(true);
      const p = pct(s);
      node.dataset.id = s.id;
      node.classList.toggle('danger', p < t);
      node.classList.toggle('edge', p >= t && canBunk(s, t) === 0);
      $('[data-s-name]', node).textContent = s.name;                  // textContent → no HTML injection
      $('[data-s-pct]', node).textContent = `${p.toFixed(1)}%`;
      $('[data-s-count]', node).textContent = `${s.att}/${s.tot}`;
      $('[data-s-bar]', node).style.width = `${Math.min(100, p)}%`;
      $('[data-s-target]', node).style.left = `${t}%`;
      const v = $('[data-s-verdict]', node);
      if (!s.tot) v.textContent = 'No classes yet — mark today\'s class.';
      else if (p < t) v.innerHTML = `Attend the next <b>${mustAttend(s, t)}</b> class${mustAttend(s, t) === 1 ? '' : 'es'} to get back to ${t}%.`;
      else if (canBunk(s, t) === 0) v.innerHTML = 'On the edge — <b>don\'t skip</b> the next class.';
      else v.innerHTML = `You can skip <b>${canBunk(s, t)}</b> class${canBunk(s, t) === 1 ? '' : 'es'} and stay above ${t}%.`;
      return node;
    }));
    $('[data-empty]').hidden = shown.length > 0;
    renderOverall(); renderLog(); save();
  }

  // ---------- overall ring: SVG attribute + style changes ----------
  function renderOverall() {
    const att = state.subjects.reduce((a, s) => a + s.att, 0); const tot = state.subjects.reduce((a, s) => a + s.tot, 0);
    const p = tot ? (att / tot) * 100 : 0; const ring = $('[data-ring]');
    ring.style.strokeDashoffset = String(314.16 * (1 - Math.min(p, 100) / 100));
    ring.style.stroke = p >= state.target ? 'var(--ok)' : 'var(--bad)';
    $('[data-overall]').textContent = `${Math.round(p)}%`;
    const danger = state.subjects.filter((s) => s.tot && pct(s) < state.target).length;
    $('[data-overall-note]').textContent = !tot ? 'Add a subject to start' : danger ? `${danger} subject${danger > 1 ? 's' : ''} below ${state.target}%` : 'All subjects safe ✓';
  }

  // ---------- log: createElement + appendChild ----------
  function renderLog() {
    const ol = $('[data-log]'); ol.replaceChildren();
    state.log.slice(-12).reverse().forEach((entry) => {
      const li = document.createElement('li');
      const b = document.createElement('b'); b.textContent = entry.what;
      li.append(`${entry.time} · `, b, ` ${entry.detail}`);
      ol.appendChild(li);
    });
    if (!state.log.length) { const li = document.createElement('li'); li.textContent = 'Nothing marked yet today.'; ol.appendChild(li); }
  }
  const time = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  function log(what, detail) { state.log.push({ time: time(), what, detail }); state.log = state.log.slice(-50); }

  // ---------- undo: snapshot before every change ----------
  function snapshot() { undoStack.push(JSON.stringify(state.subjects)); undoStack = undoStack.slice(-20); $('[data-undo]').disabled = false; }
  function undo() {
    const prev = undoStack.pop(); if (!prev) return;
    state.subjects = JSON.parse(prev); log('Undo', 'last change reverted');
    $('[data-undo]').disabled = undoStack.length === 0; render(); toast('Undone');
  }

  // ---------- add subject: form submit + validation messages ----------
  $('[data-add-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    const nameEl = $('[data-name]'); const attEl = $('[data-att]'); const totEl = $('[data-tot]');
    const name = nameEl.value.trim(); const att = Number(attEl.value); const tot = Number(totEl.value);
    const err = $('[data-add-err]');
    [nameEl, attEl, totEl].forEach((el) => el.classList.remove('invalid'));
    let msg = '';
    if (name.length < 2) { msg = 'Subject name needs at least 2 characters.'; nameEl.classList.add('invalid'); }
    else if (state.subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) { msg = 'That subject is already on your list.'; nameEl.classList.add('invalid'); }
    else if (!Number.isInteger(att) || !Number.isInteger(tot) || att < 0 || tot < 0) { msg = 'Use whole numbers for classes.'; attEl.classList.add('invalid'); }
    else if (att > tot) { msg = 'Attended can\'t be more than classes held.'; attEl.classList.add('invalid'); totEl.classList.add('invalid'); }
    err.textContent = msg;
    if (msg) return;
    snapshot();
    state.subjects.push({ id: Date.now(), name, att, tot });
    log('Added', name); render(); e.target.reset(); nameEl.focus(); toast(`${name} added`);
  });

  // ---------- one listener for every card: event delegation ----------
  list.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const card = btn.closest('.bm-card'); const s = state.subjects.find((x) => x.id === Number(card.dataset.id)); if (!s) return;
    snapshot();
    if (btn.dataset.act === 'present') { s.att += 1; s.tot += 1; log('Present', s.name); }
    if (btn.dataset.act === 'absent') { s.tot += 1; log('Absent', s.name); if (pct(s) < state.target) toast(`${s.name} dropped below ${state.target}%!`, true); }
    if (btn.dataset.act === 'delete') { state.subjects = state.subjects.filter((x) => x !== s); log('Deleted', s.name); toast(`${s.name} removed — Ctrl+Z to undo`); }
    render();
  });

  // double-click a subject name to rename it in place (contentEditable)
  list.addEventListener('dblclick', (e) => {
    const h = e.target.closest('[data-s-name]'); if (!h) return;
    const card = h.closest('.bm-card'); const s = state.subjects.find((x) => x.id === Number(card.dataset.id));
    h.contentEditable = 'true'; h.focus(); document.getSelection().selectAllChildren(h);
    const finish = (keep) => {
      h.contentEditable = 'false'; const v = h.textContent.trim();
      if (keep && v.length >= 2 && v !== s.name) { snapshot(); log('Renamed', `${s.name} → ${v}`); s.name = v; }
      render();
    };
    h.addEventListener('keydown', (k) => { if (k.key === 'Enter') { k.preventDefault(); finish(true); } if (k.key === 'Escape') finish(false); });
    h.addEventListener('blur', () => finish(true), { once: true });
  });

  // ---------- filters, search, target slider ----------
  $('.bm-filters').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]'); if (!b) return;
    filter = b.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((c) => { const on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-selected', on); });
    render();
  });
  $('[data-search]').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); render(); });
  const slider = $('[data-target]'); slider.value = state.target;
  const showTarget = () => { $('[data-target-val]').textContent = `${state.target}%`; };
  slider.addEventListener('input', () => { state.target = Number(slider.value); showTarget(); tickHeader(); render(); });
  showTarget();

  $('[data-undo]').addEventListener('click', undo);
  $('[data-reset]').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (b.dataset.armed) { snapshot(); state.subjects = []; state.log = []; log('Reset', 'all subjects cleared'); render(); b.textContent = 'Reset all'; delete b.dataset.armed; toast('Cleared — Ctrl+Z to undo'); return; }
    b.dataset.armed = '1'; b.textContent = 'Click again to confirm';
    setTimeout(() => { b.textContent = 'Reset all'; delete b.dataset.armed; }, 3000);
  });

  // ---------- keyboard shortcuts ----------
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && !document.activeElement.isContentEditable) { e.preventDefault(); $('[data-search]').focus(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); undo(); }
  });

  // ---------- toast: create, show, remove ----------
  function toast(text, bad = false) {
    const t = document.createElement('div'); t.className = `toast${bad ? ' bad' : ''}`; t.textContent = text;
    $('[data-toasts]').appendChild(t); setTimeout(() => t.remove(), 2600);
  }

  render();
})();
