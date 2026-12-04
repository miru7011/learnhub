import type { RequestHandler } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { AppError, sendError } from '../errors';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF mitigation on top of SameSite=Lax: state-changing requests that carry an Origin
 * (all modern browsers do for POST/PUT/PATCH/DELETE) must come from the allow list.
 * Requests without Origin (curl, server-to-server) are allowed; they cannot ride a victim's cookie cross-site.
 */
export function originGuard(allowed: string[]): RequestHandler {
  const set = new Set(allowed.map((o) => o.toLowerCase()));
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const origin = req.get('origin');
    if (origin && origin !== 'null' && !set.has(origin.toLowerCase())) {
      req.log?.warn({ origin }, 'origin rejected');
      return sendError(res, new AppError('FORBIDDEN', '허용되지 않은 출처의 요청입니다.'));
    }
    if (origin === 'null') return sendError(res, new AppError('FORBIDDEN', '허용되지 않은 출처의 요청입니다.'));
    next();
  };
}

export function limiter(opts: { windowMs: number; limit: number; disabled: boolean; onlyWrites?: boolean }): RequestHandler {
  if (opts.disabled) return (_req, _res, next) => next();
  return rateLimit({
    windowMs: opts.windowMs,
    limit: opts.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => (req.user ? `u:${req.user.id}` : ipKeyGenerator(req.ip ?? '0.0.0.0')),
    skip: (req) => (opts.onlyWrites ? SAFE_METHODS.has(req.method) : false),
    handler: (_req, res) => sendError(res, new AppError('RATE_LIMITED', '요청이 너무 많습니다. 잠시 후 다시 시도하세요.')),
  });
}
