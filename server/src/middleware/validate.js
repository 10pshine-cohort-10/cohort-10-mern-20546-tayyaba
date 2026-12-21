import { AppError } from '../utils/AppError.js';

/**
 * Validates req[source] against a Zod schema and replaces it with the parsed value.
 * Parsed query/params are stored on req.validated because Express 5 makes req.query read-only.
 */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.') || source, message: i.message }));
    return next(AppError.validation(details));
  }
  req.validated = { ...req.validated, [source]: result.data };
  if (source === 'body') req.body = result.data;
  return next();
};
