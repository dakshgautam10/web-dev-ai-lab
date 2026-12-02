# Exp 8 — AI-assisted debugging log

Daksh Gautam · B.Tech CSE, JECRC University

The first version of the API (`debugging/students.v1.js`, mounted at `/api/v1/students` when
`DEBUG_V1=true`) was written quickly. An API test suite (`tests/api.test.mjs`, node:test) was then
written — one test per expected behaviour — and run against it: **1 of 10 tests passed**
(`debugging/v1-test-results.txt`). Each failure was given to the AI assistant with the request:
*"explain the root cause in one or two sentences and give the smallest fix"*. The fixed version is
`routes/students.js` (`/api/students`): **10/10 API tests + 3 unit tests pass**
(`debugging/v2-test-results.txt`).

| # | Symptom (test that failed) | Root cause | Fix (tag in code) |
|---|---|---|---|
| 1 | SGPA for 93 + 45 marks was 6.9 instead of 9.00 | v1 averaged total marks ÷ 10 and ignored credits and grade points | `lib/grades.js`: grade points × credits ÷ total credits, run in a `pre('save')` hook |
| 2 | `GET /abc123` → 500 with a CastError stack | an invalid ObjectId reached MongoDB | `validId` middleware → 400 JSON |
| 3 | duplicate roll number → 500 "E11000 duplicate key" | the unique-index error was not translated | central error handler: `code 11000` → 409 with the field name |
| 4 | `?search=([` → 500 "Invalid regular expression" | user text was used directly in `new RegExp()` | escape special characters first |
| 5 | `GET /stats` → 500 CastError for "stats" | `/:id` was declared before `/stats`, so "stats" was treated as an id | declare static routes (`/stats`, `/toppers`, `/diagnostics`) before `/:id` |
| 6 | `?limit=100000` accepted; any field in `?sort=` | no limit cap, sort taken from user input | cap limit at 50, whitelist sort keys |
| 7 | page 1 returned records 4–6 | `skip(page * limit)` | `skip((page − 1) * limit)` |
| 8 | `PATCH { internal: 45 }` saved | `findByIdAndUpdate` skips validators and the SGPA hook | update through `.save()` so validation and SGPA always run |

Also fixed while reviewing: missing ids now return 404 (v1 returned `null` with 200), and error
responses never include stack traces in normal mode.
