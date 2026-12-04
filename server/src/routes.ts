import type { Queryable } from './migrate.ts';
import { findCourse } from './courses.ts';
import { loadCourses } from './courses.ts';

type User = { id: number; role?: string; name?: string };

export type HubApp = {
  get: (path: string, handler: Handler) => void;
  post: (path: string, handler: Handler) => void;
  put: (path: string, handler: Handler) => void;
  delete: (path: string, handler: Handler) => void;
};

type Req = {
  params: Record<string, string>;
  query: Record<string, unknown>;
  body?: unknown;
  user?: User;
};
type Res = {
  status: (code: number) => Res;
  json: (body: unknown) => void;
  end: () => void;
  headersSent?: boolean;
};
type Handler = (req: Req, res: Res, next: (err?: unknown) => void) => void;

class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const http = (statusCode: number, code: string, message: string) => new HttpError(statusCode, code, message);

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function param(req: Req, key: string): string {
  const v = req.params[key];
  return Array.isArray(v) ? String(v[0] ?? '') : String(v ?? '');
}

function qstr(req: Req, key: string): string {
  const v = req.query[key];
  return Array.isArray(v) ? str(v[0], 200) : str(v, 200);
}

function qint(req: Req, key: string, fallback: number, max: number): number {
  const n = Number(qstr(req, key) || fallback);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(Math.floor(n), max);
}

function userOf(req: Req): User {
  if (!req.user) throw http(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  return req.user;
}

function nativeCourse(slug: string) {
  const course = findCourse(slug);
  if (!course || course.kind !== 'native') throw http(404, 'NOT_FOUND', '강좌를 찾을 수 없습니다.');
  return course;
}

function iso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return new Date(String(v)).toISOString();
}

function author(row: Record<string, unknown>) {
  return {
    id: Number(row.user_id),
    name: String(row.author_name ?? '알 수 없음'),
    picture: row.author_picture == null ? null : String(row.author_picture),
  };
}

const wrap =
  (fn: (req: Req, res: Res) => Promise<void>): Handler =>
  (req, res, next) => {
    fn(req, res).catch((err: unknown) => {
      if (res.headersSent) return next(err);
      if (err instanceof HttpError) {
        res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
        return;
      }
      console.error(err);
      res.status(500).json({ error: { code: 'INTERNAL', message: '서버 오류가 발생했습니다.' } });
    });
  };

export function attachHubRoutes(app: HubApp, pool: Queryable): void {
  const q = (sql: string, params: unknown[] = []) => pool.query(sql, params);

  app.get(
    '/api/courses',
    wrap(async (_req, res) => {
      const courses = loadCourses().map(({ folder: _folder, upstream: _upstream, ...rest }) => rest);
      res.json({ courses });
    }),
  );

  app.get(
    '/api/c/:course/progress',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const user = userOf(req);
      const { rows } = await q(
        'SELECT lesson_slug, completed_at FROM lh_progress WHERE user_id = $1 AND course_slug = $2 ORDER BY completed_at, lesson_slug',
        [user.id, course.slug],
      );
      res.json({
        items: rows.map((r) => ({ lessonSlug: String(r.lesson_slug), completedAt: iso(r.completed_at) })),
      });
    }),
  );

  app.put(
    '/api/c/:course/progress/:slug',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const user = userOf(req);
      const slug = param(req, 'slug');
      if (!SLUG.test(slug)) throw http(400, 'BAD_REQUEST', '강의 주소가 올바르지 않습니다.');
      const { rows } = await q(
        `INSERT INTO lh_progress (user_id, course_slug, lesson_slug)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, course_slug, lesson_slug) DO UPDATE SET completed_at = lh_progress.completed_at
         RETURNING lesson_slug, completed_at`,
        [user.id, course.slug, slug],
      );
      const row = rows[0];
      if (!row) throw http(500, 'INTERNAL', '진행률을 저장하지 못했습니다.');
      res.json({ item: { lessonSlug: String(row.lesson_slug), completedAt: iso(row.completed_at) } });
    }),
  );

  app.delete(
    '/api/c/:course/progress/:slug',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const user = userOf(req);
      const slug = param(req, 'slug');
      await q('DELETE FROM lh_progress WHERE user_id = $1 AND course_slug = $2 AND lesson_slug = $3', [user.id, course.slug, slug]);
      res.status(204).end();
    }),
  );

  app.get(
    '/api/c/:course/questions',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const lesson = qstr(req, 'lesson');
      const text = qstr(req, 'q');
      const page = qint(req, 'page', 1, 10_000);
      const pageSize = Math.min(50, Math.max(1, qint(req, 'pageSize', 20, 50)));
      const offset = (Math.max(1, page) - 1) * pageSize;
      const where = ['q.course_slug = $1', 'q.deleted_at IS NULL'];
      const params: unknown[] = [course.slug];
      if (lesson) {
        if (!SLUG.test(lesson)) throw http(400, 'BAD_REQUEST', '강의 주소가 올바르지 않습니다.');
        where.push(`q.lesson_slug = $${params.push(lesson)}`);
      }
      if (text) {
        params.push(`%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
        where.push(`(q.title ILIKE $${params.length} ESCAPE '\\' OR q.body ILIKE $${params.length} ESCAPE '\\')`);
      }
      const w = where.join(' AND ');
      const count = await q(`SELECT count(*)::int AS count FROM lh_questions q WHERE ${w}`, params);
      const rows = await q(
        `SELECT q.*, u.name AS author_name, u.picture AS author_picture,
            (SELECT count(*)::int FROM lh_answers a WHERE a.question_id = q.id AND a.deleted_at IS NULL) AS answer_count
         FROM lh_questions q JOIN vk_users u ON u.id = q.user_id
         WHERE ${w}
         ORDER BY q.created_at DESC, q.id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, pageSize, offset],
      );
      res.json({
        total: Number(count.rows[0]?.count ?? 0),
        items: rows.rows.map(mapQuestion),
      });
    }),
  );

  app.get(
    '/api/c/:course/questions/:id',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const id = Number(param(req, 'id'));
      if (!Number.isInteger(id) || id < 1) throw http(400, 'BAD_REQUEST', '질문 번호가 올바르지 않습니다.');
      const found = await q(
        `SELECT q.*, u.name AS author_name, u.picture AS author_picture,
            (SELECT count(*)::int FROM lh_answers a WHERE a.question_id = q.id AND a.deleted_at IS NULL) AS answer_count
         FROM lh_questions q JOIN vk_users u ON u.id = q.user_id
         WHERE q.id = $1 AND q.course_slug = $2 AND q.deleted_at IS NULL`,
        [id, course.slug],
      );
      const row = found.rows[0];
      if (!row) throw http(404, 'NOT_FOUND', '질문을 찾을 수 없습니다.');
      const answers = await q(
        `SELECT a.*, u.name AS author_name, u.picture AS author_picture
         FROM lh_answers a JOIN vk_users u ON u.id = a.user_id
         WHERE a.question_id = $1 AND a.deleted_at IS NULL
         ORDER BY a.created_at, a.id`,
        [id],
      );
      res.json({
        question: mapQuestion(row),
        answers: answers.rows.map((r) => ({
          id: Number(r.id),
          questionId: Number(r.question_id),
          userId: Number(r.user_id),
          author: author(r),
          body: String(r.body),
          createdAt: iso(r.created_at),
        })),
      });
    }),
  );

  app.post(
    '/api/c/:course/questions',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const user = userOf(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = str(body.title, 200);
      const text = str(body.body, 20_000);
      const lessonSlug = body.lessonSlug == null || body.lessonSlug === '' ? null : str(body.lessonSlug, 100);
      if (title.length < 2) throw http(400, 'BAD_REQUEST', '제목은 2자 이상 입력하세요.');
      if (text.length < 2) throw http(400, 'BAD_REQUEST', '내용을 입력하세요.');
      if (lessonSlug && !SLUG.test(lessonSlug)) throw http(400, 'BAD_REQUEST', '강의 주소가 올바르지 않습니다.');
      const inserted = await q(
        `INSERT INTO lh_questions (course_slug, user_id, lesson_slug, title, body)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [course.slug, user.id, lessonSlug, title, text],
      );
      const id = Number(inserted.rows[0]?.id);
      const found = await q(
        `SELECT q.*, u.name AS author_name, u.picture AS author_picture, 0 AS answer_count
         FROM lh_questions q JOIN vk_users u ON u.id = q.user_id WHERE q.id = $1`,
        [id],
      );
      res.status(201).json({ question: mapQuestion(found.rows[0]!) });
    }),
  );

  app.post(
    '/api/c/:course/questions/:id/answers',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const user = userOf(req);
      const id = Number(param(req, 'id'));
      const text = str((req.body as { body?: unknown } | undefined)?.body, 20_000);
      if (text.length < 1) throw http(400, 'BAD_REQUEST', '답변을 입력하세요.');
      const exists = await q('SELECT id FROM lh_questions WHERE id = $1 AND course_slug = $2 AND deleted_at IS NULL', [id, course.slug]);
      if (!exists.rows[0]) throw http(404, 'NOT_FOUND', '질문을 찾을 수 없습니다.');
      const inserted = await q('INSERT INTO lh_answers (question_id, user_id, body) VALUES ($1, $2, $3) RETURNING id', [id, user.id, text]);
      const aid = Number(inserted.rows[0]?.id);
      const found = await q(
        `SELECT a.*, u.name AS author_name, u.picture AS author_picture
         FROM lh_answers a JOIN vk_users u ON u.id = a.user_id WHERE a.id = $1`,
        [aid],
      );
      const r = found.rows[0]!;
      res.status(201).json({
        answer: {
          id: Number(r.id),
          questionId: Number(r.question_id),
          userId: Number(r.user_id),
          author: author(r),
          body: String(r.body),
          createdAt: iso(r.created_at),
        },
      });
    }),
  );

  app.delete(
    '/api/c/:course/questions/:id',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const user = userOf(req);
      const id = Number(param(req, 'id'));
      const found = await q('SELECT user_id FROM lh_questions WHERE id = $1 AND course_slug = $2 AND deleted_at IS NULL', [id, course.slug]);
      const row = found.rows[0];
      if (!row) throw http(404, 'NOT_FOUND', '질문을 찾을 수 없습니다.');
      if (Number(row.user_id) !== user.id && user.role !== 'admin') throw http(403, 'FORBIDDEN', '작성자만 삭제할 수 있습니다.');
      await q('UPDATE lh_questions SET deleted_at = now() WHERE id = $1', [id]);
      res.status(204).end();
    }),
  );

  app.get(
    '/api/c/:course/documents',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const text = qstr(req, 'q');
      const pageSize = 30;
      const params: unknown[] = [course.slug];
      let extra = '';
      if (text) {
        params.push(`%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
        extra = ` AND (d.title ILIKE $2 ESCAPE '\\' OR d.summary ILIKE $2 ESCAPE '\\' OR d.body ILIKE $2 ESCAPE '\\')`;
      }
      const rows = await q(
        `SELECT d.*, u.name AS author_name, u.picture AS author_picture
         FROM lh_documents d JOIN vk_users u ON u.id = d.user_id
         WHERE d.course_slug = $1 AND d.deleted_at IS NULL${extra}
         ORDER BY d.created_at DESC, d.id DESC
         LIMIT ${pageSize}`,
        params,
      );
      res.json({ items: rows.rows.map(mapDocument) });
    }),
  );

  app.get(
    '/api/c/:course/documents/:id',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const id = Number(param(req, 'id'));
      const found = await q(
        `SELECT d.*, u.name AS author_name, u.picture AS author_picture
         FROM lh_documents d JOIN vk_users u ON u.id = d.user_id
         WHERE d.id = $1 AND d.course_slug = $2 AND d.deleted_at IS NULL`,
        [id, course.slug],
      );
      if (!found.rows[0]) throw http(404, 'NOT_FOUND', '문서를 찾을 수 없습니다.');
      res.json({ document: mapDocument(found.rows[0]) });
    }),
  );

  app.post(
    '/api/c/:course/documents',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const user = userOf(req);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = str(body.title, 200);
      const summary = str(body.summary, 500);
      const text = str(body.body, 50_000);
      const category = str(body.category, 50) || '일반';
      const tags = Array.isArray(body.tags)
        ? body.tags.map((t) => str(t, 40)).filter(Boolean).slice(0, 12)
        : str(body.tags, 200)
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 12);
      if (title.length < 2) throw http(400, 'BAD_REQUEST', '제목은 2자 이상 입력하세요.');
      if (text.length < 2) throw http(400, 'BAD_REQUEST', '본문을 입력하세요.');
      const inserted = await q(
        `INSERT INTO lh_documents (course_slug, user_id, title, summary, body, category, tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [course.slug, user.id, title, summary, text, category, tags],
      );
      const id = Number(inserted.rows[0]?.id);
      const found = await q(
        `SELECT d.*, u.name AS author_name, u.picture AS author_picture
         FROM lh_documents d JOIN vk_users u ON u.id = d.user_id WHERE d.id = $1`,
        [id],
      );
      res.status(201).json({ document: mapDocument(found.rows[0]!) });
    }),
  );

  app.delete(
    '/api/c/:course/documents/:id',
    wrap(async (req, res) => {
      const course = nativeCourse(param(req, 'course'));
      const user = userOf(req);
      const id = Number(param(req, 'id'));
      const found = await q('SELECT user_id FROM lh_documents WHERE id = $1 AND course_slug = $2 AND deleted_at IS NULL', [id, course.slug]);
      const row = found.rows[0];
      if (!row) throw http(404, 'NOT_FOUND', '문서를 찾을 수 없습니다.');
      if (Number(row.user_id) !== user.id && user.role !== 'admin') throw http(403, 'FORBIDDEN', '작성자만 삭제할 수 있습니다.');
      await q('UPDATE lh_documents SET deleted_at = now() WHERE id = $1', [id]);
      res.status(204).end();
    }),
  );
}

function mapQuestion(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    author: author(row),
    lessonSlug: row.lesson_slug == null ? null : String(row.lesson_slug),
    title: String(row.title),
    body: String(row.body),
    answerCount: Number(row.answer_count ?? 0),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapDocument(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    author: author(row),
    title: String(row.title),
    summary: String(row.summary ?? ''),
    body: String(row.body ?? ''),
    category: String(row.category ?? '일반'),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}
