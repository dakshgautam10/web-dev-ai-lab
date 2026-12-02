// Countdown to the (fictional) HackSprint '26 start time
const start = new Date('2027-02-20T09:00:00+05:30').getTime();
const pad = (n) => String(Math.max(0, n)).padStart(2, '0');
function tick() {
  const s = Math.max(0, Math.floor((start - Date.now()) / 1000));
  document.querySelector('[data-d]').textContent = pad(Math.floor(s / 86400));
  document.querySelector('[data-h]').textContent = pad(Math.floor(s / 3600) % 24);
  document.querySelector('[data-m]').textContent = pad(Math.floor(s / 60) % 60);
  document.querySelector('[data-s]').textContent = pad(s % 60);
}
tick();
setInterval(tick, 1000);
