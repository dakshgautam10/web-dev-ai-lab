# Exp 5 — Lost & Found Desk (CRUD: Node.js + Express + MongoDB)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

A campus lost & found board — every button is a real HTTP request to the REST API.

## Features
- `GET /api/items` (search, type, category, status, sort, page) · `GET /summary` (aggregation) · `GET /:id`
- `POST` 201 + Location · `PUT` full replace · `PATCH` (mark returned) · `DELETE` 204
- Validation errors → 400 with per-field details; bad id → 400; one central error handler (no stack traces)
- Front end: tabs, filters, cards, add/edit form (POST / PUT), two-click delete, HTTP request log

## Run
`npm install` then `npm start` → http://localhost:4105 (a local MongoDB starts by itself)
