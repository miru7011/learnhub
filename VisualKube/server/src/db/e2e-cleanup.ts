/**
 * Removes data created by E2E runs: users whose google_sub starts with "dev:e2e-" (dev-login accounts used by Playwright).
 * Rows cascade (progress, quiz, questions, answers, documents); their uploaded files are deleted from disk.
 * Never touches real Google users (google_sub without the "dev:" prefix) or non-vk_ tables.
 */
import { loadConfig } from '../config';
import { createLogger } from '../logger';
import { createPool, describePgError } from './pool';
import { removeStoredFile } from '../storage/files';

const PATTERN = 'dev:e2e-%';
const cfg = loadConfig();
const logger = createLogger(cfg.logLevel === 'debug' ? 'info' : cfg.logLevel);
const pool = createPool(cfg.db, logger);

try {
  const files = await pool.query<{ file_path: string }>(
    `SELECT d.file_path FROM vk_documents d JOIN vk_users u ON u.id = d.user_id
     WHERE u.google_sub LIKE $1 AND d.file_path IS NOT NULL`,
    [PATTERN],
  );
  for (const f of files.rows) await removeStoredFile(cfg.uploadDir, f.file_path);
  const res = await pool.query('DELETE FROM vk_users WHERE google_sub LIKE $1', [PATTERN]);
  logger.info({ deletedUsers: res.rowCount, deletedFiles: files.rowCount }, 'e2e cleanup done');
  await pool.end();
  process.exit(0);
} catch (err) {
  logger.error(describePgError(err), 'e2e cleanup failed');
  await pool.end().catch(() => {});
  process.exit(1);
}
