import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const migrationsDirectory = fileURLToPath(new URL('./migrations/', import.meta.url));

async function runMigrations() {
  const client = await pool.connect();

  try {
    const createMigrationsTable = [
      'CREATE TABLE IF NOT EXISTS schema_migrations (',
      'migration_id VARCHAR(120) PRIMARY KEY,',
      'applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP',
      ')',
    ].join(' ');
    await client.query(createMigrationsTable);

    const result = await client.query(
      'SELECT migration_id FROM schema_migrations',
    );
    const applied = new Set(result.rows.map((row) => row.migration_id));
    const files = (await readdir(migrationsDirectory))
      .filter((name) => name.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const migrationId = file.slice(0, -4);
      if (applied.has(migrationId)) {
        console.log('Skipping already applied migration ' + migrationId);
        continue;
      }

      const source = await readFile(
        new URL('./migrations/' + file, import.meta.url),
        'utf8',
      );
      const statements = source
        .split('\n')
        .filter((line) => !line.trimStart().startsWith('--'))
        .join('\n')
        .split(';')
        .map((statement) => statement.trim())
        .filter(Boolean);

      if (statements.length === 0) {
        throw new Error('Migration ' + migrationId + ' contains no SQL statements.');
      }

      console.log('Applying migration ' + migrationId);
      await client.query('BEGIN');
      try {
        for (const statement of statements) {
          await client.query(statement);
        }
        await client.query(
          'INSERT INTO schema_migrations (migration_id) VALUES ($1)',
          [migrationId],
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
      console.log('Applied migration ' + migrationId);
    }
  } finally {
    client.release();
  }
}

try {
  await runMigrations();
} catch (error) {
  console.error('Database migration failed.', error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
