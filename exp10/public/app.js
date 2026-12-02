// Brew & Byte — café page + floating chat widget
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'bb-chat-daksh';
  let state = (() => { try { return JSON.parse(sessionStorage.getItem(KEY)) || { sessionId: null, msgs: [] }; } catch { return { sessionId: null, msgs: [] }; } })();
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } };

  // ---- page content from the same facts the bot uses ----
  fetch('/api/cafe').then((r) => r.json()).then((c) => {
    $('[data-info]').innerHTML = [['🕘 Hours', Object.entries(c.hours).map(([d, h]) => `${d}: ${h}`).join('<br>')], ['📶 Wi-Fi', esc(c.wifi)], ['🛵 Hostel delivery', esc(c.delivery)], ['💳 Payment', esc(c.payment)]]
      .map(([t, p]) => `<div class="card"><b>${t}</b><p>${p}</p></div>`).join('');
    const cats = [...new Set(c.menu.map((m) => m.cat))];
    $('[data-menu]').innerHTML = cats.map((cat) => `<div class="bb-cat"><h3>${esc(cat)}</h3><ul>${c.menu.filter((m) => m.cat === cat).map((m) => `<li><span>${esc(m.item)}${m.veg ? '' : '<span class="nv">● non-veg</span>'}</span><span class="p">₹${m.price}</span></li>`).join('')}</ul></div>`).join('');
    $('[data-offers]').innerHTML = c.offers.map((o) => `<li>🎉 ${esc(o)}</li>`).join('');
  });

  // ---- chat ----
  const chat = $('[data-chat]'); const log = $('[data-log]'); const input = $('[data-input]');
  const time = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  function bubble(m) {
    const d = document.createElement('div'); d.className = `msg ${m.role === 'user' ? 'me' : 'bot'}`;
    d.innerHTML = `${m.role === 'user' ? esc(m.text) : `<div class="md">${window.renderMd(m.text)}</div>`}<time>${m.time}</time>`;
    log.append(d); log.scrollTop = log.scrollHeight;
  }
  function renderAll() { log.replaceChildren(); if (!state.msgs.length) state.msgs.push({ role: 'bot', text: "Hey! I'm **Byte** ☕ — ask me about the menu, timings, offers, Wi-Fi or hostel delivery.", time: time() }); state.msgs.forEach(bubble); }
  const open = (on) => { chat.hidden = !on; $('[data-unread]').hidden = true; if (on) { renderAll(); input.focus(); } };
  $('[data-launch]').addEventListener('click', () => open(chat.hidden));
  $('[data-open-chat]').addEventListener('click', () => open(true));
  $('[data-close]').addEventListener('click', () => open(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !chat.hidden) open(false); });
  $('[data-reset]').addEventListener('click', async () => { if (state.sessionId) fetch(`/api/chat/${state.sessionId}`, { method: 'DELETE' }); state = { sessionId: null, msgs: [] }; save(); renderAll(); });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = `${input.scrollHeight}px`; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('[data-form]').requestSubmit(); } });

  async function send(text) {
    text = text.trim(); if (!text) return;
    const me = { role: 'user', text, time: time() }; state.msgs.push(me); bubble(me); input.value = ''; input.style.height = 'auto';
    const typing = document.createElement('div'); typing.className = 'msg bot typing'; typing.innerHTML = '<i></i><i></i><i></i>'; log.append(typing); log.scrollTop = log.scrollHeight;
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text, sessionId: state.sessionId }) });
      const data = await r.json(); if (data.sessionId) state.sessionId = data.sessionId;
      const bot = { role: 'bot', text: r.ok ? data.reply : `⚠️ ${data.error}`, time: time() };
      state.msgs.push(bot); typing.remove(); bubble(bot);
    } catch { typing.remove(); bubble({ role: 'bot', text: '⚠️ Could not reach the server.', time: time() }); }
    save();
  }
  $('[data-form]').addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });

  fetch('/api/chat/config').then((r) => r.json()).then((c) => {
    $('[data-status]').textContent = c.demo ? '● demo mode (no API key)' : `● online · ${c.model}`;
    $('[data-chips]').innerHTML = c.suggestions.map((s) => `<button type="button">${esc(s)}</button>`).join('');
    $('[data-chips]').addEventListener('click', (e) => { if (e.target.matches('button')) send(e.target.textContent); });
  });
})();
