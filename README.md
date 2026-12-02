# Web Development using AI — Lab (2026-27)

**Daksh Gautam** · B.Tech CSE, JECRC University · [DAKSH.DEV portfolio](https://portfolio1-green-kappa.vercel.app/)

All 15 lab experiments in one repository. Every page shows a name bar with my name and the
experiment number, in the same charcoal + orange style as my portfolio.

**Lab portal — all 15 experiments in one place:** `https://daksh-webdev-lab.vercel.app` *(after deployment)*

## Experiments

| # | Experiment | App | Stack | Run locally |
|---|---|---|---|---|
| 1 | Responsive portfolio | DAKSH.DEV | — | [live site](https://portfolio1-green-kappa.vercel.app/) |
| 2 | Bootstrap landing page | TeamUp | Bootstrap 5.3 | open `exp2/index.html` |
| 3 | JavaScript & DOM | BunkMeter | Vanilla JS | open `exp3/index.html` |
| 4 | Multi-page site, forms, validation | HackSprint '26 | HTML · CSS · JS modules | serve `exp4/` |
| 5 | CRUD app | Lost & Found Desk | Express · MongoDB | `cd exp5; npm i; npm start` → :4105 |
| 6 | Authentication & roles | HostelFix | Express · MongoDB · bcrypt · JWT | `cd exp6; npm i; npm start` → :4106 |
| 7 | REST API + Postman + OpenAPI | EventHub API | Express · Swagger · Newman | `cd exp7; npm i; npm start` → :4107 |
| 8 | Student Management · debugging & optimization | ResultDesk | Express · MongoDB · node:test | `cd exp8; npm i; npm start` → :4108 |
| 9 | AI text generation | CodeMentor AI | Gemini / OpenAI | `cd exp9; npm i; npm start` → :4109 |
| 10 | AI chatbot | Brew & Byte (fictional café) | Gemini / OpenAI | `cd exp10; npm i; npm start` → :4110 |
| 11 | AI content generation | PitchCraft | Gemini / OpenAI | `cd exp11; npm i; npm start` → :4111 |
| 12 | AI image generation | PosterLab | Pollinations · Gemini · Canvas | `cd exp12; npm i; npm start` → :4112 |
| 13 | Deployment & version control | this repo | Git · GitHub Actions · Vercel · Render | see `exp13/DEPLOYMENT.md` |
| 14 | Testing, security & performance | QA report on HostelFix | node:test · OWASP · Lighthouse | `cd exp14; npm i; npm test` |
| 15 | Complete AI full-stack app | wDigAI | SPA · Express · MongoDB Atlas · JWT · Gemini | `cd exp15; npm i; npm start` → :4115 |

Every experiment folder has its own `README.md`. AI apps run in **demo mode** without a key; copy
`.env.example` to `.env` and add `GEMINI_API_KEY` for real AI. MongoDB apps start a local MongoDB
automatically when `MONGODB_URI` is not set.

## Repository layout

- `shared/` — DAKSH.DEV brand (name bar, footer, colours, Markdown renderer, DB and AI helpers); `node scripts/sync-shared.mjs` copies it into every app
- `portal/` — the lab portal (cards, thumbnails, live server status); `node scripts/build-static.mjs` builds `dist/` for Vercel
- `render.yaml` — Render Blueprint for the 9 server apps · `.github/workflows/ci.yml` — CI on every push

## Version control

- `main` is the release branch; Conventional Commits (`feat:`, `fix:`, `docs:`, `ci:`); release tag `v1.0.0`
- Secrets (`.env`), local databases (`.data/`), generated images and `node_modules/` are never committed
