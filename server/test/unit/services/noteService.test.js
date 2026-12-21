import { expect } from 'chai';
import sinon from 'sinon';
import { EventEmitter } from 'node:events';
import { createNoteService } from '../../../src/services/noteService.js';
import { createUserService } from '../../../src/services/userService.js';
import { silentLogger, sampleNote } from '../../helpers.js';

describe('noteService', () => {
  let noteRepository;
  let events;
  let service;

  beforeEach(() => {
    noteRepository = {
      findAllByUser: sinon.stub(), findById: sinon.stub(), create: sinon.stub(), update: sinon.stub(),
      delete: sinon.stub(), listTags: sinon.stub(), statsForUser: sinon.stub(),
    };
    events = new EventEmitter();
    service = createNoteService({ noteRepository, logger: silentLogger(), events });
  });

  it('sanitises content and derives plain text on create', async () => {
    noteRepository.create.resolves(sampleNote());
    await service.create(7, { title: 'X', content: '<p>Hi<script>bad()</script></p>', color: 'violet', isPinned: false, tags: [] });
    const saved = noteRepository.create.firstCall.args[1];
    expect(saved.content).to.equal('<p>Hi</p>');
    expect(saved.plainText).to.equal('Hi');
  });

  it('publishes a real-time event after create', async () => {
    const listener = sinon.spy();
    events.on('note:change', listener);
    noteRepository.create.resolves(sampleNote());
    await service.create(7, { title: 'X', tags: [] });
    expect(listener.firstCall.args[0]).to.include({ type: 'created', userId: 7 });
  });

  it('throws 404 when a note is missing', async () => {
    noteRepository.findById.resolves(null);
    try {
      await service.get(7, 1);
      expect.fail('should throw');
    } catch (err) {
      expect(err.statusCode).to.equal(404);
    }
  });

  it('does not touch content when only metadata changes', async () => {
    noteRepository.update.resolves(sampleNote({ color: 'rose' }));
    await service.update(7, 1, { color: 'rose' });
    expect(noteRepository.update.firstCall.args[2]).to.deep.equal({ color: 'rose' });
  });

  it('throws 404 when updating a note owned by someone else', async () => {
    noteRepository.update.resolves(null);
    try {
      await service.update(7, 1, { title: 'Hack' });
      expect.fail('should throw');
    } catch (err) {
      expect(err.statusCode).to.equal(404);
    }
  });

  it('toggles the pinned flag', async () => {
    noteRepository.findById.resolves(sampleNote({ isPinned: false }));
    noteRepository.update.resolves(sampleNote({ isPinned: true }));
    const note = await service.togglePin(7, 1);
    expect(noteRepository.update.firstCall.args[2]).to.deep.equal({ isPinned: true });
    expect(note.isPinned).to.equal(true);
  });

  it('deletes and emits, or throws 404', async () => {
    const listener = sinon.spy();
    events.on('note:change', listener);
    noteRepository.delete.resolves(true);
    await service.remove(7, 1);
    expect(listener.firstCall.args[0]).to.deep.include({ type: 'deleted', payload: { id: 1 } });
    noteRepository.delete.resolves(false);
    try {
      await service.remove(7, 1);
      expect.fail('should throw');
    } catch (err) {
      expect(err.statusCode).to.equal(404);
    }
  });

  it('exports notes without internal ids', async () => {
    noteRepository.findAllByUser.resolves([sampleNote()]);
    const out = await service.exportAll(7);
    expect(out.app).to.equal('inkwell-notes');
    expect(out.notes[0]).not.to.have.property('id');
    expect(out.notes[0]).not.to.have.property('userId');
  });

  it('imports notes one by one', async () => {
    noteRepository.create.resolves(sampleNote());
    const created = await service.importMany(7, [{ title: 'a' }, { title: 'b', content: '<p>x</p>' }]);
    expect(created).to.have.length(2);
    expect(noteRepository.create.secondCall.args[1].plainText).to.equal('x');
  });
});

describe('userService', () => {
  it('combines profile, stats and top tags', async () => {
    const userRepository = { findById: sinon.stub().resolves({ id: 1, name: 'A', passwordHash: 'h' }) };
    const noteRepository = {
      statsForUser: sinon.stub().resolves({ total: 3, pinned: 1, words: 50, lastEditedAt: null }),
      listTags: sinon.stub().resolves([{ name: 'a', count: 2 }, { name: 'b', count: 1 }]),
    };
    const service = createUserService({ userRepository, noteRepository, logger: silentLogger() });
    const profile = await service.getProfile(1);
    expect(profile.user).not.to.have.property('passwordHash');
    expect(profile.stats).to.include({ total: 3, tags: 2 });
    expect(profile.topTags).to.have.length(2);
  });

  it('throws 404 for a missing user', async () => {
    const service = createUserService({ userRepository: { findById: sinon.stub().resolves(null), update: sinon.stub().resolves(null) }, noteRepository: {}, logger: silentLogger() });
    for (const call of [() => service.getProfile(1), () => service.updateProfile(1, { name: 'x' })]) {
      try {
        await call();
        expect.fail('should throw');
      } catch (err) {
        expect(err.statusCode).to.equal(404);
      }
    }
  });
});
