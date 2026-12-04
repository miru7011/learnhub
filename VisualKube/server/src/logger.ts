import pino, { type Logger } from 'pino';

/** Paths that must never reach logs. */
export const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
  'password',
  '*.password',
  'credential',
  '*.credential',
  'token',
  '*.token',
  'db.password',
];

export function createLogger(level = 'info'): Logger {
  return pino({
    level,
    base: { service: 'visualkube-server' },
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

export type { Logger };
