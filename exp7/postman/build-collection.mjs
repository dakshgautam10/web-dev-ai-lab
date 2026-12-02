// Generates the Postman v2.1 collection + environment for EventHub (Exp 7, Daksh Gautam).
// Run:  npm run postman:build   then   npm run test:postman  (server must be running)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

function item(name, method, urlPath, { body, tests = [], prerequest = [] } = {}) {
  const [p, qs = ''] = urlPath.split('?');
  const request = {
    method,
    header: body ? [{ key: 'Content-Type', value: 'application/json' }] : [],
    url: { raw: `{{baseUrl}}${urlPath}`, host: ['{{baseUrl}}'], path: p.split('/').filter(Boolean), ...(qs ? { query: qs.split('&').map((kv) => { const [key, value] = kv.split('='); return { key, value }; }) } : {}) },
  };
  if (body) request.body = { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } };
  const event = [];
  if (prerequest.length) event.push({ listen: 'prerequest', script: { type: 'text/javascript', exec: prerequest } });
  if (tests.length) event.push({ listen: 'test', script: { type: 'text/javascript', exec: tests } });
  return { name, event, request, response: [] };
}
const status = (c) => `pm.test("status is ${c}", () => pm.response.to.have.status(${c}));`;
const json = 'pm.test("response is JSON", () => pm.response.to.be.json);';

const future = '2027-03-10T10:00:00.000Z';
const newEvent = { title: 'Postman workshop {{runId}}', club: 'Coding Circle', category: 'Workshop', venue: 'Lab block B · 204', startsAt: future, seats: 2, fee: 0, tags: ['api', 'testing'] };

const collection = {
  info: {
    name: 'EventHub API — Exp 7 (Daksh Gautam)',
    description: 'Postman tests for the EventHub REST API. Web Development using AI Lab, Experiment 7 — Daksh Gautam, B.Tech CSE, JECRC University.\nRun top to bottom: "Create event" saves {{eventId}} for later requests.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  event: [{ listen: 'prerequest', script: { type: 'text/javascript', exec: ['if (!pm.collectionVariables.get("runId")) pm.collectionVariables.set("runId", Date.now().toString(36));'] } }],
  variable: [{ key: 'runId', value: '' }],
  item: [
    { name: '1. Health', item: [item('Health check', 'GET', '/api/health', { tests: [status(200), json, 'pm.test("db connected", () => pm.expect(pm.response.json().db).to.eql("connected"));', 'pm.test("author is Daksh Gautam", () => pm.expect(pm.response.json().author).to.eql("Daksh Gautam"));'] })] },
    { name: '2. Read', item: [
      item('List events', 'GET', '/api/events?limit=5', { tests: [status(200), json, 'const b = pm.response.json();', 'pm.test("has data + meta", () => { pm.expect(b.data).to.be.an("array"); pm.expect(b.meta).to.include.keys("page","limit","total","pages"); });', 'pm.test("limit respected", () => pm.expect(b.data.length).to.be.at.most(5));'] }),
      item('Invalid limit → 400', 'GET', '/api/events?limit=500', { tests: [status(400), 'pm.test("explains limit", () => pm.expect(pm.response.json().details).to.have.property("limit"));'] }),
      item('Free events only', 'GET', '/api/events?free=true', { tests: [status(200), 'pm.test("every event is free", () => pm.response.json().data.forEach((e) => pm.expect(e.fee).to.eql(0)));'] }),
      item('Sort by fee', 'GET', '/api/events?sort=fee&limit=50', { tests: [status(200), 'const fees = pm.response.json().data.map((e) => e.fee);', 'pm.test("fees ascending", () => pm.expect(fees).to.eql([...fees].sort((a, b) => a - b)));'] }),
      item('Search "git"', 'GET', '/api/events?search=git', { tests: [status(200), 'pm.test("matches title, club or tag", () => pm.response.json().data.forEach((e) => pm.expect((e.title + e.club + e.tags.join()).toLowerCase()).to.include("git")));'] }),
    ] },
    { name: '3. Create', item: [
      item('Create event', 'POST', '/api/events', { body: newEvent, tests: [status(201), 'pm.test("Location header", () => pm.expect(pm.response.headers.get("Location")).to.match(/\\/api\\/events\\/[a-f0-9]{24}$/));', 'const e = pm.response.json(); pm.collectionVariables.set("eventId", e._id);', 'pm.test("starts with 0 registered", () => { pm.expect(e.registered).to.eql(0); pm.expect(e.seatsLeft).to.eql(2); });'] }),
      item('Duplicate → 409', 'POST', '/api/events', { body: newEvent, tests: [status(409)] }),
      item('Invalid body → 400', 'POST', '/api/events', { body: { title: 'x', category: 'Party', seats: 0 }, tests: [status(400), 'const d = pm.response.json().details;', 'pm.test("per-field details", () => pm.expect(d).to.include.keys("title", "category", "seats", "club"));'] }),
    ] },
    { name: '4. Read one', item: [
      item('Get created event', 'GET', '/api/events/{{eventId}}', { tests: [status(200), 'pm.test("same id", () => pm.expect(pm.response.json()._id).to.eql(pm.collectionVariables.get("eventId")));'] }),
      item('Malformed id → 400', 'GET', '/api/events/not-an-id', { tests: [status(400)] }),
      item('Unknown id → 404', 'GET', '/api/events/000000000000000000000000', { tests: [status(404)] }),
    ] },
    { name: '5. Update', item: [
      item('Replace (PUT)', 'PUT', '/api/events/{{eventId}}', { body: { ...newEvent, venue: 'Seminar hall 1', seats: 3 }, tests: [status(200), 'pm.test("venue replaced", () => pm.expect(pm.response.json().venue).to.eql("Seminar hall 1"));'] }),
      item('Partial update (PATCH)', 'PATCH', '/api/events/{{eventId}}', { body: { fee: 49 }, tests: [status(200), 'pm.test("fee changed, venue kept", () => { const e = pm.response.json(); pm.expect(e.fee).to.eql(49); pm.expect(e.venue).to.eql("Seminar hall 1"); });'] }),
    ] },
    { name: '6. Bookings', item: [
      item('Book a seat', 'POST', '/api/events/{{eventId}}/register', { tests: [status(200), 'pm.test("2 seats left", () => pm.expect(pm.response.json().seatsLeft).to.eql(2));'] }),
      item('Book until full → 409', 'POST', '/api/events/{{eventId}}/register', {
        prerequest: ['const url = pm.variables.replaceIn("{{baseUrl}}/api/events/{{eventId}}/register");', 'pm.sendRequest({ url, method: "POST" }, () => pm.sendRequest({ url, method: "POST" }, () => {}));'],
        tests: [status(409), 'pm.test("says full", () => pm.expect(pm.response.json().error).to.match(/full/i));'],
      }),
    ] },
    { name: '7. Delete', item: [
      item('Delete event', 'DELETE', '/api/events/{{eventId}}', { tests: [status(204), 'pm.test("empty body", () => pm.expect(pm.response.text()).to.eql(""));'] }),
      item('Get deleted → 404', 'GET', '/api/events/{{eventId}}', { tests: [status(404)] }),
    ] },
  ],
};
const env = { name: 'EventHub local', values: [{ key: 'baseUrl', value: 'http://localhost:4107', enabled: true }], _postman_variable_scope: 'environment' };
fs.writeFileSync(path.join(dir, 'EventHub.postman_collection.json'), JSON.stringify(collection, null, 2));
fs.writeFileSync(path.join(dir, 'EventHub.postman_environment.json'), JSON.stringify(env, null, 2));
const n = collection.item.reduce((a, f) => a + f.item.length, 0);
console.log(`[postman] collection with ${n} requests written`);
