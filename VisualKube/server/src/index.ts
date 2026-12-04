import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig, SERVER_ROOT } from './config';
import { createLogger } from './logger';
import { createPool, describePgError } from './db/pool';
import { createPgRepositories } from './repositories/pg';
import { GoogleTokenVerifier } from './auth/tokenVerifier';
import { createApp } from './app';

const config = loadConfig();
const logger = createLogger(config.logLevel);
const pool = createPool(config.db, logger);
const repos = createPgRepositories(pool);

const hubFile = path.resolve(SERVER_ROOT, '../../server/src/mount.ts');
let beforeNotFound: ((app: import('express').Express) => void) | undefined;
if (fs.existsSync(hubFile)) {
  try {
    const hub = await import(pathToFileURL(hubFile).href);
    await hub.prepareHub(pool, logger);
    beforeNotFound = (expressApp) => hub.attachLearnHub(expressApp, pool, logger);
  } catch (err) {
    logger.error({ msg: (err as Error).message }, 'learnhub routes not attached');
  }
}

const app = createApp({
  config,
  repos,
  verifier: new GoogleTokenVerifier(config.googleClientId),
  logger,
  beforeNotFound,
});

repos.ping().then(
  () => logger.info({ host: config.db.host, database: config.db.database }, 'database reachable'),
  (err) => logger.error(describePgError(err), 'database unreachable at startup (health will report degraded)'),
);

const server = app.listen(config.port, () => {
  logger.info(
    { port: config.port, devLogin: config.devLoginEnabled, origins: config.allowedOrigins, googleClientConfigured: !!config.googleClientId },
    'visualkube api listening',
  );
});

const shutdown = (signal: string) => {
  logger.info({ signal }, 'shutting down');
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 5_000).unref();
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
