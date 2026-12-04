import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type pg from 'pg';
import { loadConfig } from '../src/config';
import { createLogger } from '../src/logger';
import { createPool, describePgError } from '../src/db/pool';
import { migrate } from '../src/db/migrate';
import { createPgRepositories } from '../src/repositories/pg';
import { makeHarness, expectError, type Harness } from '../test/harness';

/**
 * Smoke test against the real PostgreSQL in server/.env.
 * All rows are created by users whose google_sub starts with RUN and are deleted (CASCADE) at the end.
 */
const RUN = `itest-${Date.now().toString(36)}`;
const cfg = loadConfig();
const logger = createLogger('warn');
let pool: pg.Pool;
let h: Harness;

beforeAll(async () => {
  pool = createPool(cfg.db, logger);
  try {
    await pool.query('SELECT 1');
  } catch (err) {
    logger.error({ ...describePgError(err), host: cfg.db.host, port: cfg.db.port }, 'integration: cannot reach PostgreSQL');
    throw err;
  }
  await migrate(pool, logger);
  h = makeHarness({ repos: createPgRepositories(pool), healthTimeoutMs: 3_000 });
});

afterAll(async () => {
  if (pool) {
    const res = await pool.query('DELETE FROM vk_users WHERE google_sub LIKE $1', [`${RUN}%`]);
    logger.warn({ deletedUsers: res.rowCount }, 'integration cleanup');
    await pool.end();
  }
});

describe('PostgreSQL integration', () => {
  it('migrations are idempotent and all vk_ tables exist', async () => {
    expect(await migrate(pool, logger)).toEqual([]);
    const { rows } = await pool.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_name LIKE 'vk\\_%' ORDER BY 1",
    );
    expect(rows.map((r) => r.table_name)).toEqual(
      expect.arrayContaining(['vk_answers', 'vk_documents', 'vk_progress', 'vk_questions', 'vk_quiz_results', 'vk_schema_migrations', 'vk_users']),
    );
  });

  it('health is ok against the real db', async () => {
    const res = await request(h.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.db).toBe('up');
  });

  it('progress + quiz CRUD', async () => {
    const a = await h.login(`${RUN}-p`);
    await a.put('/api/progress/setup').expect(200);
    await a.put('/api/progress/setup').expect(200);
    const sync = await a.post('/api/progress/sync').send({ items: [{ slug: 'setup', completedAt: '2020-01-01T00:00:00Z' }, { slug: 'pods' }] });
    expect(sync.body.items).toHaveLength(2);
    expect(sync.body.items.find((i: { lessonSlug: string }) => i.lessonSlug === 'setup').completedAt).toBe('2020-01-01T00:00:00.000Z');
    await a.post('/api/quiz-results').send({ lessonSlug: 'pods', score: 3, total: 4 }).expect(201);
    expect((await a.get('/api/progress')).body.quiz[0]).toMatchObject({ lessonSlug: 'pods', bestScore: 3 });
    await a.delete('/api/progress/pods').expect(204);
    expectError(await a.delete('/api/progress/pods'), 404, 'NOT_FOUND');
  });

  it('Q&A CRUD with search, accept, soft delete', async () => {
    const alice = await h.login(`${RUN}-alice`);
    const bob = await h.login(`${RUN}-bob`);
    const marker = `${RUN}_100%`;
    const q = (await alice.post('/api/questions').send({ title: `통합 ${marker}`, body: '본문', lessonSlug: 'pods' })).body.question;
    expect(q.id).toBeTypeOf('number');
    const found = await request(h.app).get(`/api/questions?q=${encodeURIComponent(marker)}`);
    expect(found.body.items.map((x: { id: number }) => x.id)).toEqual([q.id]);
    const ans = (await bob.post(`/api/questions/${q.id}/answers`).send({ body: '답변' })).body.answer;
    const acc = await alice.post(`/api/questions/${q.id}/accept`).send({ answerId: ans.id });
    expect(acc.body.question.acceptedAnswerId).toBe(ans.id);
    const d = await request(h.app).get(`/api/questions/${q.id}`);
    expect(d.body.question).toMatchObject({ viewCount: 1, answerCount: 1 });
    await bob.patch(`/api/answers/${ans.id}`).send({ body: '수정' }).expect(200);
    await bob.delete(`/api/answers/${ans.id}`).expect(204);
    expect((await request(h.app).get(`/api/questions/${q.id}`)).body.question.acceptedAnswerId).toBeNull();
    expect((await bob.get('/api/me/activity')).body.answers).toEqual([]);
    await alice.delete(`/api/questions/${q.id}`).expect(204);
    expectError(await request(h.app).get(`/api/questions/${q.id}`), 404, 'NOT_FOUND');
  });

  it('documents CRUD with file', async () => {
    const a = await h.login(`${RUN}-doc`);
    const created = await a
      .post('/api/documents')
      .field('title', `문서 ${RUN}`)
      .field('category', 'reference')
      .field('tags', `${RUN},k8s`)
      .attach('file', Buffer.from('hello'), { filename: '통합.txt', contentType: 'text/plain' });
    expect(created.status).toBe(201);
    const doc = created.body.document;
    expect(doc.tags).toEqual([RUN, 'k8s']);
    expect((await request(h.app).get(`/api/documents?q=${RUN}`)).body.total).toBe(1);
    const dl = await request(h.app).get(`/api/documents/${doc.id}/file`);
    expect(dl.status).toBe(200);
    await a.patch(`/api/documents/${doc.id}`).send({ summary: '요약 수정', removeFile: true }).expect(200);
    await a.delete(`/api/documents/${doc.id}`).expect(204);
    expectError(await request(h.app).get(`/api/documents/${doc.id}`), 404, 'NOT_FOUND');
  });

  it('health reports 503 when the database is unreachable (real driver)', async () => {
    const deadPool = createPool({ ...cfg.db, host: '127.0.0.1', port: 1 });
    const dead = makeHarness({ repos: createPgRepositories(deadPool, 1_000), healthTimeoutMs: 1_500 });
    const res = await request(dead.app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    await deadPool.end();
  });
});
