// TeamUp — small Bootstrap glue: pre-select the plan, validate the form, show a toast.
const modal = document.getElementById('joinModal');
const form = document.getElementById('joinForm');
const plan = document.getElementById('jPlan');

// the button that opened the modal decides the plan (Solo / Squad / Campus)
modal.addEventListener('show.bs.modal', (e) => {
  const p = e.relatedTarget?.dataset.plan;
  if (p) plan.value = p;
  form.classList.remove('was-validated');
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!form.checkValidity()) { form.classList.add('was-validated'); form.querySelector(':invalid')?.focus(); return; }
  const name = document.getElementById('jName').value.trim().split(' ')[0];
  document.getElementById('joinToastText').textContent = `Welcome, ${name}! Daksh's matcher is finding your ${plan.value} team.`;
  bootstrap.Modal.getInstance(modal).hide();
  bootstrap.Toast.getOrCreateInstance(document.getElementById('joinToast')).show();
  form.reset(); form.classList.remove('was-validated');
});
