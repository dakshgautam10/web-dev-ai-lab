# Exp 15 — wDigAI (complete AI-enabled full-stack app)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

The personal finance manager from Daksh's portfolio: income & expenses, monthly budgets and AI spending insights.

## Features
- Responsive single-page app (hash router, templates) under a strict Content-Security-Policy
- Express REST API: transactions CRUD, budgets (upsert per category per month), summary with MongoDB aggregation
- Auth: bcrypt + JWT (hardened code from Exp 6/14); every query is limited to the logged-in user (other users' ids → 404)
- AI insights with Gemini from the month's totals only (no notes or personal data), saved per user; 6 per 10 minutes
- 10 end-to-end tests (`npm test`); deployed on Render with MongoDB Atlas

## Run
`npm install` · `npm start` → http://localhost:4115 · `npm test`

## Demo accounts
| Email | Password |
|---|---|
| daksh@wdigai.test | Daksh@2026 |
