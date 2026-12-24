import { Server } from 'socket.io';
import { parseCookie } from 'cookie';
import { AUTH_COOKIE } from '../middleware/auth.js';

/**
 * Real-time updates: each authenticated socket joins a private room `user:<id>`.
 * Note changes from any tab/device are pushed to every session of the same user.
 */
export const attachSockets = ({ httpServer, authService, events, logger, clientOrigin }) => {
  const io = new Server(httpServer, { cors: { origin: clientOrigin, credentials: true } });

  io.use((socket, next) => {
    try {
      const cookies = parseCookie(socket.handshake.headers.cookie || '');
      const token = socket.handshake.auth?.token || cookies[AUTH_COOKIE];
      const payload = authService.verifyToken(token);
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const room = `user:${socket.data.userId}`;
    socket.join(room);
    logger.debug({ userId: socket.data.userId, socketId: socket.id }, 'Socket connected');
    socket.on('disconnect', (reason) => logger.debug({ socketId: socket.id, reason }, 'Socket disconnected'));
  });

  events.on('note:change', ({ type, userId, payload }) => {
    io.to(`user:${userId}`).emit(`note:${type}`, payload);
  });

  return io;
};
