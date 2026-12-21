import { AppError } from '../utils/AppError.js';

export const AUTH_COOKIE = 'inkwell_token';

/** Pulls a JWT from the httpOnly cookie or an "Authorization: Bearer" header. */
export const extractToken = (req) => {
  const header = req.headers?.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[AUTH_COOKIE];
};

/** Factory so the token verifier can be injected in tests. */
export const createAuthMiddleware = ({ authService }) => (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next(AppError.unauthorized());
  try {
    const payload = authService.verifyToken(token);
    req.user = { id: payload.sub, email: payload.email };
    req.log?.setBindings?.({ userId: payload.sub });
    return next();
  } catch {
    return next(AppError.unauthorized('Your session has expired. Please log in again.'));
  }
};
