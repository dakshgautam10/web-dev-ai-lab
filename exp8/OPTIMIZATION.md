# Exp 8 — Optimization (AI-assisted)

Daksh Gautam · B.Tech CSE, JECRC University

After debugging, the AI assistant was asked: *"review these queries for MongoDB performance, suggest
indexes for the real queries, and replace any work done in Node.js that MongoDB can do"*. Every
suggestion was **measured** with `npm run bench` — 20,000 students in a temporary MongoDB, median of
15 runs, and `explain('executionStats')` to see how MongoDB ran each query.

Measured on 2/12/2026, 9:51:23 am · 20,000 students.

| Optimization | Query | Before | After | Result |
|---|---|---|---|---|
| OPT 1 — index | Top 5 CSE students by SGPA | 15.34 ms · SORT→COLLSCAN · 20,000 docs | 1.23 ms · LIMIT→FETCH→IXSCAN · 5 docs | **12.5× faster** |
| OPT 1 — index | Find one student by roll number | 10.62 ms · LIMIT→COLLSCAN · 16,201 docs | 0.85 ms · EXPRESS_IXSCAN · 1 docs | **12.5× faster** |
| OPT 1 — index | Students with a backlog, lowest SGPA first (20) | 14.93 ms · SORT→COLLSCAN · 20,000 docs | 1.4 ms · LIMIT→FETCH→IXSCAN · 20 docs | **10.7× faster** |
| OPT 1 — index | Semester 5 IT class list (20) | 1.44 ms · LIMIT→COLLSCAN · 197 docs | 1.66 ms · LIMIT→FETCH→IXSCAN · 20 docs | **0.9×** |
| OPT 2 — .lean() | Read 1,000 students (read-only list) | 19.98 ms · Mongoose documents | 13.6 ms · plain objects | **1.5× faster** |
| OPT 3 — projection | Read 1,000 students, list columns only | 13.7 ms · all fields incl. marks | 5.9 ms · 5 fields | **2.3× faster** |
| OPT 4 — Promise.all | Page of results + total count | 11.3 ms · one after the other | 10.3 ms · in parallel | **1.1× faster** |
| OPT 5 — aggregation | Branch-wise count + average SGPA (20,000 students) | 294.05 ms · load all into Node.js | 16.36 ms · $group in MongoDB | **18.0× faster** |

"docs" = documents MongoDB examined. COLLSCAN = full collection scan, IXSCAN = index scan.

## What each optimization does

- **OPT 1 — indexes** (`models/Student.js`): `rollNo` and `email` (unique — they also block duplicates),
  `{ branch, sgpa: -1 }` for toppers, `{ backlog, sgpa }` for students with backlogs and
  `{ semester, branch }` for class lists. With the right index MongoDB reads 5–20 documents instead of 20,000.
  *Honest note:* the semester class-list query was not faster — about 1 in 10 students match, so the full
  scan already stops after ~200 documents. The index still cuts documents examined from 197 to 20, which
  matters as the collection grows.
- **OPT 2 — `.lean()`**: read-only lists return plain objects instead of full Mongoose documents.
- **OPT 3 — projection**: the list asks only for the columns it shows; the `marks` array is not sent.
- **OPT 4 — `Promise.all`**: the page of results and the total count run at the same time.
- **OPT 5 — aggregation**: `/stats` uses `$group` inside MongoDB instead of loading every student into
  Node.js — 18× faster and it uses almost no server memory.

The `/api/students/diagnostics` endpoint (and the "Query plan" card in the UI) shows the live plan
for the current filters.
