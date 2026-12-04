import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import pino from 'pino';
import type { AppConfig } from '../src/config';
import { createApp } from '../src/app';
import { createMemoryRepositories } from '../src/repositories/memory';
import { InvalidTokenError, type TokenVerifier, type VerifiedIdentity } from '../src/auth/tokenVerifier';
import type { Repositories } from '../src/repositories/types';

export const ORIGIN = 'http://localhost:8703';

/** Fake Google verifier: credential "good:<sub>:<email>[:unverified]" is accepted, anything else rejected. */
export class FakeVerifier implements TokenVerifier {
  calls = 0;
  async verify(credential: string): Promise<VerifiedIdentity> {
    this.calls++;
    const m = /^good:([\w-]+):([^:]+)(:unverified)?$/.exec(credential);
    if (!m) throw new InvalidTokenError('bad token');
    return { sub: m[1]!, email: m[2]!, emailVerified: !m[3], name: `사용자 ${m[1]}`, picture: null };
  }
}

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: 'test',
    port: 0,
    db: { host: 'x', port: 1, database: 'x', user: 'x', password: 'x' },
    googleClientId: 'test-client',
    jwtSecret: 'test-secret-test-secret-test-secret-test-secret',
    adminEmails: ['admin@example.com'],
    devLoginEnabled: true,
    allowedOrigins: [ORIGIN],
    uploadDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vk-upload-')),
    logLevel: 'silent',
    rateLimitDisabled: true,
    cookieSecure: false,
    ...overrides,
  };
}

export interface Harness {
  app: ReturnType<typeof createApp>;
  repos: Repositories & { setPingMode?: (m: 'up' | 'down' | 'hang') => void };
  config: AppConfig;
  verifier: FakeVerifier;
  /** Logs in through the Google endpoint and returns an agent carrying the session cookie. */
  login(sub: string, email?: string): Promise<request.Agent>;
  anon(): request.Agent;
}

export function makeHarness(opts: { config?: Partial<AppConfig>; repos?: Repositories; healthTimeoutMs?: number } = {}): Harness {
  const config = testConfig(opts.config);
  const repos = opts.repos ?? createMemoryRepositories();
  const verifier = new FakeVerifier();
  const app = createApp({ config, repos, verifier, logger: pino({ level: 'silent' }), healthTimeoutMs: opts.healthTimeoutMs ?? 300 });
  return {
    app,
    repos,
    config,
    verifier,
    anon: () => request.agent(app).set('Origin', ORIGIN),
    async login(sub, email = `${sub}@example.com`) {
      const agent = request.agent(app).set('Origin', ORIGIN);
      const res = await agent.post('/api/auth/google').send({ credential: `good:${sub}:${email}` });
      if (res.status !== 200) throw new Error(`login failed ${res.status} ${JSON.stringify(res.body)}`);
      return agent;
    },
  };
}

export function expectError(res: request.Response, status: number, code: string) {
  if (res.status !== status || res.body?.error?.code !== code) {
    throw new Error(`expected ${status} ${code}, got ${res.status} ${JSON.stringify(res.body)}`);
  }
}
