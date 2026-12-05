import pg from 'pg';
import { env } from '../config/env.js';

// NUMERIC -> number (los precios y cantidades caben de sobra en un double).
pg.types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
// DATE -> 'YYYY-MM-DD' tal cual, sin conversión de zona horaria.
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  ssl: env.databaseSsl ? { rejectUnauthorized: false } : false,
  max: 10,
});

export const query = (text, params) => pool.query(text, params);

export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
