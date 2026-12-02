# Exp 4 — HackSprint '26 (multi-page site, forms & validation)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

A four-page hackathon website: Home (countdown), Tracks, Schedule (tabs) and Register.

## Features
- Shared header built by `js/site.js` on every page; current page marked with `aria-current`; hamburger below 760 px
- Team registration: dynamic member rows (team size 2–4), roll-number / email / mobile / GitHub-link checks, duplicate-roll detection
- Validate on blur, re-check live, error summary on submit, focus the first invalid field, success panel
- All rules are pure functions in `js/validation.js`; the footer newsletter reuses the email validator

## Run
Serve the folder (ES modules need http): `npx serve .` — or open it through the portal.
