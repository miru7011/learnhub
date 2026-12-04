import crypto from 'node:crypto';
import express, { type Express } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import type { AppConfig } from './config';
import type { Logger } from './logger';
import type { Repositories } from './repositories/types';
import type { TokenVerifier } from './auth/tokenVerifier';
import { createServices } from './services';
import { sessionMiddleware } from './auth/session';
import { createApiRouter } from './routes/api';
import { errorHandler, notFoundHandler } from './errors';
import { limiter, originGuard } from './middleware/security';

export interface AppDeps {
  config: AppConfig;
  repos: Repositories;
  verifier: TokenVerifier;
  logger: Logger;
  healthTimeoutMs?: number;
  /** LearnHub course routes, registered before the 404 handler. */
  beforeNotFound?: (app: Express) => void;
}

export function createApp({ config, repos, verifier, logger, healthTimeoutMs, beforeNotFound }: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  // Next.js rewrites proxy from localhost; trust loopback so req.ip is the real client for rate limiting.
  app.set('trust proxy', 'loopback');

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const rid = typeof incoming === 'string' && /^[\w-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID();
        res.setHeader('X-Request-Id', rid);
        return rid;
      },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());
  app.use('/api', originGuard(config.allowedOrigins));
  app.use('/api', sessionMiddleware(config.jwtSecret, (id) => repos.users.findById(id)));
  app.use('/api', limiter({ windowMs: 60_000, limit: 600, disabled: config.rateLimitDisabled }));

  const services = createServices({ repos, verifier, adminEmails: config.adminEmails, logger });
  app.use('/api', createApiRouter({ config, repos, services, healthTimeoutMs }));
  beforeNotFound?.(app);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
