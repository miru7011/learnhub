import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeHarness, expectError } from './harness';

async function setup() {
  const h = makeHarness();
  const alice = await h.login('alice');
  const bob = await h.login('bob');
  const admin = await h.login('root', 'admin@example.com');
  return { h, alice, bob, admin };
}

describe('Q&A', () => {
  it('empty list, page out of range, invalid paging', async () => {
    const { h } = await setup();
    const empty = await request(h.app).get('/api/questions');
    expect(empty.body).toMatchObject({ items: [], total: 0, page: 1, totalPages: 1 });
    const far = await request(h.app).get('/api/questions?page=999');
    expect(far.status).toBe(200);
    expect(far.body.items).toEqual([]);
    expectError(await request(h.app).get('/api/questions?page=0'), 400, 'VALIDATION_FAILED');
    expectError(await request(h.app).get('/api/questions?pageSize=51'), 400, 'VALIDATION_FAILED');
    expectError(await request(h.app).get(`/api/questions?q=${'x'.repeat(101)}`), 400, 'VALIDATION_FAILED');
  });

  it('create requires auth and validates', async () => {
    const { h, alice } = await setup();
    expectError(await h.anon().post('/api/questions').send({ title: 'hello', body: 'x' }), 401, 'UNAUTHORIZED');
    expectError(await alice.post('/api/questions').send({ title: 'a', body: 'x' }), 400, 'VALIDATION_FAILED');
    expectError(await alice.post('/api/questions').send({ title: 'ok title', body: '   ' }), 400, 'VALIDATION_FAILED');
    expectError(await alice.post('/api/questions').send({ title: 'x'.repeat(201), body: 'b' }), 400, 'VALIDATION_FAILED');
    expectError(await alice.post('/api/questions').send({ title: 'ok', body: 'b'.repeat(20_001) }), 400, 'VALIDATION_FAILED');
    expect((await alice.post('/api/questions').send({ title: 'ok', body: 'b'.repeat(20_000) })).status).toBe(201);
  });

  it('full flow: create, list/filter/search/paging, detail increments views, answer, accept', async () => {
    const { h, alice, bob } = await setup();
    const q1 = (await alice.post('/api/questions').send({ title: 'Pod가 Pending 상태예요', body: '스케줄링 실패?', lessonSlug: 'pods' })).body.question;
    await alice.post('/api/questions').send({ title: '일반 질문', body: '100% 궁금_함' });
    for (let i = 0; i < 3; i++) await bob.post('/api/questions').send({ title: `페이지 테스트 ${i}`, body: 'x' });

    const byLesson = await request(h.app).get('/api/questions?lesson=pods');
    expect(byLesson.body.total).toBe(1);
    const search = await request(h.app).get(`/api/questions?q=${encodeURIComponent('pending')}`);
    expect(search.body.items.map((q: { id: number }) => q.id)).toEqual([q1.id]);
    // LIKE wildcards are literal
    expect((await request(h.app).get('/api/questions?q=%25')).body.total).toBe(1);
    expect((await request(h.app).get('/api/questions?q=_')).body.total).toBe(1);
    const paged = await request(h.app).get('/api/questions?page=2&pageSize=2');
    expect(paged.body).toMatchObject({ total: 5, page: 2, pageSize: 2, totalPages: 3 });
    expect(paged.body.items).toHaveLength(2);

    const d1 = await request(h.app).get(`/api/questions/${q1.id}`);
    expect(d1.body.question.viewCount).toBe(1);
    expect(d1.body.answers).toEqual([]);
    expect((await request(h.app).get(`/api/questions/${q1.id}`)).body.question.viewCount).toBe(2);

    const ans = (await bob.post(`/api/questions/${q1.id}/answers`).send({ body: 'nodeSelector를 확인하세요' })).body.answer;
    expect(ans.author.name).toContain('bob');
    expectError(await bob.post(`/api/questions/${q1.id}/accept`).send({ answerId: ans.id }), 403, 'FORBIDDEN');
    const acc = await alice.post(`/api/questions/${q1.id}/accept`).send({ answerId: ans.id });
    expect(acc.body.question.acceptedAnswerId).toBe(ans.id);
    const unacc = await alice.post(`/api/questions/${q1.id}/accept`).send({ answerId: null });
    expect(unacc.body.question.acceptedAnswerId).toBeNull();

    const detail = await request(h.app).get(`/api/questions/${q1.id}`);
    expect(detail.body.question.answerCount).toBe(1);
    expect(detail.body.answers).toHaveLength(1);
  });

  it('accept rejects answers from another question and missing answers', async () => {
    const { alice, bob } = await setup();
    const q1 = (await alice.post('/api/questions').send({ title: 'q1 title', body: 'b' })).body.question;
    const q2 = (await alice.post('/api/questions').send({ title: 'q2 title', body: 'b' })).body.question;
    const a2 = (await bob.post(`/api/questions/${q2.id}/answers`).send({ body: 'ans' })).body.answer;
    expectError(await alice.post(`/api/questions/${q1.id}/accept`).send({ answerId: a2.id }), 400, 'BAD_REQUEST');
    expectError(await alice.post(`/api/questions/${q1.id}/accept`).send({ answerId: 9999 }), 404, 'NOT_FOUND');
    expectError(await alice.post(`/api/questions/${q1.id}/accept`).send({}), 400, 'VALIDATION_FAILED');
  });

  it('permissions: only author or admin can edit/delete; soft delete hides', async () => {
    const { h, alice, bob, admin } = await setup();
    const q = (await alice.post('/api/questions').send({ title: 'mine', body: 'b' })).body.question;
    expectError(await bob.patch(`/api/questions/${q.id}`).send({ title: 'hacked' }), 403, 'FORBIDDEN');
    expectError(await alice.patch(`/api/questions/${q.id}`).send({}), 400, 'VALIDATION_FAILED');
    expect((await alice.patch(`/api/questions/${q.id}`).send({ title: 'edited' })).body.question.title).toBe('edited');
    expect((await admin.patch(`/api/questions/${q.id}`).send({ body: 'by admin' })).status).toBe(200);
    expectError(await bob.delete(`/api/questions/${q.id}`), 403, 'FORBIDDEN');
    expect((await alice.delete(`/api/questions/${q.id}`)).status).toBe(204);
    expectError(await request(h.app).get(`/api/questions/${q.id}`), 404, 'NOT_FOUND');
    expectError(await alice.delete(`/api/questions/${q.id}`), 404, 'NOT_FOUND');
    expect((await request(h.app).get('/api/questions')).body.total).toBe(0);
    expectError(await bob.post(`/api/questions/${q.id}/answers`).send({ body: 'late' }), 404, 'NOT_FOUND');
  });

  it('answers: edit/delete permissions, deleting accepted answer clears acceptance', async () => {
    const { h, alice, bob, admin } = await setup();
    const q = (await alice.post('/api/questions').send({ title: 'title', body: 'b' })).body.question;
    const a = (await bob.post(`/api/questions/${q.id}/answers`).send({ body: 'first' })).body.answer;
    expectError(await alice.patch(`/api/answers/${a.id}`).send({ body: 'nope' }), 403, 'FORBIDDEN');
    expect((await bob.patch(`/api/answers/${a.id}`).send({ body: 'edited' })).body.answer.body).toBe('edited');
    expectError(await bob.patch(`/api/answers/${a.id}`).send({ body: '' }), 400, 'VALIDATION_FAILED');
    await alice.post(`/api/questions/${q.id}/accept`).send({ answerId: a.id });
    expect((await admin.delete(`/api/answers/${a.id}`)).status).toBe(204);
    const detail = await request(h.app).get(`/api/questions/${q.id}`);
    expect(detail.body.question.acceptedAnswerId).toBeNull();
    expect(detail.body.answers).toEqual([]);
    expectError(await bob.patch(`/api/answers/${a.id}`).send({ body: 'x' }), 404, 'NOT_FOUND');
  });

  it('non-existent and invalid ids', async () => {
    const { h, alice } = await setup();
    expectError(await request(h.app).get('/api/questions/12345'), 404, 'NOT_FOUND');
    expectError(await request(h.app).get('/api/questions/abc'), 400, 'VALIDATION_FAILED');
    expectError(await request(h.app).get('/api/questions/-1'), 400, 'VALIDATION_FAILED');
    expectError(await alice.patch('/api/answers/999').send({ body: 'x' }), 404, 'NOT_FOUND');
  });

  it('activity lists own questions and answers', async () => {
    const { h, alice, bob } = await setup();
    expectError(await request(h.app).get('/api/me/activity'), 401, 'UNAUTHORIZED');
    expect((await alice.get('/api/me/activity')).body).toEqual({ questions: [], answers: [], documents: [] });
    const q = (await alice.post('/api/questions').send({ title: 'title', body: 'b' })).body.question;
    await bob.post(`/api/questions/${q.id}/answers`).send({ body: 'ans' });
    const act = (await bob.get('/api/me/activity')).body;
    expect(act.questions).toEqual([]);
    expect(act.answers[0]).toMatchObject({ questionId: q.id, questionTitle: 'title' });
    expect((await alice.get('/api/me/activity')).body.questions).toHaveLength(1);
  });
});
