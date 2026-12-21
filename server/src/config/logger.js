import pino from 'pino';
import { env } from './env.js';

/**
 * Application-wide Pino logger.
 * - Pretty, colourised output in development
 * - Structured JSON in production (ready for log shippers)
 * - Sensitive fields are redacted everywhere
 */
export const logger = pino({
  level: env.logLevel,
  base: { service: 'inkwell-notes-api', env: env.nodeEnv },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.password_hash',
      '*.token',
    ],
    censor: '[REDACTED]',
  },
  transport: !env.isProd && !env.isTest
    ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname,service,env' } }
    : undefined,
});

export default logger;
