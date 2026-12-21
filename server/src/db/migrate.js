/* Creates the database (if missing) and applies schema.sql. Usage: npm run db:migrate */
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const schemaUrl = new URL('./schema.sql', import.meta.url);

const run = async () => {
  const { database, ...connection } = env.db;
  const conn = await mysql.createConnection({ ...connection, multipleStatements: true });
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${database}\``);
    await conn.query(await readFile(schemaUrl, 'utf8'));
    logger.info({ database }, 'Database schema is up to date');
  } finally {
    await conn.end();
  }
};

run().catch((err) => {
  logger.fatal({ err }, 'Migration failed');
  process.exit(1);
});
