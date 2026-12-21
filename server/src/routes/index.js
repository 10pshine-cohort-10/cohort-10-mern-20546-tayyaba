import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
import {
  registerSchema, loginSchema, noteSchema, noteUpdateSchema, listQuerySchema, idParamSchema, profileSchema,
} from '../validators/schemas.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (
    /json$/i.test(file.mimetype) || file.originalname.endsWith('.json')
      ? cb(null, true)
      : cb(AppError.badRequest('Only .json files can be imported'))
  ),
});

export const createRouter = ({ controllers, requireAuth, rateLimitAuth = true }) => {
  const { auth, notes, users } = controllers;
  const router = Router();

  const authLimiter = rateLimitAuth
    ? rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) => next(new AppError('Too many attempts, please try again in a few minutes', 429)),
    })
    : (_req, _res, next) => next();

  router.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok', uptime: process.uptime() } }));

  // Auth
  router.post('/auth/register', authLimiter, validate(registerSchema), h(auth.register));
  router.post('/auth/login', authLimiter, validate(loginSchema), h(auth.login));
  router.post('/auth/logout', h(auth.logout));
  router.get('/auth/me', requireAuth, h(auth.me));

  // Notes (static paths first so they are not captured by /:id)
  router.get('/notes', requireAuth, validate(listQuerySchema, 'query'), h(notes.list));
  router.get('/notes/tags', requireAuth, h(notes.tags));
  router.get('/notes/export', requireAuth, h(notes.exportNotes));
  router.post('/notes/import', requireAuth, upload.single('file'), h(notes.importNotes));
  router.post('/notes', requireAuth, validate(noteSchema), h(notes.create));
  router.get('/notes/:id', requireAuth, validate(idParamSchema, 'params'), h(notes.get));
  router.put('/notes/:id', requireAuth, validate(idParamSchema, 'params'), validate(noteUpdateSchema), h(notes.update));
  router.patch('/notes/:id/pin', requireAuth, validate(idParamSchema, 'params'), h(notes.togglePin));
  router.delete('/notes/:id', requireAuth, validate(idParamSchema, 'params'), h(notes.remove));

  // Profile
  router.get('/users/me', requireAuth, h(users.profile));
  router.patch('/users/me', requireAuth, validate(profileSchema), h(users.update));

  return router;
};
