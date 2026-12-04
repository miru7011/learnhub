import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

export const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const boolStr = z
  .string()
  .optional()
  .transform((v) => (v ?? '').trim().toLowerCase() === 'true');

const csv = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

const EnvSchema = z.object({
  NODE_ENV: z.string().optional().default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8704),
  PGHOST: z.string().min(1).default('localhost'),
  PGPORT: z.coerce.number().int().min(1).max(65535).default(5432),
  PGDATABASE: z.string().min(1).default('postgres'),
  PGUSER: z.string().min(1).default('postgres'),
  PGPASSWORD: z.string().default(''),
  GOOGLE_CLIENT_ID: z.string().default(''),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET은 32자 이상이어야 합니다'),
  ADMIN_EMAILS: csv,
  AUTH_DEV_LOGIN: boolStr,
  ALLOWED_ORIGINS: csv,
  UPLOAD_DIR: z.string().optional(),
  LOG_LEVEL: z.string().optional(),
  RATE_LIMIT_DISABLED: boolStr,
});

export interface AppConfig {
  nodeEnv: string;
  port: number;
  db: { host: string; port: number; database: string; user: string; password: string };
  googleClientId: string;
  jwtSecret: string;
  adminEmails: string[];
  devLoginEnabled: boolean;
  allowedOrigins: string[];
  uploadDir: string;
  logLevel: string;
  rateLimitDisabled: boolean;
  cookieSecure: boolean;
}

/** Loads server/.env (without variable expansion) and validates. Never logs secret values. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env, envFile = path.join(SERVER_ROOT, '.env')): AppConfig {
  const merged: Record<string, string | undefined> = {};
  if (fs.existsSync(envFile)) {
    // dotenv.parse does not perform $VAR expansion, so passwords with $ or % stay literal.
    Object.assign(merged, dotenv.parse(fs.readFileSync(envFile)));
  }
  // Real environment variables override the file.
  for (const [k, v] of Object.entries(env)) if (v !== undefined) merged[k] = v;

  const parsed = EnvSchema.safeParse(merged);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`환경 변수 설정 오류 — ${fields}`);
  }
  const e = parsed.data;
  const isProd = e.NODE_ENV === 'production';
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    db: { host: e.PGHOST, port: e.PGPORT, database: e.PGDATABASE, user: e.PGUSER, password: e.PGPASSWORD },
    googleClientId: e.GOOGLE_CLIENT_ID,
    jwtSecret: e.JWT_SECRET,
    adminEmails: e.ADMIN_EMAILS.map((s) => s.toLowerCase()),
    devLoginEnabled: e.AUTH_DEV_LOGIN && !isProd,
    allowedOrigins: e.ALLOWED_ORIGINS.length
      ? e.ALLOWED_ORIGINS
      : ['http://localhost:8703', 'http://127.0.0.1:8703'],
    uploadDir: path.resolve(SERVER_ROOT, e.UPLOAD_DIR ?? 'uploads'),
    logLevel: e.LOG_LEVEL ?? (isProd ? 'info' : 'debug'),
    rateLimitDisabled: e.RATE_LIMIT_DISABLED,
    cookieSecure: isProd,
  };
}
