// Lost & Found Desk — front end. Every button calls the Express REST API with fetch().
(() => {
  const $ = (s) => document.querySelector(s);
  const state = { type: '', search: '', category: '', status: '', sort: 'newest', page: 1, editing: null };
  const form = $('[data-form]');

  // ---------- fetch wrapper that also writes the HTTP request log ----------
  async function api(method, url, body) {
    const t0 = performance.now();
    const res = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const ms = Math.round(performance.now() - t0);
    log(method, url, res.status, ms);
    const data = res.status === 204 ? null : await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data?.error || `HTTP ${res.status}`); err.details = data?.details; err.status = res.status; throw err; }
    return data;
  }
  function log(method, url, status, ms) {
    const li = document.createElement('li');
    li.innerHTML = `<b>${method}</b> ${esc(url)} → <span class="st-${String(status)[0]}">${status}</span> · ${ms} ms`;
    $('[data-log]').prepend(li);
    while ($('[data-log]').children.length > 15) $('[data-log]').lastChild.remove();
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (text, bad) => { const t = document.createElement('div'); t.className = `toast${bad ? ' bad' : ''}`; t.textContent = text; $('[data-toasts]').append(t); setTimeout(() => t.remove(), 2600); };
  const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  // ---------- summary + categories ----------
  async function loadSummary() {
    const s = await api('GET', '/api/items/summary');
    $('[data-stats]').innerHTML = [[s.total, 'items posted'], [s.lost, 'still lost'], [s.found, 'waiting for owner'], [s.returned, 'returned 🎉']]
      .map(([n, l]) => `<div class="stat"><strong>${n}</strong><span>${l}</span></div>`).join('');
    if ($('[data-category]').options.length === 1) {
      $('[data-category]').insertAdjacentHTML('beforeend', s.categories.map((c) => `<option>${esc(c)}</option>`).join(''));
      form.category.innerHTML = `<option value="">Choose…</option>${s.categories.map((c) => `<option>${esc(c)}</option>`).join('')}`;
    }
  }

  // ---------- list ----------
  async function loadItems() {
    const q = new URLSearchParams({ search: state.search, type: state.type, category: state.category, status: state.status, sort: state.sort, page: state.page, limit: 6 });
    for (const [k, v] of [...q]) if (!v) q.delete(k);
    const { data, meta } = await api('GET', `/api/items?${q}`);
    $('[data-grid]').innerHTML = data.map((it) => `
      <article class="item ${it.status}" data-id="${it._id}">
        <div class="item-top"><span class="tag ${it.type === 'lost' ? 'bad' : 'ok'}">${it.type === 'lost' ? 'LOST' : 'FOUND'}</span><span class="tag">${esc(it.category)}</span></div>
        <h3>${esc(it.title)}</h3>
        ${it.description ? `<p>${esc(it.description)}</p>` : ''}
        <span class="meta">📍 ${esc(it.location)} · ${fmtDate(it.date)}</span>
        <span class="meta">👤 ${esc(it.contactName)} · ${esc(it.contact)}</span>
        ${it.status === 'returned' ? '<span class="tag ok">✓ returned to owner</span>' : ''}
        <div class="item-actions">
          ${it.status === 'open' ? '<button class="btn btn-primary" data-act="returned">Mark returned</button>' : '<button class="btn btn-ghost" data-act="open">Re-open</button>'}
          <button class="btn btn-ghost" data-act="edit">Edit</button>
          <button class="btn btn-danger" data-act="delete">Delete</button>
        </div>
      </article>`).join('');
    $('[data-empty]').hidden = data.length > 0;
    $('[data-pager]').innerHTML = meta.pages > 1 ? Array.from({ length: meta.pages }, (_, i) => `<button class="btn btn-ghost btn-sm" data-page="${i + 1}"${i + 1 === meta.page ? ' aria-current="page"' : ''}>${i + 1}</button>`).join('') : '';
  }
  const refresh = () => Promise.all([loadSummary(), loadItems()]).catch((e) => toast(e.message, true));

  // ---------- filters ----------
  $('.lf-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    document.querySelectorAll('[data-type]').forEach((c) => { c.classList.toggle('is-on', c === b); c.setAttribute('aria-selected', c === b); });
    Object.assign(state, { type: b.dataset.type, page: 1 }); loadItems();
  });
  let timer;
  $('[data-search]').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { Object.assign(state, { search: e.target.value.trim(), page: 1 }); loadItems(); }, 300); });
  for (const k of ['category', 'status', 'sort']) $(`[data-${k}]`).addEventListener('change', (e) => { Object.assign(state, { [k]: e.target.value, page: 1 }); loadItems(); });
  $('[data-pager]').addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b) { state.page = Number(b.dataset.page); loadItems(); } });

  // ---------- card actions: PATCH / edit / DELETE (two clicks) ----------
  $('[data-grid]').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    try {
      if (b.dataset.act === 'returned' || b.dataset.act === 'open') { await api('PATCH', `/api/items/${id}`, { status: b.dataset.act }); toast(b.dataset.act === 'returned' ? 'Marked as returned 🎉' : 'Re-opened'); refresh(); }
      if (b.dataset.act === 'edit') startEdit(await api('GET', `/api/items/${id}`));
      if (b.dataset.act === 'delete') {
        if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Sure?'; setTimeout(() => { if (b.isConnected) { b.textContent = 'Delete'; delete b.dataset.armed; } }, 3000); return; }
        await api('DELETE', `/api/items/${id}`); toast('Deleted'); refresh();
      }
    } catch (err) { toast(err.message, true); }
  });

  // ---------- form: POST (new) or PUT (edit) ----------
  const today = () => new Date().toISOString().slice(0, 10);
  function resetForm() {
    form.reset(); state.editing = null; form.date.value = today(); form.date.max = today();
    $('[data-form-title]').textContent = 'Report an item'; $('[data-submit]').textContent = 'Post item'; $('[data-cancel]').hidden = true;
    clearErrors();
  }
  function startEdit(it) {
    state.editing = it._id;
    form.type.value = it.type; form.elements.title.value = it.title; form.category.value = it.category; form.date.value = it.date.slice(0, 10);
    form.location.value = it.location; form.description.value = it.description || ''; form.contactName.value = it.contactName; form.contact.value = it.contact;
    $('[data-form-title]').textContent = 'Edit item'; $('[data-submit]').textContent = 'Save changes (PUT)'; $('[data-cancel]').hidden = false;
    clearErrors(); form.elements.title.focus(); form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function clearErrors() { form.querySelectorAll('[data-err]').forEach((p) => { p.textContent = ''; }); form.querySelectorAll('.invalid').forEach((i) => i.classList.remove('invalid')); $('[data-msg]').textContent = ''; }
  $('[data-cancel]').addEventListener('click', resetForm);

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); clearErrors();
    const body = Object.fromEntries(new FormData(form));
    try {
      if (state.editing) { await api('PUT', `/api/items/${state.editing}`, body); toast('Item updated'); }
      else { await api('POST', '/api/items', body); toast('Item posted'); }
      resetForm(); state.page = 1; refresh();
    } catch (err) {
      // show server-side validation errors under the matching field
      if (err.details) {
        for (const [field, msg] of Object.entries(err.details)) {
          const p = form.querySelector(`[data-err="${field}"]`); if (p) p.textContent = msg;
          form.elements[field]?.classList?.add('invalid');
        }
        form.querySelector('.invalid')?.focus();
      }
      $('[data-msg]').className = 'form-msg bad'; $('[data-msg]').textContent = err.message;
    }
  });

  fetch('/api/health').then((r) => r.json()).then((h) => { $('[data-api]').textContent = `API online · MongoDB ${h.db}`; }).catch(() => { $('[data-api]').textContent = 'API offline'; });
  resetForm(); refresh();
})();
