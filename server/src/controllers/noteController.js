import { AppError } from '../utils/AppError.js';
import { importSchema } from '../validators/schemas.js';

export const createNoteController = ({ noteService }) => ({
  async list(req, res) {
    const notes = await noteService.list(req.user.id, req.validated?.query || {});
    res.json({ success: true, data: { notes, count: notes.length } });
  },

  async get(req, res) {
    const note = await noteService.get(req.user.id, req.validated.params.id);
    res.json({ success: true, data: { note } });
  },

  async create(req, res) {
    const note = await noteService.create(req.user.id, req.body);
    res.status(201).json({ success: true, data: { note } });
  },

  async update(req, res) {
    const note = await noteService.update(req.user.id, req.validated.params.id, req.body);
    res.json({ success: true, data: { note } });
  },

  async togglePin(req, res) {
    const note = await noteService.togglePin(req.user.id, req.validated.params.id);
    res.json({ success: true, data: { note } });
  },

  async remove(req, res) {
    await noteService.remove(req.user.id, req.validated.params.id);
    res.status(204).end();
  },

  async tags(req, res) {
    const tags = await noteService.listTags(req.user.id);
    res.json({ success: true, data: { tags } });
  },

  async exportNotes(req, res) {
    const payload = await noteService.exportAll(req.user.id);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Disposition', `attachment; filename="inkwell-notes-${stamp}.json"`);
    res.json(payload);
  },

  async importNotes(req, res) {
    if (!req.file) throw AppError.badRequest('Please attach a .json file exported from Inkwell');
    let parsed;
    try {
      parsed = JSON.parse(req.file.buffer.toString('utf8'));
    } catch {
      throw AppError.badRequest('The file is not valid JSON');
    }
    const result = importSchema.safeParse(Array.isArray(parsed) ? { notes: parsed } : parsed);
    if (!result.success) {
      throw AppError.validation(result.error.issues.slice(0, 10).map((i) => ({ field: i.path.join('.'), message: i.message })));
    }
    const notes = await noteService.importMany(req.user.id, result.data.notes);
    res.status(201).json({ success: true, data: { imported: notes.length } });
  },
});
