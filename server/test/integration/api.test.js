import { expect } from 'chai';
import sinon from 'sinon';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAuthService } from '../../src/services/authService.js';
import { silentLogger, sampleNote } from '../helpers.js';

/** Exercises the real HTTP stack (routing, validation, auth, error handler) with stubbed data services. */
describe('API (HTTP integration)', () => {
  let app;
  let noteService;
  let authService;
  let token;

  beforeEach(() => {
    authService = createAuthService({ userRepository: { findById: sinon.stub().resolves({ id: 7, name: 'T', email: 't@t.dev' }) }, logger: silentLogger(), jwtSecret: 'test' });
    authService.register = sinon.stub().resolves({ user: { id: 7 }, token: 'x' });
    noteService = {
      list: sinon.stub().resolves([sampleNote()]), get: sinon.stub(), create: sinon.stub().resolves(sampleNote()),
      update: sinon.stub(), togglePin: sinon.stub(), remove: sinon.stub().resolves(), listTags: sinon.stub().resolves([]),
      exportAll: sinon.stub(), importMany: sinon.stub(),
    };
    app = createApp({ services: { authService, noteService, userService: {} }, logger: silentLogger(), clientOrigin: '*', rateLimitAuth: false });
    token = authService.signToken({ id: 7, email: 't@t.dev' });
  });

  it('GET /api/health is public', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body.data.status).to.equal('ok');
    expect(res.headers).to.have.property('x-request-id');
  });

  it('blocks note routes without authentication', async () => {
    const res = await request(app).get('/api/notes').expect(401);
    expect(res.body).to.deep.equal({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
  });

  it('lists notes for a bearer token and parses filters', async () => {
    await request(app).get('/api/notes?search=milk&pinned=true').set('Authorization', `Bearer ${token}`).expect(200);
    expect(noteService.list.firstCall.args).to.deep.equal([7, { search: 'milk', pinned: true, sort: 'updated' }]);
  });

  it('accepts the auth cookie', async () => {
    await request(app).get('/api/auth/me').set('Cookie', `inkwell_token=${token}`).expect(200);
  });

  it('returns 422 with field details for invalid notes', async () => {
    const res = await request(app).post('/api/notes').set('Authorization', `Bearer ${token}`).send({ title: '', color: 'neon' }).expect(422);
    expect(res.body.error.code).to.equal('VALIDATION_ERROR');
    expect(res.body.error.details.map((d) => d.field)).to.include.members(['title', 'color']);
  });

  it('creates a note', async () => {
    const res = await request(app).post('/api/notes').set('Authorization', `Bearer ${token}`).send({ title: 'Hi', tags: ['Work', 'work'] }).expect(201);
    expect(noteService.create.firstCall.args[1].tags).to.deep.equal(['work']);
    expect(res.body.data.note.title).to.equal('Groceries');
  });

  it('rejects non-numeric note ids', async () => {
    await request(app).delete('/api/notes/abc').set('Authorization', `Bearer ${token}`).expect(422);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad').expect(400);
    expect(res.body.error.message).to.equal('Request body is not valid JSON');
  });

  it('validates registration input', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'nope', password: 'short' }).expect(422);
    expect(res.body.error.details).to.have.length(4);
  });

  it('registers and sets an httpOnly cookie', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Ayesha', email: 'a@test.dev', password: 'password1' }).expect(201);
    expect(res.headers['set-cookie'][0]).to.match(/inkwell_token=x;.*HttpOnly/);
  });

  it('turns unexpected errors into a 500 envelope', async () => {
    noteService.list.rejects(new Error('kaboom'));
    const res = await request(app).get('/api/notes').set('Authorization', `Bearer ${token}`).expect(500);
    expect(res.body.error.message).to.equal('Something went wrong on our side');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.code).to.equal('NOT_FOUND');
  });
});
