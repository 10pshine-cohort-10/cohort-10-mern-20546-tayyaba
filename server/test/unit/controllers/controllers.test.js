import { expect } from 'chai';
import sinon from 'sinon';
import { createNoteController } from '../../../src/controllers/noteController.js';
import { createAuthController } from '../../../src/controllers/authController.js';
import { createUserController } from '../../../src/controllers/userController.js';
import { AUTH_COOKIE } from '../../../src/middleware/auth.js';
import { mockRes, sampleNote } from '../../helpers.js';

describe('controllers', () => {
  describe('noteController', () => {
    let noteService;
    let ctrl;
    const user = { id: 7 };

    beforeEach(() => {
      noteService = {
        list: sinon.stub(), get: sinon.stub(), create: sinon.stub(), update: sinon.stub(), togglePin: sinon.stub(),
        remove: sinon.stub(), listTags: sinon.stub(), exportAll: sinon.stub(), importMany: sinon.stub(),
      };
      ctrl = createNoteController({ noteService });
    });

    it('lists notes for the authenticated user with filters', async () => {
      noteService.list.resolves([sampleNote()]);
      const res = mockRes();
      await ctrl.list({ user, validated: { query: { search: 'milk' } } }, res);
      expect(noteService.list.calledWith(7, { search: 'milk' })).to.equal(true);
      expect(res.json.firstCall.args[0].data.count).to.equal(1);
    });

    it('creates a note with 201', async () => {
      noteService.create.resolves(sampleNote());
      const res = mockRes();
      await ctrl.create({ user, body: { title: 'x' } }, res);
      expect(res.status.calledWith(201)).to.equal(true);
    });

    it('updates using the validated id', async () => {
      noteService.update.resolves(sampleNote());
      const res = mockRes();
      await ctrl.update({ user, validated: { params: { id: 3 } }, body: { title: 'y' } }, res);
      expect(noteService.update.calledWith(7, 3, { title: 'y' })).to.equal(true);
    });

    it('deletes with 204 No Content', async () => {
      const res = mockRes();
      await ctrl.remove({ user, validated: { params: { id: 3 } } }, res);
      expect(res.status.calledWith(204)).to.equal(true);
      expect(res.end.calledOnce).to.equal(true);
    });

    it('sends exports as a downloadable file', async () => {
      noteService.exportAll.resolves({ notes: [] });
      const res = mockRes();
      await ctrl.exportNotes({ user }, res);
      expect(res.setHeader.firstCall.args[1]).to.match(/attachment; filename="inkwell-notes-\d{4}-\d{2}-\d{2}\.json"/);
    });

    describe('import', () => {
      const file = (data) => ({ buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });

      it('requires a file', async () => {
        try {
          await ctrl.importNotes({ user }, mockRes());
          expect.fail('should throw');
        } catch (err) {
          expect(err.statusCode).to.equal(400);
        }
      });

      it('rejects invalid JSON', async () => {
        try {
          await ctrl.importNotes({ user, file: file('{not json') }, mockRes());
          expect.fail('should throw');
        } catch (err) {
          expect(err.message).to.equal('The file is not valid JSON');
        }
      });

      it('validates every note', async () => {
        try {
          await ctrl.importNotes({ user, file: file({ notes: [{ title: '' }] }) }, mockRes());
          expect.fail('should throw');
        } catch (err) {
          expect(err.statusCode).to.equal(422);
        }
      });

      it('accepts an export file or a bare array', async () => {
        noteService.importMany.callsFake(async (_id, notes) => notes);
        const res = mockRes();
        await ctrl.importNotes({ user, file: file([{ title: 'A' }, { title: 'B', tags: ['x'] }]) }, res);
        expect(res.json.firstCall.args[0].data.imported).to.equal(2);
      });
    });
  });

  describe('authController', () => {
    it('sets an httpOnly cookie on login', async () => {
      const authService = { login: sinon.stub().resolves({ user: { id: 1 }, token: 'tok' }) };
      const res = mockRes();
      await createAuthController({ authService }).login({ body: {} }, res);
      const [name, value, opts] = res.cookie.firstCall.args;
      expect(name).to.equal(AUTH_COOKIE);
      expect(value).to.equal('tok');
      expect(opts.httpOnly).to.equal(true);
      expect(res.json.firstCall.args[0].data.user).to.deep.equal({ id: 1 });
    });

    it('returns 201 on register and clears the cookie on logout', async () => {
      const authService = { register: sinon.stub().resolves({ user: { id: 1 }, token: 't' }) };
      const ctrl = createAuthController({ authService, isProd: true });
      const res = mockRes();
      await ctrl.register({ body: {} }, res);
      expect(res.status.calledWith(201)).to.equal(true);
      expect(res.cookie.firstCall.args[2].secure).to.equal(true);
      const res2 = mockRes();
      ctrl.logout({}, res2);
      expect(res2.clearCookie.calledWith(AUTH_COOKIE)).to.equal(true);
    });
  });

  describe('userController', () => {
    it('returns the profile', async () => {
      const userService = { getProfile: sinon.stub().resolves({ user: { id: 1 } }), updateProfile: sinon.stub().resolves({ id: 1, name: 'N' }) };
      const ctrl = createUserController({ userService });
      const res = mockRes();
      await ctrl.profile({ user: { id: 1 } }, res);
      expect(res.json.firstCall.args[0].data.user.id).to.equal(1);
      await ctrl.update({ user: { id: 1 }, body: { name: 'N' } }, res);
      expect(res.json.secondCall.args[0].data.user.name).to.equal('N');
    });
  });
});
