import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeHarness, expectError, ORIGIN } from './harness';
import { createMemoryRepositories } from '../src/repositories/memory';
import { signSession, verifySession } from '../src/auth/session';

describe('GET /api/health', () => {
  it('200 when db is up', async () => {
    const h = makeHarness();
    const res = await request(h.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('503 degraded when db is down', async () => {
    const repos = createMemoryRepositories({ pingMode: 'down' });
    const res = await request(makeHarness({ repos }).app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'degraded', db: 'down' });
  });

  it('503 when db ping hangs (timeout)', async () => {
    const repos = createMemoryRepositories({ pingMode: 'hang' });
    const started = Date.now();
    const res = await request(makeHarness({ repos, healthTimeoutMs: 150 }).app).get('/api/health');
    expect(res.status).toBe(503);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it('propagates a valid x-request-id and replaces an invalid one', async () => {
    const h = makeHarness();
    const ok = await request(h.app).get('/api/health').set('x-request-id', 'abc-123');
    expect(ok.headers['x-request-id']).toBe('abc-123');
    const bad = await request(h.app).get('/api/health').set('x-request-id', '<script>');
    expect(bad.headers['x-request-id']).not.toBe('<script>');
  });

  it('unknown api returns consistent error shape', async () => {
    const res = await request(makeHarness().app).get('/api/nope');
    expectError(res, 404, 'NOT_FOUND');
  });
});

describe('auth', () => {
  it('google login sets httpOnly SameSite=Lax cookie and /me returns user', async () => {
    const h = makeHarness();
    const res = await h.anon().post('/api/auth/google').send({ credential: 'good:sub1:a@example.com' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'a@example.com', role: 'user' });
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/vk_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Max-Age=604800/);

    const agent = await h.login('sub1', 'a@example.com');
    const me = await agent.get('/api/auth/me');
    expect(me.body.user.email).toBe('a@example.com');
  });

  it('admin role from ADMIN_EMAILS', async () => {
    const h = makeHarness();
    const agent = await h.login('adm', 'Admin@Example.com');
    expect((await agent.get('/api/auth/me')).body.user.role).toBe('admin');
  });

  it('rejects invalid token (401), missing credential (400), unverified email (403)', async () => {
    const h = makeHarness();
    expectError(await h.anon().post('/api/auth/google').send({ credential: 'garbage-token-xyz' }), 401, 'UNAUTHORIZED');
    expectError(await h.anon().post('/api/auth/google').send({}), 400, 'VALIDATION_FAILED');
    expectError(await h.anon().post('/api/auth/google').send({ credential: 'good:x:x@e.com:unverified' }), 403, 'FORBIDDEN');
  });

  it('malformed JSON returns 400', async () => {
    const h = makeHarness();
    const res = await h.anon().post('/api/auth/google').set('Content-Type', 'application/json').send('{"credential":');
    expectError(res, 400, 'BAD_REQUEST');
  });

  it('/me is null without cookie, with tampered cookie, and after logout', async () => {
    const h = makeHarness();
    expect((await request(h.app).get('/api/auth/me')).body.user).toBeNull();
    const tampered = await request(h.app).get('/api/auth/me').set('Cookie', 'vk_session=abc.def.ghi');
    expect(tampered.body.user).toBeNull();
    const agent = await h.login('s2');
    await agent.post('/api/auth/logout').expect(200);
    expect((await agent.get('/api/auth/me')).body.user).toBeNull();
  });

  it('session token signed with another secret is ignored', () => {
    const token = signSession({ id: 1, role: 'user' }, 'secret-one-secret-one-secret-one-x');
    expect(verifySession(token, 'secret-one-secret-one-secret-one-x')).toEqual({ uid: 1, role: 'user' });
    expect(verifySession(token, 'another-secret-another-secret-12345')).toBeNull();
  });

  it('dev-login works only when enabled', async () => {
    const on = makeHarness();
    const res = await on.anon().post('/api/auth/dev-login').send({ email: 'e2e@visualkube.test', name: 'E2E' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('e2e@visualkube.test');

    const off = makeHarness({ config: { devLoginEnabled: false } });
    expectError(await off.anon().post('/api/auth/dev-login').send({}), 404, 'NOT_FOUND');
  });

  it('origin guard blocks cross-site writes but allows same-origin and no-origin', async () => {
    const h = makeHarness();
    const evil = await request(h.app).post('/api/auth/logout').set('Origin', 'https://evil.example');
    expectError(evil, 403, 'FORBIDDEN');
    expectError(await request(h.app).post('/api/auth/logout').set('Origin', 'null'), 403, 'FORBIDDEN');
    expect((await request(h.app).post('/api/auth/logout').set('Origin', ORIGIN)).status).toBe(200);
    expect((await request(h.app).post('/api/auth/logout')).status).toBe(200);
    // GET is never blocked
    expect((await request(h.app).get('/api/health').set('Origin', 'https://evil.example')).status).toBe(200);
  });

  it('auth endpoint is rate limited when enabled', async () => {
    const h = makeHarness({ config: { rateLimitDisabled: false } });
    let last = 0;
    for (let i = 0; i < 22; i++) last = (await request(h.app).post('/api/auth/google').send({ credential: 'nope-nope-nope' })).status;
    expect(last).toBe(429);
  });

  it('security headers present (helmet)', async () => {
    const res = await request(makeHarness().app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
