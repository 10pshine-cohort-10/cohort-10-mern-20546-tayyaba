import { expect } from 'chai';
import sinon from 'sinon';
import { createNoteRepository, mapNote } from '../../../src/repositories/noteRepository.js';
import { createUserRepository, mapUser } from '../../../src/repositories/userRepository.js';

const noteRow = { id: 3, user_id: 7, title: 'T', content: '<p>a b c</p>', plain_text: 'a b c', color: 'blue', is_pinned: 1, tags: 'work,ideas', created_at: 'c', updated_at: 'u' };

describe('repositories', () => {
  describe('noteRepository', () => {
    let db;
    let repo;
    beforeEach(() => {
      db = { execute: sinon.stub() };
      repo = createNoteRepository({ db });
    });

    it('maps rows into domain objects', () => {
      expect(mapNote(noteRow)).to.include({ id: 3, isPinned: true, wordCount: 3, excerpt: 'a b c' });
      expect(mapNote(noteRow).tags).to.deep.equal(['ideas', 'work']);
      expect(mapNote(undefined)).to.equal(undefined);
    });

    it('always scopes list queries to the user and builds filters', async () => {
      db.execute.resolves([[noteRow]]);
      const notes = await repo.findAllByUser(7, { search: '50%_off', tag: 'work', pinned: true, sort: 'title' });
      const [sql, params] = db.execute.firstCall.args;
      expect(sql).to.contain('n.user_id = :userId');
      expect(sql).to.contain('LIKE :search');
      expect(sql).to.contain('t2.name = :tag');
      expect(sql).to.contain('n.title ASC');
      expect(params).to.deep.equal({ userId: 7, search: '%50\\%\\_off%', pinned: 1, tag: 'work' });
      expect(notes).to.have.length(1);
    });

    it('returns null when a note is not found', async () => {
      db.execute.resolves([[]]);
      expect(await repo.findById(7, 99)).to.equal(null);
    });

    it('creates a note, syncs tags and reloads it', async () => {
      db.execute.onCall(0).resolves([{ insertId: 3 }]);
      db.execute.resolves([[noteRow]]);
      const note = await repo.create(7, { title: 'T', content: '<p>x</p>', plainText: 'x', color: 'blue', isPinned: true, tags: ['work'] });
      const sqls = db.execute.getCalls().map((c) => c.args[0]);
      expect(sqls[0]).to.contain('INSERT INTO notes');
      expect(sqls.some((s) => s.includes('INSERT IGNORE INTO tags'))).to.equal(true);
      expect(db.execute.firstCall.args[1].isPinned).to.equal(1);
      expect(note.id).to.equal(3);
    });

    it('uses a transaction when the pool provides connections', async () => {
      const conn = { execute: sinon.stub().resolves([{ insertId: 4 }]), beginTransaction: sinon.stub(), commit: sinon.stub(), rollback: sinon.stub(), release: sinon.stub() };
      db.getConnection = sinon.stub().resolves(conn);
      db.execute.resolves([[noteRow]]);
      await repo.create(7, { title: 'T', content: '', plainText: '', color: 'violet', isPinned: false, tags: [] });
      expect(conn.beginTransaction.calledOnce).to.equal(true);
      expect(conn.commit.calledOnce).to.equal(true);
      expect(conn.release.calledOnce).to.equal(true);
    });

    it('rolls back the transaction on failure', async () => {
      const conn = { execute: sinon.stub().rejects(new Error('boom')), beginTransaction: sinon.stub(), commit: sinon.stub(), rollback: sinon.stub(), release: sinon.stub() };
      db.getConnection = sinon.stub().resolves(conn);
      try {
        await repo.create(7, { title: 'T', tags: [] });
        expect.fail('should throw');
      } catch (err) {
        expect(err.message).to.equal('boom');
      }
      expect(conn.rollback.calledOnce).to.equal(true);
      expect(conn.release.calledOnce).to.equal(true);
    });

    it('returns null when updating a note the user does not own', async () => {
      db.execute.resolves([{ affectedRows: 0 }]);
      expect(await repo.update(7, 3, { title: 'New' })).to.equal(null);
      expect(db.execute.firstCall.args[0]).to.contain('WHERE id = :id AND user_id = :userId');
    });

    it('reports whether a delete removed a row', async () => {
      db.execute.resolves([{ affectedRows: 1 }]);
      expect(await repo.delete(7, 3)).to.equal(true);
      db.execute.resolves([{ affectedRows: 0 }]);
      expect(await repo.delete(7, 3)).to.equal(false);
    });

    it('aggregates tags and stats', async () => {
      db.execute.onCall(0).resolves([[{ name: 'work', count: '2' }]]);
      db.execute.onCall(1).resolves([[{ total: 4, pinned: '1', words: '120', lastEditedAt: null }]]);
      expect(await repo.listTags(7)).to.deep.equal([{ name: 'work', count: 2 }]);
      expect(await repo.statsForUser(7)).to.deep.equal({ total: 4, pinned: 1, words: 120, lastEditedAt: null });
    });
  });

  describe('userRepository', () => {
    const row = { id: 1, name: 'Ali', email: 'a@b.co', bio: null, password_hash: 'h', created_at: 'c', updated_at: 'u' };
    let db;
    let repo;
    beforeEach(() => {
      db = { execute: sinon.stub() };
      repo = createUserRepository({ db });
    });

    it('maps rows and defaults bio', () => {
      expect(mapUser(row)).to.include({ id: 1, passwordHash: 'h', bio: '' });
    });

    it('finds users by email with a parameterised query', async () => {
      db.execute.resolves([[row]]);
      const user = await repo.findByEmail('a@b.co');
      expect(db.execute.firstCall.args[1]).to.deep.equal({ email: 'a@b.co' });
      expect(user.email).to.equal('a@b.co');
    });

    it('creates a user and returns the stored record', async () => {
      db.execute.onCall(0).resolves([{ insertId: 1 }]);
      db.execute.onCall(1).resolves([[row]]);
      const user = await repo.create({ name: 'Ali', email: 'a@b.co', passwordHash: 'h' });
      expect(user.id).to.equal(1);
    });

    it('only updates provided fields', async () => {
      db.execute.resolves([[row]]);
      await repo.update(1, { bio: 'hi' });
      expect(db.execute.firstCall.args[0]).to.equal('UPDATE users SET bio = :bio WHERE id = :id');
    });
  });
});
