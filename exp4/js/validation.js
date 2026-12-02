// Pure validator functions: each returns '' when the value is valid, otherwise a message.
// Shared by the registration form and the newsletter box on every page.
export const validators = {
  teamName: (v) => {
    v = v.trim();
    if (!v) return 'Give your team a name.';
    if (v.length < 3 || v.length > 30) return 'Team name must be 3–30 characters.';
    if (!/^[\w .'-]+$/.test(v)) return 'Use letters, numbers, spaces, . \' - or _ only.';
    return '';
  },
  name: (v) => {
    v = v.trim();
    if (!v) return 'Name is required.';
    if (!/^[A-Za-z][A-Za-z .'-]{1,49}$/.test(v)) return 'Use letters only (2–50 characters).';
    return '';
  },
  roll: (v) => (/^\d{2}[A-Z]{3,5}\d{3,4}$/.test(v.trim().toUpperCase()) ? '' : 'Roll number looks like 23BCON1234.'),
  email: (v) => {
    v = v.trim();
    if (!v) return 'Email is required.';
    if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email address.';
    return '';
  },
  phone: (v) => (/^[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '').replace(/^\+?91/, '')) ? '' : 'Enter a 10-digit Indian mobile number.'),
  select: (v) => (v ? '' : 'Please choose an option.'),
  url: (v) => {
    v = v.trim();
    if (!v) return ''; // optional
    try { const u = new URL(v); return /^https?:$/.test(u.protocol) && /github\.com$/.test(u.hostname) ? '' : 'Use a github.com link.'; }
    catch { return 'Enter a full link, e.g. https://github.com/your-team'; }
  },
  abstract: (v) => {
    const n = v.trim().length;
    if (n < 50) return `Describe your idea in at least 50 characters (${n}/50).`;
    if (n > 500) return `Keep it under 500 characters (${n}/500).`;
    return '';
  },
  checked: (checked) => (checked ? '' : 'You must accept the rules to register.'),
};

// show/hide an error under a field and wire up ARIA
export function showError(input, msgEl, message) {
  msgEl.textContent = message;
  input.classList.toggle('invalid', Boolean(message));
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
}
