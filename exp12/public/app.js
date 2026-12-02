// PosterLab — AI background + canvas text overlay + AI caption
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const st = { style: 'neon', aspect: 'poster', bg: null, item: null, caption: '' };
  const canvas = $('[data-canvas]'); const ctx = canvas.getContext('2d');
  const IDEAS = ['robots building a rocket in a workshop', 'a neon city skyline seen from a hostel rooftop', 'abstract waves of code and light', 'a rangoli made of circuit boards'];
  let cfg;

  const pills = (sel, map, key) => {
    $(sel).innerHTML = Object.entries(map).map(([k, v]) => `<button type="button" aria-pressed="${k === st[key]}" data-k="${k}">${esc(typeof v === 'string' ? v : v.label)}</button>`).join('');
    $(sel).addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; st[key] = b.dataset.k; $(sel).querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); if (key === 'aspect') { sizeCanvas(); draw(); } });
  };
  function sizeCanvas() { const a = cfg.aspects[st.aspect]; canvas.width = a.w; canvas.height = a.h; }
  const field = (k) => $(`[data-f="${k}"]`).value.trim();

  // ---- draw: background (AI image or gradient) + text layout ----
  function wrapText(text, maxW, font) {
    ctx.font = font; const words = text.split(' '); const lines = []; let line = '';
    for (const w of words) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line); return lines;
  }
  function draw() {
    const W = canvas.width; const H = canvas.height; const accent = $('[data-accent]').value;
    if (st.bg) { const s = Math.max(W / st.bg.width, H / st.bg.height); ctx.drawImage(st.bg, (W - st.bg.width * s) / 2, (H - st.bg.height * s) / 2, st.bg.width * s, st.bg.height * s); }
    else { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#26241f'); g.addColorStop(1, '#1b1a18'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    // dark fade at the bottom so text is readable on any image
    const fade = ctx.createLinearGradient(0, H * 0.42, 0, H); fade.addColorStop(0, 'rgba(18,17,16,0)'); fade.addColorStop(1, 'rgba(18,17,16,.92)');
    ctx.fillStyle = fade; ctx.fillRect(0, 0, W, H);
    const pad = Math.round(W * 0.07); const big = Math.round(W * (st.aspect === 'banner' ? 0.075 : 0.105));
    // top-left tag
    ctx.font = `700 ${Math.round(W * 0.026)}px "JetBrains Mono", monospace`; ctx.fillStyle = accent; ctx.textBaseline = 'top';
    ctx.fillText((field('organiser') || 'Your club').toUpperCase(), pad, pad);
    // title
    const titleFont = `900 ${big}px Archivo, sans-serif`;
    const lines = wrapText(field('title') || 'Your event', W - pad * 2, titleFont).slice(0, 3);
    let y = H - pad - Math.round(W * 0.16) - lines.length * big * 1.02;
    ctx.fillStyle = '#f1ede4'; ctx.font = titleFont; ctx.textBaseline = 'alphabetic';
    for (const l of lines) { y += big * 1.02; ctx.fillText(l, pad, y); }
    // accent bar + details
    ctx.fillStyle = accent; ctx.fillRect(pad, y + big * 0.28, Math.round(W * 0.16), Math.max(4, Math.round(W * 0.008)));
    ctx.font = `600 ${Math.round(W * 0.038)}px Archivo, sans-serif`; ctx.fillStyle = '#f1ede4';
    ctx.fillText([field('date'), field('venue')].filter(Boolean).join('  ·  '), pad, y + big * 0.28 + Math.round(W * 0.075));
    // signature watermark
    // top-right, away from the image provider's watermark in the bottom corner
    ctx.font = `400 ${Math.round(W * 0.06)}px "Mrs Saint Delafield", cursive`; ctx.fillStyle = 'rgba(255,91,31,.95)'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText('Daksh', W - pad, pad * 0.7); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });

  async function generateBg() {
    $('[data-err]').textContent = ''; const go = $('[data-go]'); go.disabled = true; $('.pl-stage').classList.add('loading');
    const t0 = Date.now(); const tick = setInterval(() => { $('[data-wait]').textContent = `AI is painting… ${Math.round((Date.now() - t0) / 1000)} s`; }, 500);
    try {
      const r = await fetch('/api/poster/background', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ theme: $('[data-theme]').value, style: st.style, aspect: st.aspect, seed: $('[data-seed]').value }) });
      const data = await r.json();
      if (!r.ok) { const e = new Error(data.details ? Object.values(data.details).join(' · ') : data.error); e.retryAfter = data.retryAfter; throw e; }
      st.item = data; st.bg = await loadImg(data.url); draw();
      $('[data-tags]').innerHTML = [`<span class="tag ${data.provider === 'demo' ? 'warn' : 'ok'}">${esc(data.provider)}</span>`, `<span class="tag">seed ${data.seed}</span>`, `<span class="tag">${data.width}×${data.height}</span>`, `<span class="tag">${(data.ms / 1000).toFixed(1)} s</span>`].join('');
      $('[data-download]').disabled = false; loadGallery();
    } catch (e) {
      $('[data-err]').textContent = e.message;
      if (e.retryAfter) { let left = e.retryAfter; go.disabled = true; const cd = setInterval(() => { left -= 1; go.textContent = `Wait ${left} s`; if (left <= 0) { clearInterval(cd); go.disabled = false; go.textContent = '🎨 Generate poster'; } }, 1000); clearInterval(tick); $('[data-wait]').textContent = ''; $('.pl-stage').classList.remove('loading'); return; }
    } finally { clearInterval(tick); $('[data-wait]').textContent = ''; $('.pl-stage').classList.remove('loading'); if (!go.textContent.startsWith('Wait')) go.disabled = false; }
  }

  async function caption() {
    const b = $('[data-caption]'); b.disabled = true; $('[data-cap]').textContent = 'Writing…';
    try {
      const r = await fetch('/api/poster/caption', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: field('title'), date: field('date'), venue: field('venue'), organiser: field('organiser'), vibe: $('[data-theme]').value }) });
      const data = await r.json(); if (!r.ok) throw new Error(data.error);
      st.caption = data.text; $('[data-cap]').textContent = data.text; $('[data-copy]').disabled = false;
    } catch (e) { $('[data-cap]').textContent = `⚠️ ${e.message}`; } finally { b.disabled = false; }
  }

  async function loadGallery() {
    const { data } = await (await fetch('/api/poster/gallery')).json();
    $('[data-gallery]').innerHTML = data.map((g) => `<button data-g="${esc(g.url)}" data-aspect="${esc(g.aspect)}" title="${esc(g.theme)}"><img src="${esc(g.url)}" alt="${esc(g.theme)}" loading="lazy" /></button>`).join('') || '<p class="muted small">No backgrounds yet.</p>';
  }
  $('[data-gallery]').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    if (cfg.aspects[b.dataset.aspect]) { st.aspect = b.dataset.aspect; document.querySelectorAll('[data-aspects] button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.k === st.aspect)); sizeCanvas(); }
    st.bg = await loadImg(b.dataset.g); draw(); $('[data-download]').disabled = false;
  });

  $('[data-go]').addEventListener('click', generateBg);
  $('[data-redraw]').addEventListener('click', draw);
  document.querySelectorAll('[data-f], [data-accent]').forEach((i) => i.addEventListener('input', draw));
  $('[data-caption]').addEventListener('click', caption);
  $('[data-copy]').addEventListener('click', async (e) => { await navigator.clipboard.writeText(st.caption.replace(/\n\n\[Demo mode.*$/s, '')); e.target.textContent = 'Copied ✓'; setTimeout(() => { e.target.textContent = 'Copy caption'; }, 1500); });
  $('[data-download]').addEventListener('click', () => { const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = `${(field('title') || 'poster').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-posterlab.png`; a.click(); });
  $('[data-enhance]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { const r = await fetch('/api/poster/enhance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ theme: $('[data-theme]').value }) }); const d = await r.json(); if (r.ok) $('[data-theme]').value = d.text; else $('[data-err]').textContent = d.error; }
    finally { e.target.disabled = false; }
  });
  $('[data-ideas]').innerHTML = IDEAS.map((i) => `<button type="button">${esc(i)}</button>`).join('');
  $('[data-ideas]').addEventListener('click', (e) => { if (e.target.matches('button')) $('[data-theme]').value = e.target.textContent; });

  (async () => {
    cfg = await (await fetch('/api/poster/config')).json();
    const p = $('[data-provider]'); p.textContent = `Images: Pollinations${cfg.image.openai ? ' / OpenAI' : ''} · Text: ${cfg.text.demo ? 'demo' : cfg.text.model}`; p.classList.add('live');
    pills('[data-styles]', cfg.styles, 'style'); pills('[data-aspects]', cfg.aspects, 'aspect');
    sizeCanvas(); await document.fonts.ready; draw(); loadGallery();
  })();
})();
