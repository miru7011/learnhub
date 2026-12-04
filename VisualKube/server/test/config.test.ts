import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import pino from 'pino';
import { loadConfig } from '../src/config';
import { REDACT_PATHS } from '../src/logger';
import { likePattern } from '../src/repositories/pg';
import { readMigrations } from '../src/db/migrate';

const tmpEnv = (content: string) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-env-'));
  const file = path.join(dir, '.env');
  fs.writeFileSync(file, content);
  return file;
};

describe('config', () => {
  it('keeps special characters in passwords literal (no $ expansion)', () => {
    const file = tmpEnv(`PGPASSWORD='p@ss$HOME%%!x'\nJWT_SECRET=${'s'.repeat(40)}\n`);
    const cfg = loadConfig({}, file);
    expect(cfg.db.password).toBe('p@ss$HOME%%!x');
  });

  it('dev login is forced off in production', () => {
    const file = tmpEnv(`JWT_SECRET=${'s'.repeat(40)}\nAUTH_DEV_LOGIN=true\n`);
    expect(loadConfig({}, file).devLoginEnabled).toBe(true);
    expect(loadConfig({ NODE_ENV: 'production' }, file).devLoginEnabled).toBe(false);
  });

  it('process env overrides file; missing/short JWT secret fails clearly without echoing values', () => {
    const file = tmpEnv(`JWT_SECRET=short\nPGPASSWORD=topsecret\n`);
    expect(() => loadConfig({}, file)).toThrow(/JWT_SECRET/);
    try {
      loadConfig({}, file);
    } catch (e) {
      expect(String(e)).not.toContain('topsecret');
    }
    expect(loadConfig({ JWT_SECRET: 'x'.repeat(40), PORT: '9999' }, file).port).toBe(9999);
  });

  it('defaults allowed origins to localhost:8703 and parses ADMIN_EMAILS', () => {
    const file = tmpEnv(`JWT_SECRET=${'s'.repeat(40)}\nADMIN_EMAILS= A@x.com , b@y.com,\n`);
    const cfg = loadConfig({}, file);
    expect(cfg.allowedOrigins).toContain('http://localhost:8703');
    expect(cfg.adminEmails).toEqual(['a@x.com', 'b@y.com']);
  });
});

describe('logger redaction', () => {
  it('masks cookies, passwords and credentials', () => {
    let out = '';
    const sink = new Writable({
      write(chunk, _enc, cb) {
        out += chunk.toString();
        cb();
      },
    });
    const log = pino({ redact: { paths: REDACT_PATHS, censor: '[REDACTED]' } }, sink);
    log.info({ req: { headers: { cookie: 'vk_session=abc' } }, db: { password: 'pw1' }, credential: 'tok', body: { password: 'pw2' } }, 'x');
    expect(out).not.toMatch(/abc|pw1|pw2|tok"/);
    expect(out).toContain('[REDACTED]');
  });
});

describe('sql helpers', () => {
  it('escapes LIKE wildcards', () => {
    expect(likePattern('100%_\\')).toBe('%100\\%\\_\\\\%');
  });
  it('migrations are ordered and use only vk_ objects', () => {
    const ms = readMigrations();
    expect(ms.length).toBeGreaterThan(0);
    for (const m of ms) {
      const tables = [...m.sql.matchAll(/(?:CREATE TABLE IF NOT EXISTS|ALTER TABLE|REFERENCES|ON)\s+([a-z_]+)/gi)].map((x) => x[1]!.toLowerCase());
      for (const t of tables) if (!['delete', 'conflict'].includes(t)) expect(t.startsWith('vk_')).toBe(true);
      expect(m.sql).not.toMatch(/DROP\s+TABLE/i);
    }
  });
});
