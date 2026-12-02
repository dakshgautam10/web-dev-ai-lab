// HostelFix front end — login/register, then a student or warden dashboard. Token kept in sessionStorage.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (t, bad) => { const d = document.createElement('div'); d.className = `toast${bad ? ' bad' : ''}`; d.textContent = t; $('[data-toasts]').append(d); setTimeout(() => d.remove(), 2600); };
  let token = sessionStorage.getItem('hf-token'); let me = null; let meta = null;

  async function api(method, url, body, opts = {}) {
    const headers = {}; if (body) headers['Content-Type'] = 'application/json';
    const t = opts.token === undefined ? token : opts.token; if (t) headers.Authorization = `Bearer ${t}`;
    const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = res.status === 204 ? null : await res.json().catch(() => ({}));
    if (opts.raw) return { status: res.status, data };
    if (res.status === 401 && token) { logout(); toast('Session ended — please log in again', true); }
    if (!res.ok) { const e = new Error(data?.error || `HTTP ${res.status}`); e.details = data?.details; throw e; }
    return data;
  }

  // ---------- auth view ----------
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
    document.querySelectorAll('[data-form]').forEach((f) => { f.hidden = f.dataset.form !== b.dataset.tab; });
  }));
  $('[data-show]').addEventListener('click', (e) => { const i = $('#l-pass'); i.type = i.type === 'password' ? 'text' : 'password'; e.target.textContent = i.type === 'password' ? 'Show' : 'Hide'; });
  const DEMO = { daksh: ['daksh@hostelfix.test', 'Daksh@2026'], warden: ['warden@hostelfix.test', 'Warden@2026'] };
  document.querySelectorAll('[data-fill]').forEach((b) => b.addEventListener('click', () => { const [e, p] = DEMO[b.dataset.fill]; $('#l-email').value = e; $('#l-pass').value = p; }));
  $('#r-pass').addEventListener('input', (e) => {
    const v = e.target.value; const score = [v.length >= 8, /[a-z]/.test(v) && /[A-Z]/.test(v), /\d/.test(v), /[^\w]/.test(v)].filter(Boolean).length;
    const m = $('[data-meter]'); m.style.width = `${score * 25}%`; m.style.background = ['var(--bad)', 'var(--bad)', 'var(--warn)', 'var(--warn)', 'var(--ok)'][score];
  });

  async function submitAuth(form, url) {
    const msg = $('[data-msg]', form); msg.textContent = ''; form.querySelectorAll('[data-err]').forEach((p) => { p.textContent = ''; });
    try {
      const data = await api('POST', url, Object.fromEntries(new FormData(form)), { token: null });
      token = data.token; sessionStorage.setItem('hf-token', token); me = data.user; form.reset(); showApp();
    } catch (e) {
      msg.className = 'form-msg bad'; msg.textContent = e.message;
      if (e.details) for (const [k, v] of Object.entries(e.details)) { const p = $(`[data-err="${k}"]`, form); if (p) p.textContent = v; }
    }
  }
  $('[data-form="login"]').addEventListener('submit', (e) => { e.preventDefault(); submitAuth(e.target, '/api/auth/login'); });
  $('[data-form="register"]').addEventListener('submit', (e) => { e.preventDefault(); submitAuth(e.target, '/api/auth/register'); });

  function logout() { token = null; me = null; sessionStorage.removeItem('hf-token'); $('[data-view="app"]').hidden = true; $('[data-view="auth"]').hidden = false; }
  $('[data-logout]').addEventListener('click', logout);

  // ---------- app view ----------
  async function showApp() {
    if (!me) me = (await api('GET', '/api/auth/me')).user;
    meta = meta || await api('GET', '/api/complaints/meta');
    $('[data-view="auth"]').hidden = true; $('[data-view="app"]').hidden = false;
    const warden = me.role === 'warden';
    $('[data-role-label]').textContent = warden ? 'Warden dashboard' : `Student · Room ${me.room || '—'}`;
    $('[data-hello]').textContent = `Hello, ${me.name.split(' ')[0]} 👋`;
    $('[data-student]').hidden = warden; $('[data-warden]').hidden = !warden;
    showJwt();
    if (warden) {
      if ($('[data-f-cat]').options.length === 1) $('[data-f-cat]').insertAdjacentHTML('beforeend', meta.categories.map((c) => `<option>${c}</option>`).join(''));
      loadWarden();
    } else {
      $('#c-cat').innerHTML = `<option value="">Choose…</option>${meta.categories.map((c) => `<option>${c}</option>`).join('')}`;
      loadMine();
    }
  }

  function showJwt() {
    const [h, p] = token.split('.').slice(0, 2).map((x) => JSON.parse(atob(x.replace(/-/g, '+').replace(/_/g, '/'))));
    $('[data-jwt]').textContent = `HEADER  ${JSON.stringify(h)}\nPAYLOAD ${JSON.stringify(p, null, 1).replace(/\n\s*/g, ' ')}\nSIGNATURE ${token.split('.')[2].slice(0, 22)}… (HMAC-SHA256)`;
    clearInterval(showJwt.t);
    showJwt.t = setInterval(() => { const left = p.exp * 1000 - Date.now(); $('[data-session]').textContent = left > 0 ? `session ${Math.floor(left / 60000)}m ${Math.floor(left / 1000) % 60}s left` : 'session expired'; }, 1000);
  }

  const card = (c, warden) => `
    <article class="cmp" data-id="${c._id}">
      <div class="cmp-top"><h3>${esc(c.title)}</h3><span class="tag s-${c.status}">${c.status}</span></div>
      <p>${esc(c.description)}</p>
      <div class="cmp-top"><span class="tag">${esc(c.category)}</span><span class="tag ${c.priority === 'high' ? 'bad' : c.priority === 'low' ? '' : 'warn'}">${c.priority} priority</span><span class="muted small">Room ${esc(c.room)}${warden && c.student ? ` · ${esc(c.student.name)}` : ''} · ${new Date(c.createdAt).toLocaleDateString('en-IN')}</span></div>
      ${c.wardenNote ? `<p class="note">Warden: ${esc(c.wardenNote)}</p>` : ''}
      <div class="hist">${(c.history || []).map((h) => `<span>${esc(h.status)}</span>`).join('')}</div>
      ${warden ? `<div class="cmp-act"><select data-status>${meta.statuses.map((s) => `<option${s === c.status ? ' selected' : ''}>${s}</option>`).join('')}</select><input data-note placeholder="Note for the student" maxlength="200" value="${esc(c.wardenNote)}" /><button class="btn btn-primary btn-sm" data-update>Update</button><button class="btn btn-danger btn-sm" data-del>Delete</button></div>`
        : c.status === 'open' ? '<div class="cmp-act"><button class="btn btn-danger btn-sm" data-del>Withdraw</button></div>' : ''}
    </article>`;

  async function loadMine() {
    const { data } = await api('GET', '/api/complaints');
    $('[data-mine]').innerHTML = data.length ? data.map((c) => card(c, false)).join('') : '<p class="muted">No complaints yet. 🎉</p>';
  }
  async function loadWarden() {
    const q = new URLSearchParams(); if ($('[data-f-status]').value) q.set('status', $('[data-f-status]').value); if ($('[data-f-cat]').value) q.set('category', $('[data-f-cat]').value);
    const [{ data }, stats, students] = await Promise.all([api('GET', `/api/complaints?${q}`), api('GET', '/api/complaints/stats'), api('GET', '/api/complaints/students')]);
    const s = stats.byStatus;
    $('[data-stats]').innerHTML = [[(s.open || 0) + (s['in-progress'] || 0) + (s.resolved || 0), 'total'], [s.open || 0, 'open'], [s['in-progress'] || 0, 'in progress'], [s.resolved || 0, 'resolved']].map(([n, l]) => `<div class="stat"><strong>${n}</strong><span>${l}</span></div>`).join('');
    $('[data-all]').innerHTML = data.map((c) => card(c, true)).join('') || '<p class="muted">Nothing here.</p>';
    $('[data-students]').innerHTML = students.data.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.room || '—')}</td><td>${esc(u.email)}</td><td>${u.total}</td><td>${u.open}</td></tr>`).join('');
  }
  $('[data-f-status]').addEventListener('change', loadWarden); $('[data-f-cat]').addEventListener('change', loadWarden);

  $('[data-new]').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target; const msg = $('[data-msg]', f); msg.textContent = ''; f.querySelectorAll('[data-err]').forEach((p) => { p.textContent = ''; });
    try { await api('POST', '/api/complaints', Object.fromEntries(new FormData(f))); f.reset(); toast('Complaint submitted — the warden can see it now'); loadMine(); }
    catch (err) { msg.className = 'form-msg bad'; msg.textContent = err.message; if (err.details) for (const [k, v] of Object.entries(err.details)) { const p = $(`[data-err="${k}"]`, f); if (p) p.textContent = v; } }
  });

  document.addEventListener('click', async (e) => {
    const art = e.target.closest('.cmp'); if (!art) return;
    try {
      if (e.target.matches('[data-update]')) { await api('PATCH', `/api/complaints/${art.dataset.id}/status`, { status: $('[data-status]', art).value, note: $('[data-note]', art).value }); toast('Status updated'); loadWarden(); }
      if (e.target.matches('[data-del]')) {
        const b = e.target; if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Sure?'; return; }
        await api('DELETE', `/api/complaints/${art.dataset.id}`); toast('Removed'); me.role === 'warden' ? loadWarden() : loadMine();
      }
    } catch (err) { toast(err.message, true); }
  });

  // ---------- access-rule tester ----------
  const forged = () => { const [h, p] = token.split('.'); const payload = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))); payload.role = 'warden'; return `${h}.${btoa(JSON.stringify(payload)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.${token.split('.')[2]}`; };
  const TRIES = {
    me: () => api('GET', '/api/auth/me', null, { raw: true }),
    noToken: () => api('GET', '/api/complaints', null, { raw: true, token: null }),
    students: () => api('GET', '/api/complaints/students', null, { raw: true }),
    forged: () => api('GET', '/api/complaints/students', null, { raw: true, token: forged() }),
  };
  document.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', async () => {
    const r = await TRIES[b.dataset.try]();
    const li = document.createElement('li');
    li.innerHTML = `${esc(b.textContent)} → <b class="c${String(r.status)[0]}">${r.status}</b> ${esc(r.data?.error || (r.data?.user ? `user ${r.data.user.name}` : r.data?.data ? `${r.data.data.length} rows` : ''))}`;
    $('[data-try-out]').prepend(li);
  }));

  if (token) showApp().catch(logout);
})();
