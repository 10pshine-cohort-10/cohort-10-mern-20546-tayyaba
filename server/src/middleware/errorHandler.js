import { AppError } from '../utils/AppError.js';

export const notFoundHandler = (req, _res, next) => next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));

/** Maps known library errors onto AppErrors so the client always gets a meaningful message. */
export const normalizeError = (err) => {
  if (err instanceof AppError) return err;
  if (err?.type === 'entity.parse.failed') return AppError.badRequest('Request body is not valid JSON');
  if (err?.type === 'entity.too.large') return new AppError('Request body is too large', 413);
  if (err?.code === 'ER_DUP_ENTRY') return AppError.conflict('A record with these details already exists');
  if (err?.code === 'LIMIT_FILE_SIZE') return new AppError('File is too large (max 2 MB)', 413);
  if (err?.code === 'ECONNREFUSED' || err?.code === 'PROTOCOL_CONNECTION_LOST') {
    return new AppError('Database is unavailable, please try again shortly', 503, { code: 'SERVICE_UNAVAILABLE' });
  }
  return new AppError('Something went wrong on our side', 500);
};

/**
 * Global exception handler. Logs every error through Pino (warn for 4xx, error for 5xx)
 * and returns a consistent JSON envelope. Stack traces never leak in production.
 */
export const createErrorHandler = ({ logger, isProd = false }) => (err, req, res, _next) => {
  const appError = normalizeError(err);
  const log = req.log || logger;
  const context = { err, statusCode: appError.statusCode, code: appError.code, path: req.originalUrl, method: req.method, userId: req.user?.id };

  if (appError.statusCode >= 500) log.error(context, 'Unhandled server error');
  else log.warn(context, appError.message);

  res.status(appError.statusCode).json({
    success: false,
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details && { details: appError.details }),
      ...(!isProd && appError.statusCode >= 500 && { stack: err?.stack }),
    },
  });
};
