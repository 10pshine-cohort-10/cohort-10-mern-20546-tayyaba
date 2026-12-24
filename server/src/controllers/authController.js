import { AUTH_COOKIE } from '../middleware/auth.js';

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

export const cookieOptions = (isProd) => ({
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax',
  maxAge: SEVEN_DAYS,
  path: '/',
});

export const createAuthController = ({ authService, isProd = false }) => ({
  async register(req, res) {
    const { user, token } = await authService.register(req.body);
    res.cookie(AUTH_COOKIE, token, cookieOptions(isProd));
    res.status(201).json({ success: true, data: { user } });
  },

  async login(req, res) {
    const { user, token } = await authService.login(req.body);
    res.cookie(AUTH_COOKIE, token, cookieOptions(isProd));
    res.json({ success: true, data: { user } });
  },

  logout(req, res) {
    req.log?.info({ userId: req.user?.id }, 'User logged out');
    res.clearCookie(AUTH_COOKIE, { ...cookieOptions(isProd), maxAge: undefined });
    res.json({ success: true, data: { message: 'Logged out' } });
  },

  async me(req, res) {
    const user = await authService.getCurrentUser(req.user.id);
    res.json({ success: true, data: { user } });
  },
});
