// wDigAI single-page app — hash router, JWT in sessionStorage, every number from the Express API
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const toast = (t, bad) => { const d = document.createElement('div'); d.className = `toast${bad ? ' bad' : ''}`; d.textContent = t; $('[data-toasts]').append(d); setTimeout(() => d.remove(), 2600); };
  const ICONS = { Food: '🍔', Travel: '🚇', Rent: '🏠', Shopping: '🛍️', Bills: '🧾', Education: '📚', Entertainment: '🎬', Health: '💊', Other: '📦', 'Pocket money': '💰', Stipend: '🎓', Salary: '💼', Freelance: '🧑‍💻' };
  const root = $('[data-root]');
  let token = sessionStorage.getItem('wd-token'); let me = null; let meta = null; let cfg = null;
  let month = new Date().toISOString().slice(0, 7);
  // CSP blocks inline style="" — widths/heights are set through the CSSOM after rendering
  const applySizes = (scope = document) => scope.querySelectorAll('[data-w]').forEach((el) => { el.style[el.dataset.dim || 'width'] = `${el.dataset.w}%`; });

  async function api(method, url, body) {
    const h = {}; if (body) h['Content-Type'] = 'application/json'; if (token) h.Authorization = `Bearer ${token}`;
    const r = await fetch(url, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    const data = r.status === 204 ? null : await r.json().catch(() => ({}));
    if (r.status === 401 && token) { logout(); toast('Session ended — please log in again', true); throw new Error('Session ended'); }
    if (!r.ok) { const e = new Error(data?.error || `HTTP ${r.status}`); e.details = data?.details; throw e; }
    return data;
  }
  const view = (id) => { root.replaceChildren($(`#v-${id}`).content.cloneNode(true)); root.focus({ preventScroll: true }); };
  const monthLabel = () => new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  // ---------- auth ----------
  function showAuth() {
    $('[data-nav]').hidden = true; view('auth');
    root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      root.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('is-on', x === b));
      root.querySelectorAll('[data-form]').forEach((f) => { f.hidden = f.dataset.form !== b.dataset.tab; });
    }));
    if (cfg?.demoAccount) { const d = $('[data-demo]', root); d.hidden = false; d.addEventListener('click', () => { $('#l-email').value = 'daksh@wdigai.test'; $('#l-pass').value = 'Daksh@2026'; }); }
    root.querySelectorAll('[data-form]').forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = $('[data-msg]', f); msg.textContent = ''; f.querySelectorAll('[data-err]').forEach((p) => { p.textContent = ''; });
      try {
        const data = await api('POST', `/api/auth/${f.dataset.form}`, Object.fromEntries(new FormData(f)));
        token = data.token; me = data.user; sessionStorage.setItem('wd-token', token); location.hash = '#/dashboard'; route();
      } catch (err) { msg.className = 'form-msg bad'; msg.textContent = err.message; if (err.details) for (const [k, v] of Object.entries(err.details)) { const p = $(`[data-err="${k}"]`, f); if (p) p.textContent = v; } }
    }));
  }
  function logout() { token = null; me = null; sessionStorage.removeItem('wd-token'); location.hash = '#/login'; showAuth(); }
  $('[data-logout]').addEventListener('click', logout);
  $('[data-month]').value = month;
  $('[data-month]').addEventListener('change', (e) => { if (e.target.value) { month = e.target.value; route(); } });

  // ---------- dashboard ----------
  async function dashboard() {
    view('dashboard');
    $('[data-month-label]').textContent = monthLabel(); $('[data-hello]').textContent = `Hey ${me.name.split(' ')[0]} 👋`;
    const s = await api('GET', `/api/summary?month=${month}`);
    $('[data-cards]').innerHTML = [[inr(s.income), 'income', 'pos'], [inr(s.expense), 'spent', ''], [inr(s.balance), 'balance', s.balance >= 0 ? 'pos' : 'neg'], [`${s.savingsRate}%`, 'savings rate', s.savingsRate >= 20 ? 'pos' : s.savingsRate < 0 ? 'neg' : '']]
      .map(([n, l, c]) => `<div class="stat ${c}"><strong>${n}</strong><span>${l}</span></div>`).join('');
    const max = Math.max(1, ...s.byCategory.map((c) => c.total));
    $('[data-cats]').innerHTML = s.byCategory.map((c) => `<div class="wd-row"><span>${ICONS[c.category] || ''} ${esc(c.category)}</span><div class="track"><span data-w="${(c.total / max) * 100}"></span></div><b>${inr(c.total)}</b></div>`).join('') || '<p class="muted">No spending yet this month.</p>';
    $('[data-budgets]').innerHTML = budgetRows(s.budgets, false);
    const dmax = Math.max(1, ...s.daily.map((d) => d.total)); const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
    const byDay = Object.fromEntries(s.daily.map((d) => [d.day, d.total]));
    $('[data-daily]').innerHTML = Array.from({ length: days }, (_, i) => `<span data-dim="height" data-w="${((byDay[i + 1] || 0) / dmax) * 100}" title="Day ${i + 1}: ${inr(byDay[i + 1] || 0)}"></span>`).join('');
    applySizes(root);
  }
  const budgetRows = (list, canDelete) => list.map((b) => `<div class="wd-bud"><div class="wd-bud-top"><span>${ICONS[b.category] || ''} ${esc(b.category)}</span><span class="mono small">${inr(b.spent)} / ${inr(b.limit)} ${b.pct >= 100 ? '⚠️' : ''}${canDelete ? ` <button data-del-b="${b.id}" aria-label="Remove budget">✕</button>` : ''}</span></div><div class="track ${b.pct >= 100 ? 'over' : b.pct >= 80 ? 'warn' : 'ok'}"><span data-w="${Math.min(100, b.pct)}"></span></div></div>`).join('') || '<p class="muted">No budgets for this month. <a href="#/budgets">Add one</a>.</p>';

  // ---------- transactions ----------
  let editing = null;
  async function txPage() {
    view('tx'); editing = null; const f = $('[data-txform]');
    const fillCats = () => { const type = f.type.value; f.category.innerHTML = (type === 'income' ? meta.income : meta.expense).map((c) => `<option>${c}</option>`).join(''); };
    fillCats(); f.addEventListener('change', (e) => { if (e.target.name === 'type') fillCats(); });
    const today = new Date().toISOString().slice(0, 10); f.date.value = today.startsWith(month) ? today : `${month}-01`; f.date.max = today;
    const load = async () => {
      const q = new URLSearchParams({ month }); if ($('[data-f-type]').value) q.set('type', $('[data-f-type]').value); if ($('[data-f-search]').value.trim()) q.set('search', $('[data-f-search]').value.trim());
      const { data } = await api('GET', `/api/tx?${q}`);
      $('[data-list]').innerHTML = data.map((t) => `<li data-id="${t._id}"><span class="ic">${ICONS[t.category] || '•'}</span><div><b>${esc(t.note || t.category)}</b><small>${esc(t.category)} · ${new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small></div><span class="amt ${t.type === 'income' ? 'in' : ''}">${t.type === 'income' ? '+' : '−'}${inr(t.amount)}</span><span class="act"><button data-edit aria-label="Edit">✏️</button><button data-del aria-label="Delete">🗑️</button></span></li>`).join('') || '<li class="muted">No transactions for this month.</li>';
      $('[data-list]').tx = data;
    };
    let t; $('[data-f-search]').addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 300); }); $('[data-f-type]').addEventListener('change', load);
    $('[data-list]').addEventListener('click', async (e) => {
      const li = e.target.closest('li[data-id]'); if (!li) return; const tx = $('[data-list]').tx.find((x) => x._id === li.dataset.id);
      if (e.target.closest('[data-del]')) { const b = e.target.closest('[data-del]'); if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Sure?'; return; } await api('DELETE', `/api/tx/${tx._id}`); toast('Deleted'); load(); }
      if (e.target.closest('[data-edit]')) {
        editing = tx._id; f.type.value = tx.type; fillCats(); f.amount.value = tx.amount; f.date.value = tx.date.slice(0, 10); f.category.value = tx.category; f.note.value = tx.note;
        $('[data-tx-title]').textContent = 'Edit transaction'; $('[data-tx-cancel]').hidden = false; f.amount.focus();
      }
    });
    $('[data-tx-cancel]').addEventListener('click', () => txPage());
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = $('[data-msg]', f); msg.textContent = ''; f.querySelectorAll('[data-err]').forEach((p) => { p.textContent = ''; });
      const body = { type: f.type.value, amount: Number(f.amount.value), date: f.date.value, category: f.category.value, note: f.note.value };
      try { await api(editing ? 'PUT' : 'POST', editing ? `/api/tx/${editing}` : '/api/tx', body); toast(editing ? 'Updated' : 'Saved'); editing = null; f.amount.value = ''; f.note.value = ''; $('[data-tx-title]').textContent = 'Add transaction'; $('[data-tx-cancel]').hidden = true; load(); }
      catch (err) { msg.className = 'form-msg bad'; msg.textContent = err.message; if (err.details) for (const [k, v] of Object.entries(err.details)) { const p = $(`[data-err="${k}"]`, f); if (p) p.textContent = v; } }
    });
    load();
  }

  // ---------- budgets ----------
  async function budgetsPage() {
    view('budgets'); $('[data-month-label]').textContent = monthLabel();
    const f = $('[data-budgetform]'); f.category.innerHTML = meta.expense.map((c) => `<option>${c}</option>`).join('');
    const load = async () => { const s = await api('GET', `/api/summary?month=${month}`); $('[data-budgets]').innerHTML = budgetRows(s.budgets, true); applySizes(root); };
    $('[data-budgets]').addEventListener('click', async (e) => { const b = e.target.closest('[data-del-b]'); if (b) { await api('DELETE', `/api/budgets/${b.dataset.delB}`); toast('Budget removed'); load(); } });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = $('[data-msg]', f); msg.textContent = '';
      try { await api('PUT', '/api/budgets', { month, category: f.category.value, limit: Number(f.limit.value) }); toast('Budget saved'); f.limit.value = ''; load(); }
      catch (err) { msg.className = 'form-msg bad'; msg.textContent = err.details ? Object.values(err.details).join(' · ') : err.message; }
    });
    load();
  }

  // ---------- AI insights ----------
  async function insightsPage() {
    view('insights'); $('[data-month-label]').textContent = monthLabel();
    const pill = $('[data-ai-pill]'); pill.textContent = cfg.ai.demo ? 'demo mode' : cfg.ai.model; pill.classList.add(cfg.ai.demo ? 'demo' : 'live');
    const list = async () => {
      const { data } = await api('GET', '/api/insights');
      $('[data-hist]').innerHTML = data.map((i) => `<li><button data-show="${i._id}">${esc(i.month)} · ${new Date(i.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(i.provider)}</button><button data-rm="${i._id}" aria-label="Delete insight">✕</button></li>`).join('') || '<li class="muted">None saved yet.</li>';
      $('[data-hist]').items = data;
    };
    $('[data-hist]').addEventListener('click', async (e) => {
      const s = e.target.closest('[data-show]'); const r = e.target.closest('[data-rm]');
      if (s) $('[data-ai-out]').innerHTML = window.renderMd($('[data-hist]').items.find((i) => i._id === s.dataset.show).text);
      if (r) { await api('DELETE', `/api/insights/${r.dataset.rm}`); list(); }
    });
    $('[data-gen]').addEventListener('click', async (e) => {
      e.target.disabled = true; $('[data-ai-out]').innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
      try { const ins = await api('POST', '/api/insights', { month }); $('[data-ai-out]').innerHTML = window.renderMd(ins.text); list(); }
      catch (err) { $('[data-ai-out]').innerHTML = `<p class="err">${esc(err.message)}</p>`; }
      finally { e.target.disabled = false; }
    });
    list();
  }

  // ---------- router ----------
  const ROUTES = { dashboard, tx: txPage, budgets: budgetsPage, insights: insightsPage };
  async function route() {
    cfg = cfg || await (await fetch('/api/config')).json();
    if (!token) return showAuth();
    try { me = me || (await api('GET', '/api/auth/me')).user; meta = meta || await api('GET', '/api/meta'); } catch { return; }
    $('[data-nav]').hidden = false; $('[data-who]').textContent = me.name;
    const name = (location.hash.match(/^#\/(\w+)/) || [])[1]; const page = ROUTES[name] ? name : 'dashboard';
    document.querySelectorAll('[data-link]').forEach((a) => a.classList.toggle('is-on', a.dataset.link === page));
    document.title = `${page === 'tx' ? 'Transactions' : page[0].toUpperCase() + page.slice(1)} · wDigAI | Daksh Gautam`;
    try { await ROUTES[page](); } catch (e) { if (e.message !== 'Session ended') toast(e.message, true); }
  }
  window.addEventListener('hashchange', route);
  route();
})();
