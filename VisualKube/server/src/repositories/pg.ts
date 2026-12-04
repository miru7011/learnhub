import type pg from 'pg';
import type {
  Answer,
  AnswerRepo,
  AttachedFile,
  DocumentRec,
  DocumentRepo,
  ProgressRepo,
  Question,
  QuestionRepo,
  QuizResult,
  Repositories,
  User,
  UserRepo,
} from './types';

/** PostgreSQL repositories. All SQL uses bound parameters. */

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v);
const date = (v: unknown) => (v instanceof Date ? v : new Date(String(v)));
const strOrNull = (v: unknown) => (v === null || v === undefined ? null : String(v));

/** Escapes LIKE wildcards so user search text matches literally. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

const mapUser = (r: Row): User => ({
  id: num(r.id),
  googleSub: String(r.google_sub),
  email: String(r.email),
  name: String(r.name),
  picture: strOrNull(r.picture),
  role: r.role === 'admin' ? 'admin' : 'user',
  createdAt: date(r.created_at),
  lastLoginAt: date(r.last_login_at),
});

const authorOf = (r: Row) => ({ id: num(r.user_id), name: String(r.author_name ?? '알 수 없음'), picture: strOrNull(r.author_picture) });

const mapQuestion = (r: Row): Question => ({
  id: num(r.id),
  userId: num(r.user_id),
  author: authorOf(r),
  lessonSlug: strOrNull(r.lesson_slug),
  title: String(r.title),
  body: String(r.body),
  acceptedAnswerId: r.accepted_answer_id === null ? null : num(r.accepted_answer_id),
  viewCount: num(r.view_count),
  answerCount: num(r.answer_count ?? 0),
  createdAt: date(r.created_at),
  updatedAt: date(r.updated_at),
});

const mapAnswer = (r: Row): Answer => ({
  id: num(r.id),
  questionId: num(r.question_id),
  userId: num(r.user_id),
  author: authorOf(r),
  body: String(r.body),
  createdAt: date(r.created_at),
  updatedAt: date(r.updated_at),
});

const mapDocument = (r: Row): DocumentRec => ({
  id: num(r.id),
  userId: num(r.user_id),
  author: authorOf(r),
  title: String(r.title),
  summary: String(r.summary),
  body: String(r.body),
  category: String(r.category),
  tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
  file: r.file_path
    ? { fileName: String(r.file_name), filePath: String(r.file_path), fileSize: num(r.file_size), fileMime: String(r.file_mime) }
    : null,
  createdAt: date(r.created_at),
  updatedAt: date(r.updated_at),
});

const Q_SELECT = `
  SELECT q.*, u.name AS author_name, u.picture AS author_picture,
    (SELECT count(*) FROM vk_answers a WHERE a.question_id = q.id AND a.deleted_at IS NULL) AS answer_count
  FROM vk_questions q JOIN vk_users u ON u.id = q.user_id`;
const A_SELECT = `
  SELECT a.*, u.name AS author_name, u.picture AS author_picture
  FROM vk_answers a JOIN vk_users u ON u.id = a.user_id`;
const D_SELECT = `
  SELECT d.*, u.name AS author_name, u.picture AS author_picture
  FROM vk_documents d JOIN vk_users u ON u.id = d.user_id`;

export function createPgRepositories(pool: pg.Pool, pingTimeoutMs = 2_000): Repositories {
  const q = async (text: string, params: unknown[] = []) => (await pool.query(text, params)).rows as Row[];

  const users: UserRepo = {
    async upsertByGoogleSub(i) {
      const rows = await q(
        `INSERT INTO vk_users (google_sub, email, name, picture, role)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (google_sub) DO UPDATE
           SET email = EXCLUDED.email, name = EXCLUDED.name, picture = EXCLUDED.picture,
               role = EXCLUDED.role, last_login_at = now()
         RETURNING *`,
        [i.googleSub, i.email, i.name, i.picture, i.role],
      );
      return mapUser(rows[0]!);
    },
    async findById(id) {
      const rows = await q('SELECT * FROM vk_users WHERE id = $1', [id]);
      return rows[0] ? mapUser(rows[0]) : null;
    },
  };

  const progress: ProgressRepo = {
    async list(userId) {
      const rows = await q('SELECT lesson_slug, completed_at FROM vk_progress WHERE user_id = $1 ORDER BY completed_at, lesson_slug', [userId]);
      return rows.map((r) => ({ lessonSlug: String(r.lesson_slug), completedAt: date(r.completed_at) }));
    },
    async complete(userId, slug, completedAt) {
      const rows = await q(
        `INSERT INTO vk_progress (user_id, lesson_slug, completed_at) VALUES ($1, $2, COALESCE($3, now()))
         ON CONFLICT (user_id, lesson_slug) DO UPDATE SET lesson_slug = EXCLUDED.lesson_slug
         RETURNING lesson_slug, completed_at`,
        [userId, slug, completedAt ?? null],
      );
      return { lessonSlug: String(rows[0]!.lesson_slug), completedAt: date(rows[0]!.completed_at) };
    },
    async remove(userId, slug) {
      const res = await pool.query('DELETE FROM vk_progress WHERE user_id = $1 AND lesson_slug = $2', [userId, slug]);
      return (res.rowCount ?? 0) > 0;
    },
    async merge(userId, items) {
      if (items.length) {
        await q(
          `INSERT INTO vk_progress (user_id, lesson_slug, completed_at)
           SELECT $1, s, t FROM unnest($2::varchar[], $3::timestamptz[]) AS x(s, t)
           ON CONFLICT (user_id, lesson_slug) DO UPDATE
             SET completed_at = LEAST(vk_progress.completed_at, EXCLUDED.completed_at)`,
          [userId, items.map((i) => i.lessonSlug), items.map((i) => i.completedAt.toISOString())],
        );
      }
      return progress.list(userId);
    },
    async addQuizResult(userId, i) {
      const rows = await q(
        'INSERT INTO vk_quiz_results (user_id, lesson_slug, score, total) VALUES ($1, $2, $3, $4) RETURNING *',
        [userId, i.lessonSlug, i.score, i.total],
      );
      return mapQuiz(rows[0]!);
    },
    async listQuizResults(userId) {
      const rows = await q('SELECT * FROM vk_quiz_results WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 500', [userId]);
      return rows.map(mapQuiz);
    },
  };
  function mapQuiz(r: Row): QuizResult {
    return { id: num(r.id), lessonSlug: String(r.lesson_slug), score: num(r.score), total: num(r.total), createdAt: date(r.created_at) };
  }

  const questions: QuestionRepo = {
    async list({ lessonSlug, q: text, userId, offset, limit }) {
      const where = ['q.deleted_at IS NULL'];
      const params: unknown[] = [];
      if (lessonSlug) where.push(`q.lesson_slug = $${params.push(lessonSlug)}`);
      if (userId) where.push(`q.user_id = $${params.push(userId)}`);
      if (text) {
        const p = params.push(likePattern(text));
        where.push(`(q.title ILIKE $${p} ESCAPE '\\' OR q.body ILIKE $${p} ESCAPE '\\')`);
      }
      const w = where.join(' AND ');
      const [{ count }] = (await q(`SELECT count(*) FROM vk_questions q WHERE ${w}`, params)) as [{ count: string }];
      const rows = await q(
        `${Q_SELECT} WHERE ${w} ORDER BY q.created_at DESC, q.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      );
      return { total: num(count), items: rows.map(mapQuestion) };
    },
    async get(id) {
      const rows = await q(`${Q_SELECT} WHERE q.id = $1 AND q.deleted_at IS NULL`, [id]);
      return rows[0] ? mapQuestion(rows[0]) : null;
    },
    async incrementView(id) {
      await q('UPDATE vk_questions SET view_count = view_count + 1 WHERE id = $1 AND deleted_at IS NULL', [id]);
    },
    async create(i) {
      const rows = await q('INSERT INTO vk_questions (user_id, lesson_slug, title, body) VALUES ($1, $2, $3, $4) RETURNING id', [
        i.userId,
        i.lessonSlug,
        i.title,
        i.body,
      ]);
      return (await questions.get(num(rows[0]!.id)))!;
    },
    async update(id, patch) {
      const sets: string[] = [];
      const params: unknown[] = [];
      if (patch.title !== undefined) sets.push(`title = $${params.push(patch.title)}`);
      if (patch.body !== undefined) sets.push(`body = $${params.push(patch.body)}`);
      if (patch.lessonSlug !== undefined) sets.push(`lesson_slug = $${params.push(patch.lessonSlug)}`);
      sets.push('updated_at = now()');
      const res = await pool.query(
        `UPDATE vk_questions SET ${sets.join(', ')} WHERE id = $${params.push(id)} AND deleted_at IS NULL`,
        params,
      );
      return res.rowCount ? questions.get(id) : null;
    },
    async softDelete(id) {
      const res = await pool.query('UPDATE vk_questions SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL', [id]);
      return (res.rowCount ?? 0) > 0;
    },
    async setAccepted(id, answerId) {
      const res = await pool.query(
        'UPDATE vk_questions SET accepted_answer_id = $1, updated_at = now() WHERE id = $2 AND deleted_at IS NULL',
        [answerId, id],
      );
      return res.rowCount ? questions.get(id) : null;
    },
  };

  const answers: AnswerRepo = {
    async listByQuestion(questionId) {
      const rows = await q(`${A_SELECT} WHERE a.question_id = $1 AND a.deleted_at IS NULL ORDER BY a.created_at, a.id`, [questionId]);
      return rows.map(mapAnswer);
    },
    async listByUser(userId, limit) {
      const rows = await q(
        `SELECT a.*, u.name AS author_name, u.picture AS author_picture, q.title AS question_title
         FROM vk_answers a JOIN vk_users u ON u.id = a.user_id JOIN vk_questions q ON q.id = a.question_id
         WHERE a.user_id = $1 AND a.deleted_at IS NULL AND q.deleted_at IS NULL
         ORDER BY a.created_at DESC, a.id DESC LIMIT $2`,
        [userId, limit],
      );
      return rows.map((r) => ({ ...mapAnswer(r), questionTitle: String(r.question_title) }));
    },
    async get(id) {
      const rows = await q(`${A_SELECT} WHERE a.id = $1 AND a.deleted_at IS NULL`, [id]);
      return rows[0] ? mapAnswer(rows[0]) : null;
    },
    async create(i) {
      const rows = await q('INSERT INTO vk_answers (question_id, user_id, body) VALUES ($1, $2, $3) RETURNING id', [
        i.questionId,
        i.userId,
        i.body,
      ]);
      return (await answers.get(num(rows[0]!.id)))!;
    },
    async update(id, body) {
      const res = await pool.query('UPDATE vk_answers SET body = $1, updated_at = now() WHERE id = $2 AND deleted_at IS NULL', [body, id]);
      return res.rowCount ? answers.get(id) : null;
    },
    async softDelete(id) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const res = await client.query('UPDATE vk_answers SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL', [id]);
        await client.query('UPDATE vk_questions SET accepted_answer_id = NULL WHERE accepted_answer_id = $1', [id]);
        await client.query('COMMIT');
        return (res.rowCount ?? 0) > 0;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };

  const fileCols = (f: AttachedFile | null) => [f?.fileName ?? null, f?.filePath ?? null, f?.fileSize ?? null, f?.fileMime ?? null];

  const documents: DocumentRepo = {
    async list({ category, q: text, userId, offset, limit }) {
      const where = ['d.deleted_at IS NULL'];
      const params: unknown[] = [];
      if (category) where.push(`d.category = $${params.push(category)}`);
      if (userId) where.push(`d.user_id = $${params.push(userId)}`);
      if (text) {
        const p = params.push(likePattern(text));
        where.push(
          `(d.title ILIKE $${p} ESCAPE '\\' OR d.summary ILIKE $${p} ESCAPE '\\' OR d.body ILIKE $${p} ESCAPE '\\'
            OR EXISTS (SELECT 1 FROM unnest(d.tags) t WHERE t ILIKE $${p} ESCAPE '\\'))`,
        );
      }
      const w = where.join(' AND ');
      const [{ count }] = (await q(`SELECT count(*) FROM vk_documents d WHERE ${w}`, params)) as [{ count: string }];
      const rows = await q(
        `${D_SELECT} WHERE ${w} ORDER BY d.created_at DESC, d.id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset],
      );
      return { total: num(count), items: rows.map(mapDocument) };
    },
    async get(id) {
      const rows = await q(`${D_SELECT} WHERE d.id = $1 AND d.deleted_at IS NULL`, [id]);
      return rows[0] ? mapDocument(rows[0]) : null;
    },
    async create(i) {
      const rows = await q(
        `INSERT INTO vk_documents (user_id, title, summary, body, category, tags, file_name, file_path, file_size, file_mime)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
        [i.userId, i.title, i.summary, i.body, i.category, i.tags, ...fileCols(i.file)],
      );
      return (await documents.get(num(rows[0]!.id)))!;
    },
    async update(id, patch) {
      const sets: string[] = [];
      const params: unknown[] = [];
      for (const key of ['title', 'summary', 'body', 'category'] as const) {
        const v = patch[key];
        if (v !== undefined) sets.push(`${key} = $${params.push(v)}`);
      }
      if (patch.tags !== undefined) sets.push(`tags = $${params.push(patch.tags)}`);
      if (patch.file !== undefined) {
        const [n, p, s, m] = fileCols(patch.file);
        sets.push(
          `file_name = $${params.push(n)}`,
          `file_path = $${params.push(p)}`,
          `file_size = $${params.push(s)}`,
          `file_mime = $${params.push(m)}`,
        );
      }
      sets.push('updated_at = now()');
      const res = await pool.query(
        `UPDATE vk_documents SET ${sets.join(', ')} WHERE id = $${params.push(id)} AND deleted_at IS NULL`,
        params,
      );
      return res.rowCount ? documents.get(id) : null;
    },
    async softDelete(id) {
      const res = await pool.query('UPDATE vk_documents SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL', [id]);
      return (res.rowCount ?? 0) > 0;
    },
    async categories() {
      const rows = await q(
        'SELECT category, count(*) AS count FROM vk_documents WHERE deleted_at IS NULL GROUP BY category ORDER BY category',
      );
      return rows.map((r) => ({ category: String(r.category), count: num(r.count) }));
    },
  };

  return {
    users,
    progress,
    questions,
    answers,
    documents,
    async ping() {
      let timer: NodeJS.Timeout | undefined;
      try {
        await Promise.race([
          pool.query('SELECT 1'),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`db ping timeout after ${pingTimeoutMs}ms`)), pingTimeoutMs);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
