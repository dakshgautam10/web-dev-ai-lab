# ResultDesk benchmark (Daksh Gautam)

Measured on 2/12/2026, 9:51:23 am · 20,000 students · median of 15 runs · Node v24.15.0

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
