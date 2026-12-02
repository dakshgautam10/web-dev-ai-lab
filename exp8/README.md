# Exp 8 — ResultDesk (Student Management · debugging & optimization)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

Students with subject marks and SGPA, debugged and optimized with AI help.

## Features
- SGPA = Σ(grade points × credits) / Σ credits, recalculated on every save (`lib/grades.js`)
- Debugging: the buggy v1 (`debugging/students.v1.js`) passed 1/10 tests → fixed v2 passes 10/10 (+3 unit) — see `DEBUG_LOG.md`
- Optimization measured on 20,000 students: indexes up to 12.5× faster, aggregation 18× — see `OPTIMIZATION.md`
- Dashboard: stats, branch chart, toppers, filters, student marks card, add/edit with marks, live query plan

## Run
`npm install` · `npm start` → http://localhost:4108 · `npm test` · `npm run bench` · `DEBUG_V1=true npm start` also serves v1
