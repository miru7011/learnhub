import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeHarness, expectError } from './harness';

describe('progress & quiz', () => {
  it('requires auth', async () => {
    const h = makeHarness();
    expectError(await request(h.app).get('/api/progress'), 401, 'UNAUTHORIZED');
    expectError(await h.anon().put('/api/progress/setup'), 401, 'UNAUTHORIZED');
    expectError(await h.anon().post('/api/quiz-results').send({ lessonSlug: 'a', score: 1, total: 2 }), 401, 'UNAUTHORIZED');
  });

  it('empty list initially, complete is idempotent, delete works, delete missing is 404', async () => {
    const h = makeHarness();
    const a = await h.login('p1');
    expect((await a.get('/api/progress')).body).toEqual({ items: [], quiz: [] });
    const first = await a.put('/api/progress/cluster-architecture');
    expect(first.status).toBe(200);
    const second = await a.put('/api/progress/cluster-architecture');
    expect(second.body.item.completedAt).toBe(first.body.item.completedAt);
    expect((await a.get('/api/progress')).body.items).toHaveLength(1);
    expect((await a.delete('/api/progress/cluster-architecture')).status).toBe(204);
    expectError(await a.delete('/api/progress/cluster-architecture'), 404, 'NOT_FOUND');
  });

  it('rejects invalid slugs', async () => {
    const a = await makeHarness().login('p2');
    expectError(await a.put('/api/progress/Bad_Slug'), 400, 'VALIDATION_FAILED');
    expectError(await a.put(`/api/progress/${'a'.repeat(101)}`), 400, 'VALIDATION_FAILED');
  });

  it('progress is per user', async () => {
    const h = makeHarness();
    const a = await h.login('pa');
    const b = await h.login('pb');
    await a.put('/api/progress/setup');
    expect((await b.get('/api/progress')).body.items).toEqual([]);
  });

  it('sync merges guest items keeping earliest timestamp and clamps future dates', async () => {
    const h = makeHarness();
    const a = await h.login('ps');
    await a.put('/api/progress/setup');
    const early = '2020-01-01T00:00:00.000Z';
    const future = new Date(Date.now() + 86_400_000 * 365).toISOString();
    const res = await a.post('/api/progress/sync').send({
      items: [
        { slug: 'setup', completedAt: early },
        { slug: 'containers', completedAt: future },
        { slug: 'pods' },
      ],
    });
    expect(res.status).toBe(200);
    const bySlug = Object.fromEntries(res.body.items.map((i: { lessonSlug: string; completedAt: string }) => [i.lessonSlug, i.completedAt]));
    expect(Object.keys(bySlug).sort()).toEqual(['containers', 'pods', 'setup']);
    expect(bySlug.setup).toBe(early);
    expect(new Date(bySlug.containers).getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('sync: empty array ok, >200 items rejected, missing body rejected', async () => {
    const a = await makeHarness().login('pe');
    expect((await a.post('/api/progress/sync').send({ items: [] })).body.items).toEqual([]);
    const many = Array.from({ length: 201 }, (_, i) => ({ slug: `s${i}` }));
    expectError(await a.post('/api/progress/sync').send({ items: many }), 400, 'VALIDATION_FAILED');
    expectError(await a.post('/api/progress/sync').send({}), 400, 'VALIDATION_FAILED');
  });

  it('quiz results: boundaries and best-score summary', async () => {
    const a = await makeHarness().login('pq');
    expect((await a.post('/api/quiz-results').send({ lessonSlug: 'pods', score: 0, total: 4 })).status).toBe(201);
    expect((await a.post('/api/quiz-results').send({ lessonSlug: 'pods', score: 4, total: 4 })).status).toBe(201);
    expectError(await a.post('/api/quiz-results').send({ lessonSlug: 'pods', score: 5, total: 4 }), 400, 'VALIDATION_FAILED');
    expectError(await a.post('/api/quiz-results').send({ lessonSlug: 'pods', score: 0, total: 0 }), 400, 'VALIDATION_FAILED');
    expectError(await a.post('/api/quiz-results').send({ lessonSlug: 'pods', score: -1, total: 4 }), 400, 'VALIDATION_FAILED');
    const sum = (await a.get('/api/progress')).body.quiz;
    expect(sum).toEqual([expect.objectContaining({ lessonSlug: 'pods', bestScore: 4, total: 4, attempts: 2 })]);
  });
});
