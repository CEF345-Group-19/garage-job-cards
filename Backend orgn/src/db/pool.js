import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;
const requiredVariables = ['DB_HOST', 'DB_USER', 'DB_NAME'];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);

if (missingVariables.length > 0) {
  throw new Error('Missing database configuration: ' + missingVariables.join(', '));
}

const port = Number(process.env.DB_PORT ?? 5432);
const connectionLimit = Number(process.env.DB_CONNECTION_LIMIT ?? 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('DB_PORT must be an integer between 1 and 65535.');
}

if (!Number.isInteger(connectionLimit) || connectionLimit < 1) {
  throw new Error('DB_CONNECTION_LIMIT must be a positive integer.');
}

export const pool = new Pool({
  host: process.env.DB_HOST,
  port,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME,
  max: connectionLimit,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
});
