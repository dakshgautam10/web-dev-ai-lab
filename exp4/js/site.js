// HackSprint '26 — shared navigation + newsletter for every page (Daksh Gautam, Exp 4)
import { validators, showError } from './validation.js';

const PAGES = [['index.html', 'Home'], ['tracks.html', 'Tracks'], ['schedule.html', 'Schedule'], ['register.html', 'Register']];

// build the same header on every page; highlight the current one with aria-current
const current = document.body.dataset.page;
const nav = document.createElement('header');
nav.className = 'hs-nav';
nav.innerHTML = `<div class="wrap" style="position:relative">
  <a class="hs-logo" href="index.html">Hack<span>Sprint</span> '26</a>
  <button class="hs-burger" aria-label="Open menu" aria-expanded="false" aria-controls="hs-links">☰</button>
  <ul class="hs-links" id="hs-links">${PAGES.map(([href, label]) =>
    `<li><a href="${href}"${href.startsWith(current) ? ' aria-current="page"' : ''}>${label}</a></li>`).join('')}</ul></div>`;
const bar = document.querySelector('.dk-bar');
if (bar) bar.after(nav); else document.body.prepend(nav);

const burger = nav.querySelector('.hs-burger'); const links = nav.querySelector('.hs-links');
const setOpen = (open) => { links.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); burger.textContent = open ? '✕' : '☰'; };
burger.addEventListener('click', () => setOpen(!links.classList.contains('open')));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

// newsletter in the footer of every page (re-uses the email validator)
const foot = document.querySelector('.dk-foot .wrap');
if (foot) {
  const form = document.createElement('form');
  form.className = 'hs-footer-nl'; form.noValidate = true;
  form.innerHTML = `<label class="sr-only" for="nl-email">Email for updates</label>
    <input id="nl-email" type="email" placeholder="Email for hackathon updates" aria-describedby="nl-msg" />
    <button class="btn btn-primary btn-sm">Notify me</button>`;
  const msg = document.createElement('p'); msg.id = 'nl-msg'; msg.className = 'err'; msg.style.width = '100%';
  foot.prepend(form); form.after(msg);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = form.querySelector('input'); const problem = validators.email(input.value);
    showError(input, msg, problem);
    if (!problem) { msg.style.color = 'var(--ok)'; msg.textContent = 'Subscribed — Daksh will send updates before the hackathon.'; form.reset(); }
    else msg.style.color = '';
  });
}
