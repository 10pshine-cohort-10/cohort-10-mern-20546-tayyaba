import http from 'node:http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { getPool, verifyConnection, closePool } from './config/db.js';
import { buildContainer } from './container.js';
import { createApp } from './app.js';
import { attachSockets } from './sockets/index.js';

const start = async () => {
  await verifyConnection();
  const { services, events } = buildContainer({ db: getPool(), logger, jwt: env.jwt });
  const app = createApp({ services, logger, clientOrigin: env.clientOrigin, isProd: env.isProd });
  const httpServer = http.createServer(app);
  attachSockets({ httpServer, authService: services.authService, events, logger, clientOrigin: env.clientOrigin });

  httpServer.listen(env.port, () => logger.info(`Notarang API listening on http://localhost:${env.port}`));

  const shutdown = (signal) => {
    logger.info({ signal }, 'Shutting down gracefully');
    httpServer.close(async () => {
      await closePool();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

// Last-resort handlers: log through Pino before the process dies.
process.on('unhandledRejection', (reason) => logger.error({ err: reason }, 'Unhandled promise rejection'));
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  process.exit(1);
});

start().catch((err) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
