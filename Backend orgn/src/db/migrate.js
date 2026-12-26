import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const migrationsDirectory = fileURLToPath(new URL('./migrations/', import.meta.url));

async function runMigrations() {
  const connection = await pool.getConnection();

  try {
    const createMigrationsTable = [
      'CREATE TABLE IF NOT EXISTS schema_migrations (',
      'migration_id VARCHAR(120) NOT NULL,',
      'applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),',
      'PRIMARY KEY (migration_id)',
      ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
    ].join(' ');
    await connection.query(createMigrationsTable);

    const [appliedRows] = await connection.query(
      'SELECT migration_id FROM schema_migrations',
    );
    const applied = new Set(appliedRows.map((row) => row.migration_id));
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
      for (const statement of statements) {
        await connection.query(statement);
      }

      await connection.execute(
        'INSERT INTO schema_migrations (migration_id) VALUES (?)',
        [migrationId],
      );
      console.log('Applied migration ' + migrationId);
    }
  } finally {
    connection.release();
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


