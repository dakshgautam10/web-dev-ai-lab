# Generates a short README.md for every experiment of Daksh Gautam's lab.  python scripts/make-readmes.py
import pathlib

R = pathlib.Path(__file__).resolve().parent.parent
H = "**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab"

DOCS = {
    'exp2': ("Exp 2 — TeamUp (Bootstrap landing page)", "A responsive landing page for a startup that matches students into hackathon teams.", [
        "Bootstrap 5.3 navbar (collapses below `lg`, Scrollspy), hero with a live team-match card and stats",
        "Features grid (3/2/1 columns), three pricing plans, stories carousel, FAQ accordion",
        "Sign-up modal with Bootstrap `.needs-validation`; the pricing button pre-selects the plan; success toast",
        "DAKSH.DEV dark theme by overriding Bootstrap CSS variables (`style.css`)"],
        "Open `index.html` (or the live portal).", None),
    'exp3': ("Exp 3 — BunkMeter (JavaScript & DOM)", "A subject-wise attendance tracker that tells you how many classes you can skip — or must attend — to stay above the minimum.", [
        "Add subjects with validation (no duplicates, attended ≤ held)",
        "One click listener on the list (event delegation) for Present / Absent / Delete; double-click a name to rename (contentEditable)",
        "Maths: can skip = ⌊attended / t − held⌋, must attend = ⌈(t·held − attended) / (1 − t)⌉",
        "Overall SVG ring, filters (All / Safe / In danger), live search (`/`), target slider 50–95 %, Undo (Ctrl+Z), log, localStorage"],
        "Open `index.html`.", None),
    'exp4': ("Exp 4 — HackSprint '26 (multi-page site, forms & validation)", "A four-page hackathon website: Home (countdown), Tracks, Schedule (tabs) and Register.", [
        "Shared header built by `js/site.js` on every page; current page marked with `aria-current`; hamburger below 760 px",
        "Team registration: dynamic member rows (team size 2–4), roll-number / email / mobile / GitHub-link checks, duplicate-roll detection",
        "Validate on blur, re-check live, error summary on submit, focus the first invalid field, success panel",
        "All rules are pure functions in `js/validation.js`; the footer newsletter reuses the email validator"],
        "Serve the folder (ES modules need http): `npx serve .` — or open it through the portal.", None),
    'exp5': ("Exp 5 — Lost & Found Desk (CRUD: Node.js + Express + MongoDB)", "A campus lost & found board — every button is a real HTTP request to the REST API.", [
        "`GET /api/items` (search, type, category, status, sort, page) · `GET /summary` (aggregation) · `GET /:id`",
        "`POST` 201 + Location · `PUT` full replace · `PATCH` (mark returned) · `DELETE` 204",
        "Validation errors → 400 with per-field details; bad id → 400; one central error handler (no stack traces)",
        "Front end: tabs, filters, cards, add/edit form (POST / PUT), two-click delete, HTTP request log"],
        "`npm install` then `npm start` → http://localhost:4105 (a local MongoDB starts by itself)", None),
    'exp6': ("Exp 6 — HostelFix (authentication & authorization)", "Students raise hostel complaints; the warden updates their status.", [
        "Register (students only — a role sent in the body is ignored) · login with bcrypt · JWT (HS256, 1 hour)",
        "`requireAuth` loads the user from MongoDB on every request; `requireRole('warden')` → 403",
        "Students see only their own complaints; the warden sees all complaints, stats, the students list and sets status + note",
        "UI: decoded JWT, session countdown, and an access-rule tester showing real 200 / 401 / 403 responses",
        "Hardened in Exp 14 (email length limit, timing-safe login, sign-up rate limit, CSP, 413) — see `[Exp14 FIX n]`"],
        "`npm install` then `npm start` → http://localhost:4106",
        "| Role | Email | Password |\n|---|---|---|\n| Student | daksh@hostelfix.test | Daksh@2026 |\n| Student | riya@hostelfix.test | Riya@2026 |\n| Warden | warden@hostelfix.test | Warden@2026 |"),
    'exp7': ("Exp 7 — EventHub API (REST + Postman + OpenAPI)", "A REST API for college club events with seat booking.", [
        "`/api/events` list (search, category, upcoming, free, maxFee, sort, page) with 400 for invalid query values",
        "CRUD + `POST /:id/register` (atomic seat booking → 409 when full, 410 when the event has started)",
        "OpenAPI 3.0.3 spec (`docs/openapi.js`) → Swagger UI at `/api-docs`, raw spec at `/api/openapi.json`",
        "Postman v2.1 collection (18 requests) built by `postman/build-collection.mjs`; Newman: 37 assertions, 0 failed"],
        "`npm install` · `npm start` → http://localhost:4107 · `npm run test:postman` (with the server running)", None),
    'exp8': ("Exp 8 — ResultDesk (Student Management · debugging & optimization)", "Students with subject marks and SGPA, debugged and optimized with AI help.", [
        "SGPA = Σ(grade points × credits) / Σ credits, recalculated on every save (`lib/grades.js`)",
        "Debugging: the buggy v1 (`debugging/students.v1.js`) passed 1/10 tests → fixed v2 passes 10/10 (+3 unit) — see `DEBUG_LOG.md`",
        "Optimization measured on 20,000 students: indexes up to 12.5× faster, aggregation 18× — see `OPTIMIZATION.md`",
        "Dashboard: stats, branch chart, toppers, filters, student marks card, add/edit with marks, live query plan"],
        "`npm install` · `npm start` → http://localhost:4108 · `npm test` · `npm run bench` · `DEBUG_V1=true npm start` also serves v1", None),
    'exp9': ("Exp 9 — CodeMentor AI (OpenAI / Gemini text generation)", "Paste code; get an explanation, a bug hunt, comments, tests, a translation or complexity analysis.", [
        "`lib/ai.js`: Gemini (`generateContent`) or OpenAI (`chat/completions`) with native fetch; the key stays on the server",
        "If a Gemini model is busy or rate-limited, the next model answers and the busy one is skipped for a while",
        "Six modes with their own system prompts; the level (beginner / placement) changes the prompt",
        "Validation (5–6000 characters), 12 requests/min/IP, safe Markdown rendering, demo mode without a key"],
        "`npm install` · copy `.env.example` to `.env` and add `GEMINI_API_KEY` (optional) · `npm start` → http://localhost:4109", None),
    'exp10': ("Exp 10 — Brew & Byte (AI chatbot for a business website)", "A FICTIONAL student café website with an AI chat assistant called Byte.", [
        "System prompt: answer only from the café facts (menu, prices, timings, Wi-Fi, delivery, offers); never invent",
        "Per-session memory (last 12 messages, 30-minute idle timeout) so follow-ups like \"and tea?\" work",
        "Rate limit 20 messages/min; demo mode answers by keywords from the same facts",
        "Floating chat widget: typing indicator, suggestion chips, reset, sessionStorage, full screen on phones"],
        "`npm install` · `.env` with `GEMINI_API_KEY` (optional) · `npm start` → http://localhost:4110", None),
    'exp11': ("Exp 11 — PitchCraft (AI content generation)", "Cover letters, recruiter cold emails, LinkedIn About, resume bullets, referral requests and thank-you emails.", [
        "Profile pre-filled from Daksh's portfolio (editable, saved in localStorage)",
        "A format guide per type + tone + length; rule: never invent facts — use placeholders like [metric]",
        "Refine (shorter / confident / formal / specific) with Undo; edit, copy, download .txt",
        "Validation and 15 requests/min/IP; demo templates without a key"],
        "`npm install` · `.env` with `GEMINI_API_KEY` (optional) · `npm start` → http://localhost:4111", None),
    'exp12': ("Exp 12 — PosterLab (AI image generation)", "Event posters: AI paints the background, the browser adds the text on a canvas, AI writes the caption.", [
        "Pollinations public text-to-image API (no key) or OpenAI Images; styles, sizes and an optional seed",
        "Free limit (1 image every 45 s) handled with a countdown — never pays, never hides the error",
        "Canvas overlay: club, title, date, venue, accent colour, Daksh signature → Download PNG",
        "Instagram caption + hashtags and prompt enhancement with Gemini (demo without a key); gallery of recent backgrounds"],
        "`npm install` · `npm start` → http://localhost:4112", None),
    'exp14': ("Exp 14 — QA report: testing, debugging, performance & security (HostelFix)", "Unit, API and security tests on Exp 6, run before and after AI-assisted fixes.", [
        "29 tests with node:test; each security test is a real attack labelled with its OWASP Top 10 category",
        "Before: 24/29 — five real problems (long email accepted, login timing leak, no sign-up limit, no CSP, 500 on a large body)",
        "After the fixes in Exp 6: 29/29, npm audit 0 vulnerabilities",
        "Lighthouse (desktop): performance 79 → 88, best practices 96 → 100 (gzip, caching, fonts loaded directly, favicon)",
        "`index.html` is the dashboard; raw results are in `results/`"],
        "`npm install` · `npm test` · `npm run qa:after` (needs Chrome for Lighthouse)", None),
    'exp15': ("Exp 15 — wDigAI (complete AI-enabled full-stack app)", "The personal finance manager from Daksh's portfolio: income & expenses, monthly budgets and AI spending insights.", [
        "Responsive single-page app (hash router, templates) under a strict Content-Security-Policy",
        "Express REST API: transactions CRUD, budgets (upsert per category per month), summary with MongoDB aggregation",
        "Auth: bcrypt + JWT (hardened code from Exp 6/14); every query is limited to the logged-in user (other users' ids → 404)",
        "AI insights with Gemini from the month's totals only (no notes or personal data), saved per user; 6 per 10 minutes",
        "10 end-to-end tests (`npm test`); deployed on Render with MongoDB Atlas"],
        "`npm install` · `npm start` → http://localhost:4115 · `npm test`",
        "| Email | Password |\n|---|---|\n| daksh@wdigai.test | Daksh@2026 |"),
}

for d, (title, intro, feats, run, demo) in DOCS.items():
    md = f"# {title}\n\n{H}\n\n{intro}\n\n## Features\n" + "\n".join(f"- {f}" for f in feats) + f"\n\n## Run\n{run}\n"
    if demo:
        md += f"\n## Demo accounts\n{demo}\n"
    (R / d / 'README.md').write_text(md, encoding='utf-8')
print('README files:', len(DOCS))
