import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeHarness, expectError } from './harness';
import { contentDisposition, normalizeOriginalName, safeUploadPath, MAX_UPLOAD_BYTES } from '../src/storage/files';

const files = (dir: string) => fs.readdirSync(dir);

describe('documents', () => {
  it('empty list with categories, auth required to create', async () => {
    const h = makeHarness();
    const res = await request(h.app).get('/api/documents');
    expect(res.body).toMatchObject({ items: [], total: 0, categories: [] });
    expectError(await h.anon().post('/api/documents').field('title', 'x').field('category', 'guide'), 401, 'UNAUTHORIZED');
    expectError(await request(h.app).get('/api/documents?category=unknown'), 400, 'VALIDATION_FAILED');
  });

  it('create markdown doc without file (JSON) and with file (multipart), download it', async () => {
    const h = makeHarness();
    const a = await h.login('doc1');
    const noFile = await a.post('/api/documents').send({ title: 'kubectl 치트시트', summary: '요약', body: '# 제목', category: 'cheatsheet', tags: ['kubectl', 'CLI'] });
    expect(noFile.status).toBe(201);
    expect(noFile.body.document).toMatchObject({ tags: ['kubectl', 'cli'], file: null });

    const content = Buffer.from('# 노트\n내용');
    const withFile = await a
      .post('/api/documents')
      .field('title', '트러블슈팅 노트')
      .field('category', 'troubleshooting')
      .field('tags', 'pod, crashloop')
      .attach('file', content, { filename: '노트 "1".md', contentType: 'text/markdown' });
    expect(withFile.status).toBe(201);
    const doc = withFile.body.document;
    expect(doc.file).toMatchObject({ name: '노트 _1_.md', size: content.length });
    expect(doc.file).not.toHaveProperty('filePath');
    expect(files(h.config.uploadDir)).toHaveLength(1);

    const dl = await request(h.app).get(`/api/documents/${doc.id}/file`).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(dl.status).toBe(200);
    expect(Buffer.compare(dl.body as Buffer, content)).toBe(0);
    expect(dl.headers['content-disposition']).toMatch(/^attachment; filename="[\x20-\x7e]+"; filename\*=UTF-8''/);
    expect(dl.headers['x-content-type-options']).toBe('nosniff');

    const list = await request(h.app).get('/api/documents?category=troubleshooting');
    expect(list.body.total).toBe(1);
    expect((await request(h.app).get('/api/documents?q=crashloop')).body.total).toBe(1);
    expect((await request(h.app).get('/api/documents')).body.categories).toHaveLength(2);
    expectError(await request(h.app).get(`/api/documents/${noFile.body.document.id}/file`), 404, 'NOT_FOUND');
  });

  it('rejects disallowed MIME / extension and leaves no file behind', async () => {
    const h = makeHarness();
    const a = await h.login('doc2');
    const exe = await a
      .post('/api/documents')
      .field('title', 'bad file')
      .field('category', 'etc')
      .attach('file', Buffer.from('MZ'), { filename: 'evil.exe', contentType: 'application/octet-stream' });
    expectError(exe, 415, 'UNSUPPORTED_MEDIA_TYPE');
    const spoof = await a
      .post('/api/documents')
      .field('title', 'bad file')
      .field('category', 'etc')
      .attach('file', Buffer.from('<html>'), { filename: 'x.png', contentType: 'text/html' });
    expectError(spoof, 415, 'UNSUPPORTED_MEDIA_TYPE');
    expect(files(h.config.uploadDir)).toHaveLength(0);
  });

  it('rejects files over 10MB (413) and accepts exactly 10MB', async () => {
    const h = makeHarness();
    const a = await h.login('doc3');
    const big = await a
      .post('/api/documents')
      .field('title', 'too big')
      .field('category', 'etc')
      .attach('file', Buffer.alloc(MAX_UPLOAD_BYTES + 1, 1), { filename: 'big.zip', contentType: 'application/zip' });
    expectError(big, 413, 'PAYLOAD_TOO_LARGE');
    expect(files(h.config.uploadDir)).toHaveLength(0);
    const exact = await a
      .post('/api/documents')
      .field('title', 'exact size')
      .field('category', 'etc')
      .attach('file', Buffer.alloc(MAX_UPLOAD_BYTES, 1), { filename: 'ok.zip', contentType: 'application/zip' });
    expect(exact.status).toBe(201);
  });

  it('validation failure after upload removes orphan file', async () => {
    const h = makeHarness();
    const a = await h.login('doc4');
    const res = await a
      .post('/api/documents')
      .field('title', 'x') // too short
      .field('category', 'etc')
      .attach('file', Buffer.from('hello'), { filename: 'a.txt', contentType: 'text/plain' });
    expectError(res, 400, 'VALIDATION_FAILED');
    expect(files(h.config.uploadDir)).toHaveLength(0);
  });

  it('tags validation', async () => {
    const a = await makeHarness().login('doc5');
    const base = { title: 'title ok', category: 'guide' };
    expectError(await a.post('/api/documents').send({ ...base, tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }), 400, 'VALIDATION_FAILED');
    expectError(await a.post('/api/documents').send({ ...base, tags: ['x'.repeat(31)] }), 400, 'VALIDATION_FAILED');
    expect((await a.post('/api/documents').send({ ...base, tags: 'a,a, b' })).body.document.tags).toEqual(['a', 'b']);
  });

  it('update/delete permissions, file replace & remove, soft delete', async () => {
    const h = makeHarness();
    const owner = await h.login('own');
    const other = await h.login('oth');
    const admin = await h.login('adm', 'admin@example.com');
    const doc = (
      await owner
        .post('/api/documents')
        .field('title', 'original')
        .field('category', 'guide')
        .attach('file', Buffer.from('v1'), { filename: 'v1.txt', contentType: 'text/plain' })
    ).body.document;
    expectError(await other.patch(`/api/documents/${doc.id}`).send({ title: 'hack' }), 403, 'FORBIDDEN');

    const replaced = await owner
      .patch(`/api/documents/${doc.id}`)
      .field('title', 'updated')
      .attach('file', Buffer.from('v2!'), { filename: 'v2.txt', contentType: 'text/plain' });
    expect(replaced.status).toBe(200);
    expect(replaced.body.document).toMatchObject({ title: 'updated', file: { name: 'v2.txt', size: 3 } });
    expect(files(h.config.uploadDir)).toHaveLength(1); // old file removed

    const removed = await admin.patch(`/api/documents/${doc.id}`).send({ removeFile: true });
    expect(removed.body.document.file).toBeNull();
    expect(files(h.config.uploadDir)).toHaveLength(0);

    expectError(await other.delete(`/api/documents/${doc.id}`), 403, 'FORBIDDEN');
    expect((await owner.delete(`/api/documents/${doc.id}`)).status).toBe(204);
    expectError(await request(h.app).get(`/api/documents/${doc.id}`), 404, 'NOT_FOUND');
    expectError(await owner.patch(`/api/documents/${doc.id}`).send({ title: 'again' }), 404, 'NOT_FOUND');
  });

  it('download returns 404 when the file vanished from disk', async () => {
    const h = makeHarness();
    const a = await h.login('doc6');
    const doc = (
      await a.post('/api/documents').field('title', 'gone file').field('category', 'etc').attach('file', Buffer.from('x'), { filename: 'g.txt', contentType: 'text/plain' })
    ).body.document;
    for (const f of files(h.config.uploadDir)) fs.unlinkSync(`${h.config.uploadDir}/${f}`);
    expectError(await request(h.app).get(`/api/documents/${doc.id}/file`), 404, 'NOT_FOUND');
  });
});

describe('file helpers', () => {
  it('safeUploadPath blocks traversal', () => {
    expect(() => safeUploadPath('/tmp/u', '../etc/passwd')).toThrow();
    expect(() => safeUploadPath('/tmp/u', '..\\..\\x.txt')).toThrow();
    expect(() => safeUploadPath('/tmp/u', 'abc.txt')).toThrow();
    expect(safeUploadPath('/tmp/u', '123e4567-e89b-12d3-a456-426614174000.pdf')).toMatch(/123e4567/);
  });

  it('normalizeOriginalName strips paths and control chars, recovers UTF-8', () => {
    expect(normalizeOriginalName('../../a/b.txt')).toBe('b.txt');
    expect(normalizeOriginalName('C:\\x\\y.pdf')).toBe('y.pdf');
    expect(normalizeOriginalName('a\u0000b<>.md')).toBe('a_b__.md');
    expect(normalizeOriginalName(Buffer.from('한글.md', 'utf8').toString('latin1'))).toBe('한글.md');
    expect(normalizeOriginalName('')).toBe('file');
  });

  it('contentDisposition has ascii fallback and encoded name', () => {
    const v = contentDisposition('보고서 (1).pdf');
    expect(v).toContain('filename="___ (1).pdf"');
    expect(v).toContain("filename*=UTF-8''%EB%B3%B4%EA%B3%A0%EC%84%9C%20%281%29.pdf");
    expect(contentDisposition('a"b\r\n.txt')).not.toMatch(/[\r\n]/);
  });
});
