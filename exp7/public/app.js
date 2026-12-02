// EventHub overview page — health badge, live request builder, upcoming events with seat booking
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  fetch('/api/health').then((r) => r.json()).then((h) => { const p = $('[data-api]'); p.textContent = `API online · DB ${h.db}`; p.classList.add('live'); })
    .catch(() => { $('[data-api]').textContent = 'API offline'; });

  $('[data-try]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(e.target)) if (v !== '') q.set(k, v);
    const url = `/api/events?${q}`;
    const t0 = performance.now(); const res = await fetch(url); const body = await res.json();
    $('[data-url]').textContent = `GET ${url}  →  ${res.status} · ${Math.round(performance.now() - t0)} ms`;
    $('[data-out]').textContent = JSON.stringify(body, null, 2);
  });

  async function loadEvents() {
    const { data } = await (await fetch('/api/events?upcoming=true&sort=date&limit=12')).json();
    $('[data-events]').innerHTML = data.map((ev) => `
      <article class="ev">
        <div><span class="tag orange">${esc(ev.category)}</span> ${ev.fee ? `<span class="tag">₹${ev.fee}</span>` : '<span class="tag ok">free</span>'}</div>
        <h3>${esc(ev.title)}</h3>
        <p>${esc(ev.club)} · ${esc(ev.venue)}</p>
        <p class="mono">${new Date(ev.startsAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
        <div class="seatbar"><span style="width:${Math.round((ev.registered / ev.seats) * 100)}%"></span></div>
        <p>${ev.seatsLeft} of ${ev.seats} seats left</p>
        <button class="btn btn-ghost btn-sm" data-book="${ev._id}" ${ev.seatsLeft ? '' : 'disabled'}>${ev.seatsLeft ? 'Book a seat (POST)' : 'Full'}</button>
      </article>`).join('');
  }
  $('[data-events]').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-book]'); if (!b) return;
    const res = await fetch(`/api/events/${b.dataset.book}/register`, { method: 'POST' }); const body = await res.json();
    $('[data-url]').textContent = `POST /api/events/${b.dataset.book}/register  →  ${res.status}`;
    $('[data-out]').textContent = JSON.stringify(body, null, 2);
    loadEvents();
  });
  loadEvents();
})();
