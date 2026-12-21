/** Operational error with an HTTP status, safe to show to the client. */
export class AppError extends Error {
  constructor(message, statusCode = 500, { code, details } = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code || AppError.codeFor(statusCode);
    this.details = details;
    this.isOperational = true;
  }

  static codeFor(status) {
    return ({ 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT', 413: 'PAYLOAD_TOO_LARGE', 422: 'VALIDATION_ERROR', 429: 'TOO_MANY_REQUESTS' })[status] || 'INTERNAL_ERROR';
  }

  static badRequest(msg, details) { return new AppError(msg, 400, { details }); }
  static unauthorized(msg = 'Authentication required') { return new AppError(msg, 401); }
  static notFound(msg = 'Resource not found') { return new AppError(msg, 404); }
  static conflict(msg) { return new AppError(msg, 409); }
  static validation(details) { return new AppError('Validation failed', 422, { details }); }
}
