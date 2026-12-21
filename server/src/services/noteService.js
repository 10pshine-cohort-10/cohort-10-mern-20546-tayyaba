import { AppError } from '../utils/AppError.js';
import { sanitizeRichText, toPlainText } from '../utils/html.js';

/**
 * Business logic for notes. Sanitises rich text, enforces ownership and
 * publishes change events (consumed by Socket.IO for real-time updates).
 */
export const createNoteService = ({ noteRepository, logger, events }) => {
  const publish = (type, userId, payload) => events?.emit('note:change', { type, userId, payload });

  const prepare = (data) => {
    if (data.content === undefined) return data;
    const content = sanitizeRichText(data.content);
    return { ...data, content, plainText: toPlainText(content) };
  };

  const getOrThrow = async (userId, id) => {
    const note = await noteRepository.findById(userId, id);
    if (!note) throw AppError.notFound('Note not found');
    return note;
  };

  return {
    list: (userId, filters) => noteRepository.findAllByUser(userId, filters),

    get: (userId, id) => getOrThrow(userId, id),

    async create(userId, data) {
      const note = await noteRepository.create(userId, prepare({ content: '', ...data }));
      logger.info({ userId, noteId: note.id }, 'Note created');
      publish('created', userId, note);
      return note;
    },

    async update(userId, id, data) {
      const note = await noteRepository.update(userId, id, prepare(data));
      if (!note) throw AppError.notFound('Note not found');
      logger.info({ userId, noteId: id, fields: Object.keys(data) }, 'Note updated');
      publish('updated', userId, note);
      return note;
    },

    async togglePin(userId, id) {
      const current = await getOrThrow(userId, id);
      return this.update(userId, id, { isPinned: !current.isPinned });
    },

    async remove(userId, id) {
      const deleted = await noteRepository.delete(userId, id);
      if (!deleted) throw AppError.notFound('Note not found');
      logger.info({ userId, noteId: id }, 'Note deleted');
      publish('deleted', userId, { id });
    },

    listTags: (userId) => noteRepository.listTags(userId),

    async exportAll(userId) {
      const notes = await noteRepository.findAllByUser(userId, { sort: 'created' });
      logger.info({ userId, count: notes.length }, 'Notes exported');
      return {
        app: 'inkwell-notes',
        version: 1,
        exportedAt: new Date().toISOString(),
        notes: notes.map(({ title, content, color, isPinned, tags, createdAt, updatedAt }) => ({ title, content, color, isPinned, tags, createdAt, updatedAt })),
      };
    },

    async importMany(userId, notes) {
      const created = [];
      for (const note of notes) {
        created.push(await noteRepository.create(userId, prepare({ content: '', ...note })));
      }
      logger.info({ userId, count: created.length }, 'Notes imported');
      publish('imported', userId, { count: created.length });
      return created;
    },
  };
};
