import pg from 'pg';
import type { AppConfig } from '../config';
import type { Logger } from '../logger';

/** Creates a pg Pool from discrete fields (never a URL: the password contains URL-reserved characters). */
export function createPool(cfg: AppConfig['db'], logger?: Logger): pg.Pool {
  const pool = new pg.Pool({
    host: cfg.host,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    max: 10,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 15_000,
    application_name: 'visualkube-server',
  });
  pool.on('error', (err) => {
    // Idle client errors (network drop). Message only: pg errors do not include the password.
    logger?.error({ code: (err as { code?: string }).code, msg: err.message }, 'pg pool error');
  });
  return pool;
}

/** Describes a connection failure without leaking credentials. */
export function describePgError(err: unknown): { code?: string; message: string } {
  const e = err as { code?: string; message?: string };
  return { code: e?.code, message: e?.message ?? String(err) };
}
