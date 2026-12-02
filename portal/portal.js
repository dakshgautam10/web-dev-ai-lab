// Daksh Gautam's lab portal: renders the experiment cards, filter chips and live status of the Render servers.
(() => {
  const EXP = window.EXPERIMENTS;
  const grid = document.querySelector('[data-grid]');
  const tpl = document.getElementById('t-card');
  const pad = (n) => String(n).padStart(2, '0');
  const isServer = (e) => e.kind === 'server';
  const status = new Map(); // n -> 'checking' | 'live' | 'sleeping' | 'down'

  const KIND_LABEL = { static: 'Live · Vercel', server: 'Live · Render', docs: 'GitHub', external: 'Live · Portfolio' };

  function card(e) {
    const node = tpl.content.firstElementChild.cloneNode(true);
    node.dataset.group = e.group;
    if (e.star) node.classList.add('star');
    const thumb = node.querySelector('.thumb');
    thumb.href = e.url;
    thumb.setAttribute('aria-label', `Open Experiment ${e.n}: ${e.name}`);
    const img = node.querySelector('img');
    img.src = `/thumbs/exp${e.n}.webp`;
    img.addEventListener('error', () => { thumb.classList.add('no-img'); img.remove(); }, { once: true });
    node.querySelector('.badge').textContent = e.star ? '★ Final project' : KIND_LABEL[e.kind];
    node.querySelector('.num').textContent = `Exp ${pad(e.n)}`;
    node.querySelector('h2').textContent = e.title;
    node.querySelector('.name').textContent = e.name;
    node.querySelector('.about').textContent = e.about;
    node.querySelector('.tags').innerHTML = e.tags.map((t) => `<li>${t}</li>`).join('');
    const open = node.querySelector('.open');
    open.href = e.url;
    open.textContent = e.kind === 'docs' ? 'Open repository ↗' : 'Open experiment ↗';
    if (e.kind === 'external') node.querySelector('.src').remove(); else node.querySelector('.src').href = e.source || `${window.GH}/exp${e.n}`;
    const full = new URL(e.url, location.origin).href;
    const urlText = node.querySelector('.url-text');
    urlText.href = full;
    urlText.textContent = full.replace(/^https:\/\//, '').replace(/\/$/, '');
    node.querySelector('.copy').dataset.url = full;
    const st = node.querySelector('[data-status]');
    if (isServer(e)) st.dataset.n = e.n; else st.remove();
    return node;
  }

  grid.replaceChildren(...EXP.map(card));

  // ----- copy link -----
  grid.addEventListener('click', async (ev) => {
    const b = ev.target.closest('.copy');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.url); b.textContent = '✅'; }
    catch { b.textContent = '⚠️'; }
    setTimeout(() => { b.textContent = '📋'; }, 1500);
  });

  // ----- filter chips -----
  const chips = document.querySelector('[data-chips]');
  chips.innerHTML = window.GROUPS.map(([k, label], i) =>
    `<button role="tab" class="chip${i ? '' : ' is-active'}" aria-selected="${!i}" data-group="${k}">${label}</button>`).join('');
  chips.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-group]');
    if (!b) return;
    chips.querySelectorAll('.chip').forEach((c) => { const on = c === b; c.classList.toggle('is-active', on); c.setAttribute('aria-selected', on); });
    const g = b.dataset.group;
    grid.querySelectorAll('.card').forEach((c) => { c.hidden = g !== 'all' && c.dataset.group !== g; });
  });

  // ----- live status of Render servers -----
  // Every server sends Access-Control-Allow-Origin on /api/health, so we can read
  // {"status":"ok"}. A sleeping free server answers once it has woken up (~50 s).
  const TEXT = { checking: 'checking…', waking: 'waking up…', live: 'online', down: 'not reachable' };
  function paint(n, s) {
    status.set(n, s);
    const el = grid.querySelector(`[data-status][data-n="${n}"]`);
    if (el) { el.dataset.state = s; el.querySelector('b').textContent = TEXT[s]; }
    const live = [...status.values()].filter((v) => v === 'live').length;
    document.querySelector('[data-live-count]').textContent = `${live}/${EXP.filter(isServer).length}`;
  }
  async function ping(e, wake) {
    paint(e.n, wake ? 'waking' : 'checking');
    const ctrl = new AbortController();
    const slow = setTimeout(() => paint(e.n, 'waking'), 4000);
    const stop = setTimeout(() => ctrl.abort(), 90000);
    try {
      const r = await fetch(`${e.url}/api/health`, { cache: 'no-store', signal: ctrl.signal });
      const body = await r.json();
      paint(e.n, r.ok && body.status === 'ok' && body.db !== 'disconnected' ? 'live' : 'down');
    } catch { paint(e.n, 'down'); }
    finally { clearTimeout(slow); clearTimeout(stop); }
  }
  const pingAll = (wake) => EXP.filter(isServer).forEach((e) => ping(e, wake));
  pingAll(false);
  document.querySelector('[data-wake]').addEventListener('click', () => pingAll(true));
})();
