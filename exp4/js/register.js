// Team registration form: dynamic member rows, validate on blur, live re-check, summary on submit.
import { validators, showError } from './validation.js';

const form = document.querySelector('[data-form]');
const summary = document.querySelector('[data-summary]');
const membersBox = document.querySelector('[data-members]');
const TRACKS = { ai: 'AI for Campus', fintech: 'Student FinTech', health: 'Health & Wellbeing', open: 'Open Innovation' };

// ----- member rows follow the chosen team size (size − 1 rows) -----
function renderMembers() {
  const size = Number(form.size.value);
  const keep = [...membersBox.querySelectorAll('.member')].map((m) => [...m.querySelectorAll('input')].map((i) => i.value));
  membersBox.querySelectorAll('.member').forEach((m) => m.remove());
  for (let i = 1; i < size; i++) {
    const div = document.createElement('div');
    div.className = 'member';
    div.innerHTML = `<h4>Member ${i + 1}</h4><div class="row-2">
      <div class="field"><label for="m${i}-name">Name</label><input id="m${i}-name" data-v="name" aria-describedby="m${i}-name-err" /><p class="err" id="m${i}-name-err"></p></div>
      <div class="field"><label for="m${i}-roll">Roll number</label><input id="m${i}-roll" data-v="roll" placeholder="23BCON1234" aria-describedby="m${i}-roll-err" /><p class="err" id="m${i}-roll-err"></p></div></div>`;
    const prev = keep[i - 1];
    if (prev) div.querySelectorAll('input').forEach((inp, k) => { inp.value = prev[k] || ''; });
    membersBox.appendChild(div);
  }
}
form.addEventListener('change', (e) => { if (e.target.name === 'size') renderMembers(); });
renderMembers();

// pre-select the track from tracks.html?track=…
const fromUrl = new URLSearchParams(location.search).get('track');
if (fromUrl && TRACKS[fromUrl]) form.track.value = fromUrl;

// ----- validation helpers -----
const errEl = (input) => document.getElementById(input.getAttribute('aria-describedby'));
function check(input) {
  const rule = validators[input.dataset.v];
  const message = input.type === 'checkbox' ? rule(input.checked) : rule(input.value);
  showError(input, errEl(input), message);
  return message;
}
function duplicateRolls() {
  const rolls = [...form.querySelectorAll('[data-v="roll"]')];
  const seen = new Map(); let dup = '';
  rolls.forEach((r) => { const v = r.value.trim().toUpperCase(); if (!v || validators.roll(v)) return; if (seen.has(v)) { dup = v; showError(r, errEl(r), 'Same roll number as another member.'); } seen.set(v, r); });
  return dup;
}

// validate when the user leaves a field; once it has an error, re-check on every keystroke
form.addEventListener('focusout', (e) => { if (e.target.dataset?.v) check(e.target); });
form.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'abstract') document.querySelector('[data-count]').textContent = `${t.value.trim().length}/500`;
  if (t.dataset?.v && t.getAttribute('aria-invalid') === 'true') check(t);
});
form.addEventListener('change', (e) => { if (e.target.type === 'checkbox' || e.target.tagName === 'SELECT') check(e.target); });

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const fields = [...form.querySelectorAll('[data-v]')];
  const problems = fields.map((f) => [f, check(f)]).filter(([, m]) => m);
  if (duplicateRolls()) problems.push([form.querySelector('[aria-invalid="true"][data-v="roll"]'), 'Duplicate roll number']);
  if (problems.length) {
    summary.hidden = false;
    summary.innerHTML = `<strong>Please fix ${problems.length} field${problems.length > 1 ? 's' : ''}:</strong><ul>${problems.map(([f, m]) =>
      `<li><a href="#${f.id}">${f.labels?.[0]?.textContent.replace(/\(.*\)|\d+\/500/g, '').trim() || f.id}</a> — ${m}</li>`).join('')}</ul>`;
    summary.focus();
    problems[0][0].focus();
    return;
  }
  summary.hidden = true;
  // success: hide the form, show what was submitted
  const data = new FormData(form);
  const members = [...membersBox.querySelectorAll('.member')].map((m) => `${m.querySelector('[id$="-name"]').value.trim()} (${m.querySelector('[id$="-roll"]').value.trim().toUpperCase()})`);
  const rows = [
    ['Team', data.get('teamName')], ['Track', TRACKS[data.get('track')]], ['Size', data.get('size')],
    ['Leader', `${data.get('leadName')} (${data.get('leadRoll').toUpperCase()})`], ['Email', data.get('email')], ['Mobile', data.get('phone')],
    ['Members', members.join(', ')], ['GitHub', data.get('github') || '—'],
  ];
  const dl = document.querySelector('[data-summary-list]'); dl.replaceChildren();
  rows.forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); });
  form.hidden = true;
  const ok = document.querySelector('[data-success]'); ok.hidden = false; ok.focus();
});

document.querySelector('[data-again]').addEventListener('click', () => {
  form.reset(); renderMembers(); form.querySelectorAll('[aria-invalid]').forEach((i) => showError(i, errEl(i), ''));
  document.querySelector('[data-count]').textContent = '0/500';
  document.querySelector('[data-success]').hidden = true; form.hidden = false; form.teamName.focus();
});
