# Exp 7 — EventHub API (REST + Postman + OpenAPI)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

A REST API for college club events with seat booking.

## Features
- `/api/events` list (search, category, upcoming, free, maxFee, sort, page) with 400 for invalid query values
- CRUD + `POST /:id/register` (atomic seat booking → 409 when full, 410 when the event has started)
- OpenAPI 3.0.3 spec (`docs/openapi.js`) → Swagger UI at `/api-docs`, raw spec at `/api/openapi.json`
- Postman v2.1 collection (18 requests) built by `postman/build-collection.mjs`; Newman: 37 assertions, 0 failed

## Run
`npm install` · `npm start` → http://localhost:4107 · `npm run test:postman` (with the server running)
