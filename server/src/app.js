import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { randomUUID } from 'node:crypto';
import { createRouter } from './routes/index.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthController } from './controllers/authController.js';
import { createNoteController } from './controllers/noteController.js';
import { createUserController } from './controllers/userController.js';

/**
 * Builds the Express app from injected services. Keeping construction separate
 * from server start-up lets tests exercise the full HTTP stack with stubbed services.
 */
export const createApp = ({ services, logger, clientOrigin, isProd = false, rateLimitAuth = true }) => {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // HTTP request/response logging with a correlation id per request.
  app.use(pinoHttp({
    logger,
    genReqId: (req, res) => {
      const id = req.headers['x-request-id'] || randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    customSuccessMessage: (req, res, time) => `${req.method} ${req.url} -> ${res.statusCode} (${Math.round(time)}ms)`,
    customErrorMessage: (req, res) => `${req.method} ${req.url} -> ${res.statusCode}`,
    serializers: {
      req: (req) => ({ id: req.id, method: req.method, url: req.url, ip: req.remoteAddress }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
    autoLogging: { ignore: (req) => req.url === '/api/health' },
  }));

  app.use(helmet());
  app.use(cors({ origin: clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const requireAuth = createAuthMiddleware({ authService: services.authService });
  const controllers = {
    auth: createAuthController({ authService: services.authService, isProd }),
    notes: createNoteController({ noteService: services.noteService }),
    users: createUserController({ userService: services.userService }),
  };

  app.use('/api', createRouter({ controllers, requireAuth, rateLimitAuth }));
  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger, isProd }));

  return app;
};
