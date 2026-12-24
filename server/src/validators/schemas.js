import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Please enter a valid email address').max(191);
const password = z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

export const NOTE_COLORS = ['violet', 'blue', 'green', 'amber', 'rose', 'slate'];

const tags = z.array(z.string().trim().toLowerCase().min(1).max(40)).max(10, 'A note can have at most 10 tags')
  .transform((list) => [...new Set(list)]);

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

// Base shape has no defaults so partial updates never overwrite fields the client did not send.
const noteFields = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Title is too long'),
  content: z.string().max(500_000, 'Note is too large'),
  color: z.enum(NOTE_COLORS),
  isPinned: z.boolean(),
  tags,
});

export const noteSchema = noteFields.extend({
  content: noteFields.shape.content.default(''),
  color: noteFields.shape.color.default('violet'),
  isPinned: noteFields.shape.isPinned.default(false),
  tags: tags.default([]),
});

export const noteUpdateSchema = noteFields.partial().refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  tag: z.string().trim().toLowerCase().max(40).optional(),
  pinned: z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? undefined : v === 'true')),
  sort: z.enum(['updated', 'created', 'title']).default('updated'),
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive('Invalid note id') });

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(280).optional(),
}).refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const importSchema = z.object({
  notes: z.array(noteSchema.extend({ createdAt: z.string().optional(), updatedAt: z.string().optional() }).strip())
    .min(1, 'The file contains no notes').max(500, 'You can import at most 500 notes at once'),
});
