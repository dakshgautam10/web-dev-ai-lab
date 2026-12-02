# Exp 6 — HostelFix (authentication & authorization)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

Students raise hostel complaints; the warden updates their status.

## Features
- Register (students only — a role sent in the body is ignored) · login with bcrypt · JWT (HS256, 1 hour)
- `requireAuth` loads the user from MongoDB on every request; `requireRole('warden')` → 403
- Students see only their own complaints; the warden sees all complaints, stats, the students list and sets status + note
- UI: decoded JWT, session countdown, and an access-rule tester showing real 200 / 401 / 403 responses
- Hardened in Exp 14 (email length limit, timing-safe login, sign-up rate limit, CSP, 413) — see `[Exp14 FIX n]`

## Run
`npm install` then `npm start` → http://localhost:4106

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Student | daksh@hostelfix.test | Daksh@2026 |
| Student | riya@hostelfix.test | Riya@2026 |
| Warden | warden@hostelfix.test | Warden@2026 |
