import { loadConfig } from '../config';
import { createLogger } from '../logger';
import { createPool, describePgError } from './pool';
import { migrate } from './migrate';

const cfg = loadConfig();
const logger = createLogger(cfg.logLevel);
const pool = createPool(cfg.db, logger);

try {
  logger.info({ host: cfg.db.host, port: cfg.db.port, database: cfg.db.database }, 'running migrations');
  const applied = await migrate(pool, logger);
  logger.info({ applied, count: applied.length }, applied.length ? 'migrations applied' : 'schema up to date');
  await pool.end();
  process.exit(0);
} catch (err) {
  logger.error(describePgError(err), 'migration run failed');
  await pool.end().catch(() => {});
  process.exit(1);
}
