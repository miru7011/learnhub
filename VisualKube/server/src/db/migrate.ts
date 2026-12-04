import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import type { Logger } from '../logger';

export const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');
const LOCK_KEY = 7_037_041; // arbitrary constant for pg_advisory_lock, unique to VisualKube

export interface MigrationFile {
  version: string;
  file: string;
  sql: string;
}

export function readMigrations(dir = MIGRATIONS_DIR): MigrationFile[] {
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f))
    .sort()
    .map((file) => ({ version: file.replace(/\.sql$/, ''), file, sql: fs.readFileSync(path.join(dir, file), 'utf8') }));
}

/** Applies pending migrations in order, each in its own transaction. Idempotent and safe to run concurrently. */
export async function migrate(pool: pg.Pool, logger?: Logger, dir = MIGRATIONS_DIR): Promise<string[]> {
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    await client.query(`CREATE TABLE IF NOT EXISTS vk_schema_migrations (
      version    VARCHAR(100) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    const { rows } = await client.query<{ version: string }>('SELECT version FROM vk_schema_migrations');
    const done = new Set(rows.map((r) => r.version));
    for (const m of readMigrations(dir)) {
      if (done.has(m.version)) {
        logger?.debug({ version: m.version }, 'migration already applied');
        continue;
      }
      logger?.info({ version: m.version }, 'applying migration');
      try {
        await client.query('BEGIN');
        await client.query(m.sql);
        await client.query('INSERT INTO vk_schema_migrations (version) VALUES ($1)', [m.version]);
        await client.query('COMMIT');
        applied.push(m.version);
      } catch (err) {
        await client.query('ROLLBACK');
        logger?.error({ version: m.version, msg: (err as Error).message }, 'migration failed');
        throw err;
      }
    }
    return applied;
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {});
    client.release();
  }
}
