// Daksh Gautam — shared brand for every experiment page.
// Usage: <body data-exp="5" data-exp-title="CRUD App · Lost & Found Desk"> … <script src="brand.js"></script>
// Injects the sticky name bar at the top and the signature footer at the bottom.
(function () {
  const b = document.body;
  const n = b.dataset.exp; const t = b.dataset.expTitle || '';
  const bar = document.createElement('div');
  bar.className = 'dk-bar';
  bar.innerHTML = `<div class="wrap"><span><span class="dot"></span><b>Daksh Gautam</b> · B.Tech CSE, JECRC University</span>` +
    `<span class="exp">Experiment ${n} · ${t}</span></div>`;
  b.prepend(bar);
  if (!b.dataset.noFoot) {
    const f = document.createElement('footer');
    f.className = 'dk-foot';
    f.innerHTML = `<div class="wrap"><span>Designed &amp; built by <b>Daksh Gautam</b> · Web Development using AI Lab · Exp ${n}</span>` +
      `<span class="dk-sign" aria-hidden="true">Daksh</span></div>`;
    b.append(f);
  }
  // a small hello for anyone who opens DevTools
  console.log('%cDAKSH.DEV', 'font:900 18px Archivo,sans-serif;color:#ff5b1f', `\nExperiment ${n} — built by Daksh Gautam`);
})();
