import mysql from 'mysql2/promise';
import { env } from './env.js';
import { logger } from './logger.js';

let pool;

/** Lazily creates a single shared MySQL connection pool. */
export const getPool = () => {
  if (!pool) {
    pool = mysql.createPool({
      ...env.db,
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: true,
      dateStrings: false,
      timezone: 'Z',
    });
    logger.info({ host: env.db.host, database: env.db.database }, 'MySQL pool created');
  }
  return pool;
};

export const verifyConnection = async () => {
  const conn = await getPool().getConnection();
  try {
    await conn.ping();
    logger.info('MySQL connection verified');
  } finally {
    conn.release();
  }
};

export const closePool = async () => {
  if (pool) {
    await pool.end();
    pool = undefined;
    logger.info('MySQL pool closed');
  }
};
