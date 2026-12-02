// ResultDesk dashboard — talks to /api/students (v2)
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (t, bad) => { const d = document.createElement('div'); d.className = `toast${bad ? ' bad' : ''}`; d.textContent = t; $('[data-toasts]').append(d); setTimeout(() => d.remove(), 2600); };
  const GR = [[90, 'O'], [80, 'A+'], [70, 'A'], [60, 'B+'], [50, 'B'], [45, 'C'], [40, 'P'], [0, 'F']];
  const letter = (t) => GR.find(([m]) => t >= m)[1];
  const st = { page: 1, search: '', branch: '', semester: '', sort: 'name', backlog: false, selected: null, editing: null };

  async function api(method, url, body) {
    const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = r.status === 204 ? null : await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(data?.error || `HTTP ${r.status}`); e.details = data?.details; throw e; }
    return data;
  }
  const query = () => { const q = new URLSearchParams({ page: st.page, limit: 12, sort: st.sort }); if (st.search) q.set('search', st.search); if (st.branch) q.set('branch', st.branch); if (st.semester) q.set('semester', st.semester); if (st.backlog) q.set('backlog', 'true'); return q; };

  async function loadStats() {
    const s = await api('GET', '/api/students/stats');
    const best = s.byBranch.reduce((a, b) => (b.avgSgpa > (a?.avgSgpa ?? -1) ? b : a), null);
    $('[data-stats]').innerHTML = [[s.total, 'students'], [s.avgSgpa.toFixed(2), 'average SGPA'], [s.backlogs, 'with a backlog'], [best ? best.branch : '—', 'best branch']].map(([n, l]) => `<div class="stat"><strong>${n}</strong><span>${l}</span></div>`).join('');
    $('[data-bars]').innerHTML = s.byBranch.map((b) => `<div class="bar"><span>${b.branch}</span><div class="track"><div class="fill" style="width:${(b.avgSgpa / 10) * 100}%"></div></div><span>${b.avgSgpa.toFixed(2)}</span></div>`).join('');
  }
  async function loadToppers() {
    const b = $('[data-top-branch]').value;
    const { data } = await api('GET', `/api/students/toppers${b ? `?branch=${b}` : ''}`);
    $('[data-toppers]').innerHTML = data.map((s) => `<li>${esc(s.name)} <span class="muted small">${s.branch}</span> — <b>${s.sgpa.toFixed(2)}</b></li>`).join('');
  }
  async function loadTable() {
    const q = query();
    const [{ data, meta }, plan] = await Promise.all([api('GET', `/api/students?${q}`), api('GET', `/api/students/diagnostics?${q}`)]);
    $('[data-count]').textContent = `${meta.total} found`;
    $('[data-rows]').innerHTML = data.map((s) => `<tr data-id="${s._id}" class="${s._id === st.selected ? 'sel' : ''}"><td class="mono">${esc(s.rollNo)}</td><td>${esc(s.name)} ${s.backlog ? '<span class="tag bad">backlog</span>' : ''}</td><td>${s.branch}</td><td>${s.semester}</td><td><span class="sg ${s.sgpa >= 8.5 ? 'hi' : s.sgpa < 6 ? 'lo' : ''}">${s.sgpa.toFixed(2)}</span></td><td>›</td></tr>`).join('') || '<tr><td colspan="6" class="muted">No students match.</td></tr>';
    $('[data-pager]').innerHTML = meta.pages > 1 ? Array.from({ length: Math.min(meta.pages, 12) }, (_, i) => `<button class="btn btn-ghost btn-sm" data-p="${i + 1}"${i + 1 === meta.page ? ' aria-current="page"' : ''}>${i + 1}</button>`).join('') : '';
    $('[data-plan]').innerHTML = [['filter', JSON.stringify(plan.filter)], ['sort', JSON.stringify(plan.sort)], ['plan', plan.plan], ['docs examined', plan.docsExamined], ['keys examined', plan.keysExamined], ['returned', plan.returned]].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  }
  const refresh = () => Promise.all([loadStats(), loadToppers(), loadTable()]).catch((e) => toast(e.message, true));

  // filters
  let t; $('[data-search]').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { Object.assign(st, { search: e.target.value.trim(), page: 1 }); loadTable(); }, 300); });
  $('[data-branch]').addEventListener('change', (e) => { Object.assign(st, { branch: e.target.value, page: 1 }); loadTable(); });
  $('[data-sem]').addEventListener('change', (e) => { Object.assign(st, { semester: e.target.value, page: 1 }); loadTable(); });
  $('[data-sort]').addEventListener('change', (e) => { Object.assign(st, { sort: e.target.value, page: 1 }); loadTable(); });
  $('[data-backlog]').addEventListener('change', (e) => { Object.assign(st, { backlog: e.target.checked, page: 1 }); loadTable(); });
  $('[data-top-branch]').addEventListener('change', loadToppers);
  $('[data-pager]').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { st.page = Number(b.dataset.p); loadTable(); } });

  // detail card
  $('[data-rows]').addEventListener('click', async (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) showDetail(tr.dataset.id); });
  async function showDetail(id) {
    const s = await api('GET', `/api/students/${id}`); st.selected = id;
    document.querySelectorAll('[data-rows] tr').forEach((r) => r.classList.toggle('sel', r.dataset.id === id));
    $('[data-detail]').hidden = false; $('[data-detail]').dataset.id = id;
    $('[data-d-name]').textContent = s.name;
    $('[data-d-meta]').textContent = `${s.rollNo} · ${s.branch} · Sem ${s.semester} · ${s.email}`;
    $('[data-d-marks]').innerHTML = s.marks.map((m) => `<tr><td>${esc(m.subject)}</td><td>${m.credits}</td><td>${m.internal}</td><td>${m.external}</td><td><b>${letter(m.internal + m.external)}</b></td></tr>`).join('');
    $('[data-d-sgpa]').textContent = s.sgpa.toFixed(2);
    $('[data-detail]').student = s;
  }
  $('[data-d-close]').addEventListener('click', () => { $('[data-detail]').hidden = true; st.selected = null; loadTable(); });
  $('[data-d-del]').addEventListener('click', async (e) => {
    const b = e.target; if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Sure?'; return; }
    delete b.dataset.armed; b.textContent = 'Delete';
    await api('DELETE', `/api/students/${$('[data-detail]').dataset.id}`); $('[data-detail]').hidden = true; toast('Student deleted'); refresh();
  });
  $('[data-d-edit]').addEventListener('click', () => startEdit($('[data-detail]').student));

  // form with dynamic mark rows
  const form = $('[data-form]');
  function markRow(m = {}) {
    const d = document.createElement('div'); d.className = 'mrow';
    d.innerHTML = `<input placeholder="Subject" value="${esc(m.subject || '')}" data-k="subject" aria-label="Subject" /><input placeholder="CS501" value="${esc(m.code || '')}" data-k="code" aria-label="Code" />
      <input type="number" min="1" max="5" value="${m.credits ?? 4}" data-k="credits" aria-label="Credits" /><input type="number" min="0" max="30" value="${m.internal ?? ''}" placeholder="/30" data-k="internal" aria-label="Internal" />
      <input type="number" min="0" max="70" value="${m.external ?? ''}" placeholder="/70" data-k="external" aria-label="External" /><button type="button" aria-label="Remove subject">✕</button>`;
    d.querySelector('button').addEventListener('click', () => d.remove());
    $('[data-mark-rows]').append(d);
  }
  $('[data-add-mark]').addEventListener('click', () => markRow());
  function resetForm() {
    form.reset(); st.editing = null; $('[data-mark-rows]').replaceChildren(); markRow({ subject: 'Operating Systems', code: 'CS501', credits: 4 }); markRow({ subject: 'Soft Skills', code: 'HS501', credits: 1 });
    $('[data-form-title]').textContent = 'Add student'; $('[data-submit]').textContent = 'Save (POST)'; $('[data-cancel]').hidden = true; clearErr();
  }
  function startEdit(s) {
    st.editing = s._id; form.elements.name.value = s.name; form.rollNo.value = s.rollNo; form.email.value = s.email; form.branch.value = s.branch; form.semester.value = s.semester;
    $('[data-mark-rows]').replaceChildren(); s.marks.forEach(markRow);
    $('[data-form-title]').textContent = `Edit ${s.name}`; $('[data-submit]').textContent = 'Save changes (PUT)'; $('[data-cancel]').hidden = false; clearErr(); form.elements.name.focus();
  }
  const clearErr = () => { form.querySelectorAll('[data-err]').forEach((p) => { p.textContent = ''; }); $('[data-msg]').textContent = ''; };
  $('[data-cancel]').addEventListener('click', resetForm);
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErr();
    const body = { name: form.elements.name.value, rollNo: form.rollNo.value, email: form.email.value, branch: form.branch.value, semester: Number(form.semester.value),
      marks: [...form.querySelectorAll('.mrow')].map((r) => Object.fromEntries([...r.querySelectorAll('[data-k]')].map((i) => [i.dataset.k, i.type === 'number' ? (i.value === '' ? null : Number(i.value)) : i.value]))) };
    try {
      const s = st.editing ? await api('PUT', `/api/students/${st.editing}`, body) : await api('POST', '/api/students', body);
      toast(`${s.name} saved — SGPA ${s.sgpa.toFixed(2)}`); resetForm(); refresh(); showDetail(s._id);
    } catch (err) {
      $('[data-msg]').className = 'form-msg bad'; $('[data-msg]').textContent = err.message;
      if (err.details) for (const [k, v] of Object.entries(err.details)) { const p = form.querySelector(`[data-err="${k.split('.')[0]}"]`); if (p) p.textContent = (p.textContent ? `${p.textContent}; ` : '') + v; }
    }
  });

  fetch('/api/health').then((r) => r.json()).then((h) => { const p = $('[data-api]'); p.textContent = `API ${h.apiVersion} · DB ${h.db}`; p.classList.add('live'); });
  resetForm(); refresh();
})();
