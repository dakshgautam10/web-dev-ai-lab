// Adds Daksh Gautam's name bar on top of the Swagger UI page
document.addEventListener('DOMContentLoaded', () => {
  const bar = document.createElement('div');
  bar.className = 'dk-bar';
  bar.innerHTML = '<div class="wrap" style="width:min(100% - 32px,1160px);margin:auto;display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 16px;padding:9px 0"><span><span class="dot"></span><b>Daksh Gautam</b> · B.Tech CSE, JECRC University</span><span class="exp">Experiment 7 · EventHub API documentation</span></div>';
  document.body.prepend(bar);
});
