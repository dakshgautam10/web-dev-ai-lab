# Exp 14 — QA report: testing, debugging, performance & security (HostelFix)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

Unit, API and security tests on Exp 6, run before and after AI-assisted fixes.

## Features
- 29 tests with node:test; each security test is a real attack labelled with its OWASP Top 10 category
- Before: 24/29 — five real problems (long email accepted, login timing leak, no sign-up limit, no CSP, 500 on a large body)
- After the fixes in Exp 6: 29/29, npm audit 0 vulnerabilities
- Lighthouse (desktop): performance 79 → 88, best practices 96 → 100 (gzip, caching, fonts loaded directly, favicon)
- `index.html` is the dashboard; raw results are in `results/`

## Run
`npm install` · `npm test` · `npm run qa:after` (needs Chrome for Lighthouse)
