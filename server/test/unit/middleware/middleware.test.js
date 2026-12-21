import { expect } from 'chai';
import sinon from 'sinon';
import { validate } from '../../../src/middleware/validate.js';
import { createAuthMiddleware, extractToken, AUTH_COOKIE } from '../../../src/middleware/auth.js';
import { createErrorHandler, normalizeError, notFoundHandler } from '../../../src/middleware/errorHandler.js';
import { noteSchema, listQuerySchema } from '../../../src/validators/schemas.js';
import { AppError } from '../../../src/utils/AppError.js';
import { mockRes, silentLogger } from '../../helpers.js';

describe('middleware', () => {
  describe('validate', () => {
    it('replaces the body with parsed data and applies defaults', () => {
      const req = { body: { title: '  Hello  ' } };
      const next = sinon.spy();
      validate(noteSchema)(req, {}, next);
      expect(next.calledOnceWithExactly()).to.equal(true);
      expect(req.body).to.deep.equal({ title: 'Hello', content: '', color: 'violet', isPinned: false, tags: [] });
    });

    it('passes a 422 AppError with field details on failure', () => {
      const next = sinon.spy();
      validate(noteSchema)({ body: { title: '' } }, {}, next);
      const err = next.firstCall.args[0];
      expect(err).to.be.instanceOf(AppError);
      expect(err.statusCode).to.equal(422);
      expect(err.details[0]).to.deep.equal({ field: 'title', message: 'Title is required' });
    });

    it('stores parsed query on req.validated', () => {
      const req = { query: { pinned: 'true', sort: 'title' } };
      validate(listQuerySchema, 'query')(req, {}, () => {});
      expect(req.validated.query).to.deep.equal({ pinned: true, sort: 'title' });
    });
  });

  describe('auth', () => {
    const authService = { verifyToken: sinon.stub() };
    const requireAuth = createAuthMiddleware({ authService });

    afterEach(() => authService.verifyToken.reset());

    it('extracts bearer tokens before cookies', () => {
      expect(extractToken({ headers: { authorization: 'Bearer abc' }, cookies: { [AUTH_COOKIE]: 'def' } })).to.equal('abc');
      expect(extractToken({ headers: {}, cookies: { [AUTH_COOKIE]: 'def' } })).to.equal('def');
    });

    it('rejects requests without a token', () => {
      const next = sinon.spy();
      requireAuth({ headers: {}, cookies: {} }, {}, next);
      expect(next.firstCall.args[0].statusCode).to.equal(401);
    });

    it('attaches the user for a valid token', () => {
      authService.verifyToken.returns({ sub: 5, email: 'a@b.co' });
      const req = { headers: {}, cookies: { [AUTH_COOKIE]: 'tok' } };
      const next = sinon.spy();
      requireAuth(req, {}, next);
      expect(req.user).to.deep.equal({ id: 5, email: 'a@b.co' });
      expect(next.calledOnceWithExactly()).to.equal(true);
    });

    it('returns a friendly 401 for an invalid token', () => {
      authService.verifyToken.throws(new Error('jwt expired'));
      const next = sinon.spy();
      requireAuth({ headers: { authorization: 'Bearer bad' } }, {}, next);
      expect(next.firstCall.args[0].message).to.match(/session has expired/);
    });
  });

  describe('error handler', () => {
    it('normalises common library errors', () => {
      expect(normalizeError({ code: 'ER_DUP_ENTRY' }).statusCode).to.equal(409);
      expect(normalizeError({ type: 'entity.parse.failed' }).statusCode).to.equal(400);
      expect(normalizeError({ code: 'ECONNREFUSED' }).statusCode).to.equal(503);
      expect(normalizeError(new Error('x')).statusCode).to.equal(500);
    });

    it('responds with a consistent envelope and logs 4xx as warn', () => {
      const logger = silentLogger();
      const warn = sinon.spy(logger, 'warn');
      const res = mockRes();
      createErrorHandler({ logger })(AppError.notFound('Note not found'), { originalUrl: '/x', method: 'GET' }, res, () => {});
      expect(res.status.calledWith(404)).to.equal(true);
      expect(res.json.firstCall.args[0]).to.deep.equal({ success: false, error: { code: 'NOT_FOUND', message: 'Note not found' } });
      expect(warn.calledOnce).to.equal(true);
    });

    it('logs 5xx as error and hides stack traces in production', () => {
      const logger = silentLogger();
      const error = sinon.spy(logger, 'error');
      const res = mockRes();
      createErrorHandler({ logger, isProd: true })(new Error('db exploded'), { originalUrl: '/x', method: 'GET' }, res, () => {});
      const body = res.json.firstCall.args[0];
      expect(body.error.message).to.equal('Something went wrong on our side');
      expect(body.error).not.to.have.property('stack');
      expect(error.calledOnce).to.equal(true);
    });

    it('creates a 404 for unknown routes', () => {
      const next = sinon.spy();
      notFoundHandler({ method: 'GET', originalUrl: '/nope' }, {}, next);
      expect(next.firstCall.args[0].statusCode).to.equal(404);
    });
  });
});

describe('validators', () => {
  it('partial note updates do not inject defaults', async () => {
    const { noteUpdateSchema } = await import('../../../src/validators/schemas.js');
    expect(noteUpdateSchema.parse({ title: 'Only title' })).to.deep.equal({ title: 'Only title' });
    expect(noteUpdateSchema.safeParse({}).success).to.equal(false);
  });
});
