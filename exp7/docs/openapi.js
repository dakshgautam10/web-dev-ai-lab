// OpenAPI 3.0.3 description of the EventHub API (served at /api/openapi.json and rendered by Swagger UI at /api-docs)
import { CATEGORIES } from '../models/Event.js';

const err = (description, example) => ({ description, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' }, example } } });
const idParam = { name: 'id', in: 'path', required: true, description: 'MongoDB ObjectId of the event', schema: { type: 'string', pattern: '^[a-f0-9]{24}$' }, example: '6b0f61a2c4e8d2f1a9b3c7d1' };
const eventExample = { _id: '6b0f61a2c4e8d2f1a9b3c7d1', title: 'Git & GitHub crash course', club: 'Coding Circle', category: 'Workshop', venue: 'Lab block B · 204', startsAt: '2027-01-15T10:00:00.000Z', seats: 60, registered: 41, seatsLeft: 19, fee: 0, tags: ['git', 'beginner'], createdAt: '2026-12-02T09:00:00.000Z', updatedAt: '2026-12-02T09:00:00.000Z' };

export default {
  openapi: '3.0.3',
  info: {
    title: 'EventHub API',
    version: '1.0.0',
    description: 'REST API for college club events — list, create, update, delete and book seats.\n\nBuilt by **Daksh Gautam** (B.Tech CSE, JECRC University) for *Web Development using AI*, Experiment 7. This documentation was generated with AI help and checked against the running API.',
    contact: { name: 'Daksh Gautam' },
  },
  servers: [{ url: '/', description: 'This server' }],
  tags: [{ name: 'Events', description: 'College club events' }, { name: 'Bookings', description: 'Seat booking' }, { name: 'System' }],
  paths: {
    '/api/health': { get: { tags: ['System'], summary: 'Health check', responses: { 200: { description: 'API is up', content: { 'application/json': { example: { status: 'ok', experiment: 7, db: 'connected' } } } } } } },
    '/api/events': {
      get: {
        tags: ['Events'], summary: 'List events', description: 'Search, filter, sort and paginate events.',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Matches title, club or tag (case-insensitive)', example: 'git' },
          { name: 'category', in: 'query', schema: { type: 'string', enum: CATEGORIES } },
          { name: 'upcoming', in: 'query', schema: { type: 'string', enum: ['true', 'false'] }, description: 'Only events that have not started yet' },
          { name: 'free', in: 'query', schema: { type: 'string', enum: ['true'] }, description: 'Only free events' },
          { name: 'maxFee', in: 'query', schema: { type: 'number', minimum: 0 } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['date', '-date', 'fee', 'seats', 'title'], default: 'date' } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 } },
        ],
        responses: {
          200: { description: 'A page of events', content: { 'application/json': { schema: { $ref: '#/components/schemas/EventList' }, example: { data: [eventExample], meta: { page: 1, limit: 10, total: 1, pages: 1 } } } } },
          400: err('Invalid query parameter', { error: 'Invalid query parameters', details: { limit: 'limit must be an integer from 1 to 50' } }),
        },
      },
      post: {
        tags: ['Events'], summary: 'Create an event',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/EventInput' }, example: { title: 'Git & GitHub crash course', club: 'Coding Circle', category: 'Workshop', venue: 'Lab block B · 204', startsAt: '2027-01-15T10:00:00Z', seats: 60, fee: 0, tags: ['git', 'beginner'] } } } },
        responses: {
          201: { description: 'Created — Location header points to the new event', headers: { Location: { schema: { type: 'string' }, example: '/api/events/6b0f61a2c4e8d2f1a9b3c7d1' } }, content: { 'application/json': { schema: { $ref: '#/components/schemas/Event' }, example: eventExample } } },
          400: err('Validation failed', { error: 'Validation failed', details: { seats: 'seats must be at least 1' } }),
          409: err('An event with the same title already exists for this club', { error: 'An event with this title already exists for this club' }),
        },
      },
    },
    '/api/events/{id}': {
      parameters: [idParam],
      get: { tags: ['Events'], summary: 'Get one event', responses: { 200: { description: 'The event', content: { 'application/json': { schema: { $ref: '#/components/schemas/Event' }, example: eventExample } } }, 400: err('Malformed id', { error: 'Invalid event id' }), 404: err('No such event', { error: 'Event not found' }) } },
      put: { tags: ['Events'], summary: 'Replace an event (all fields)', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/EventInput' } } } }, responses: { 200: { description: 'Updated event', content: { 'application/json': { schema: { $ref: '#/components/schemas/Event' } } } }, 400: err('Validation failed', { error: 'Validation failed', details: { title: 'title is required' } }), 404: err('No such event', { error: 'Event not found' }), 409: err('Seats below registrations', { error: 'seats cannot go below the 41 students already registered' }) } },
      patch: { tags: ['Events'], summary: 'Update some fields', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/EventPatch' }, example: { venue: 'Auditorium', seats: 120 } } } }, responses: { 200: { description: 'Updated event', content: { 'application/json': { schema: { $ref: '#/components/schemas/Event' } } } }, 400: err('Validation failed', { error: 'Validation failed', details: { fee: 'fee cannot be negative' } }), 404: err('No such event', { error: 'Event not found' }) } },
      delete: { tags: ['Events'], summary: 'Delete an event', responses: { 204: { description: 'Deleted (no body)' }, 400: err('Malformed id', { error: 'Invalid event id' }), 404: err('No such event', { error: 'Event not found' }) } },
    },
    '/api/events/{id}/register': {
      parameters: [idParam],
      post: { tags: ['Bookings'], summary: 'Book one seat', description: 'Atomically increases `registered` if a seat is left.', responses: { 200: { description: 'Seat booked', content: { 'application/json': { example: { message: 'Seat booked', seatsLeft: 18 } } } }, 404: err('No such event', { error: 'Event not found' }), 409: err('No seats left', { error: 'Event is full' }), 410: err('Event already started', { error: 'This event has already started' }) } },
    },
  },
  components: {
    schemas: {
      EventInput: {
        type: 'object', required: ['title', 'club', 'category', 'venue', 'startsAt', 'seats'],
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 80 }, club: { type: 'string', minLength: 2, maxLength: 60 },
          category: { type: 'string', enum: CATEGORIES }, venue: { type: 'string', maxLength: 60 }, startsAt: { type: 'string', format: 'date-time' },
          seats: { type: 'integer', minimum: 1, maximum: 2000 }, fee: { type: 'number', minimum: 0, maximum: 5000, default: 0 },
          tags: { type: 'array', maxItems: 8, items: { type: 'string' } },
        },
      },
      EventPatch: { allOf: [{ $ref: '#/components/schemas/EventInput' }], description: 'Same fields as EventInput, all optional' },
      Event: { allOf: [{ $ref: '#/components/schemas/EventInput' }, { type: 'object', properties: { _id: { type: 'string' }, registered: { type: 'integer' }, seatsLeft: { type: 'integer' }, createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' } } }] },
      EventList: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Event' } }, meta: { type: 'object', properties: { page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' }, pages: { type: 'integer' } } } } },
      Error: { type: 'object', required: ['error'], properties: { error: { type: 'string' }, details: { type: 'object', additionalProperties: { type: 'string' } } } },
    },
  },
};
