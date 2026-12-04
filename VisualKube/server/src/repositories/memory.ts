import type {
  Answer,
  AnswerRepo,
  Author,
  DocumentRec,
  DocumentRepo,
  ProgressItem,
  ProgressRepo,
  Question,
  QuestionRepo,
  QuizResult,
  Repositories,
  User,
  UserRepo,
} from './types';

/** In-memory repositories used by unit/contract tests. Mirrors pg semantics (soft delete, ordering, search). */

interface QRow {
  id: number;
  userId: number;
  lessonSlug: string | null;
  title: string;
  body: string;
  acceptedAnswerId: number | null;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}
interface ARow {
  id: number;
  questionId: number;
  userId: number;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}
type DRow = Omit<DocumentRec, 'author'> & { deletedAt: Date | null };

const contains = (hay: string, needle: string) => hay.toLowerCase().includes(needle.toLowerCase());

export interface MemoryOptions {
  /** Simulate DB outage for ping(): 'down' rejects, 'hang' never resolves. */
  pingMode?: 'up' | 'down' | 'hang';
}

export function createMemoryRepositories(opts: MemoryOptions = {}): Repositories & { setPingMode(m: MemoryOptions['pingMode']): void } {
  let pingMode = opts.pingMode ?? 'up';
  // monotonic clock so ordering is deterministic even within the same millisecond
  let tick = Date.now();
  const now = () => new Date(++tick);

  const users = new Map<number, User>();
  const progress = new Map<string, ProgressItem & { userId: number }>();
  const quiz: (QuizResult & { userId: number })[] = [];
  const questions = new Map<number, QRow>();
  const answers = new Map<number, ARow>();
  const documents = new Map<number, DRow>();
  const seq = { user: 0, quiz: 0, q: 0, a: 0, d: 0 };

  const author = (userId: number): Author => {
    const u = users.get(userId);
    return { id: userId, name: u?.name ?? '알 수 없음', picture: u?.picture ?? null };
  };
  const liveAnswers = (questionId: number) =>
    [...answers.values()].filter((a) => a.questionId === questionId && !a.deletedAt);
  const toQ = (r: QRow): Question => ({
    id: r.id,
    userId: r.userId,
    author: author(r.userId),
    lessonSlug: r.lessonSlug,
    title: r.title,
    body: r.body,
    acceptedAnswerId: r.acceptedAnswerId,
    viewCount: r.viewCount,
    answerCount: liveAnswers(r.id).length,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  });
  const toA = (r: ARow): Answer => ({
    id: r.id,
    questionId: r.questionId,
    userId: r.userId,
    author: author(r.userId),
    body: r.body,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  });
  const toD = (r: DRow): DocumentRec => {
    const { deletedAt: _d, ...rest } = r;
    return { ...rest, tags: [...r.tags], author: author(r.userId) };
  };
  const pkey = (userId: number, slug: string) => `${userId}:${slug}`;

  const userRepo: UserRepo = {
    async upsertByGoogleSub(input) {
      const existing = [...users.values()].find((u) => u.googleSub === input.googleSub);
      const t = now();
      if (existing) {
        Object.assign(existing, { email: input.email, name: input.name, picture: input.picture, role: input.role, lastLoginAt: t });
        return { ...existing };
      }
      const u: User = { id: ++seq.user, ...input, createdAt: t, lastLoginAt: t };
      users.set(u.id, u);
      return { ...u };
    },
    async findById(id) {
      const u = users.get(id);
      return u ? { ...u } : null;
    },
  };

  const progressRepo: ProgressRepo = {
    async list(userId) {
      return [...progress.values()]
        .filter((p) => p.userId === userId)
        .sort((a, b) => a.completedAt.getTime() - b.completedAt.getTime())
        .map(({ lessonSlug, completedAt }) => ({ lessonSlug, completedAt }));
    },
    async complete(userId, lessonSlug, completedAt) {
      const k = pkey(userId, lessonSlug);
      const ex = progress.get(k);
      if (ex) return { lessonSlug, completedAt: ex.completedAt };
      const item = { userId, lessonSlug, completedAt: completedAt ?? now() };
      progress.set(k, item);
      return { lessonSlug, completedAt: item.completedAt };
    },
    async remove(userId, lessonSlug) {
      return progress.delete(pkey(userId, lessonSlug));
    },
    async merge(userId, items) {
      for (const it of items) {
        const k = pkey(userId, it.lessonSlug);
        const ex = progress.get(k);
        if (!ex) progress.set(k, { userId, lessonSlug: it.lessonSlug, completedAt: it.completedAt });
        else if (it.completedAt < ex.completedAt) ex.completedAt = it.completedAt;
      }
      return progressRepo.list(userId);
    },
    async addQuizResult(userId, input) {
      const r = { id: ++seq.quiz, userId, ...input, createdAt: now() };
      quiz.push(r);
      const { userId: _u, ...rest } = r;
      return rest;
    },
    async listQuizResults(userId) {
      return quiz
        .filter((q) => q.userId === userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map(({ userId: _u, ...rest }) => rest);
    },
  };

  const questionRepo: QuestionRepo = {
    async list({ lessonSlug, q, userId, offset, limit }) {
      const rows = [...questions.values()]
        .filter((r) => !r.deletedAt)
        .filter((r) => (lessonSlug ? r.lessonSlug === lessonSlug : true))
        .filter((r) => (userId ? r.userId === userId : true))
        .filter((r) => (q ? contains(r.title, q) || contains(r.body, q) : true))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
      return { total: rows.length, items: rows.slice(offset, offset + limit).map(toQ) };
    },
    async get(id) {
      const r = questions.get(id);
      return r && !r.deletedAt ? toQ(r) : null;
    },
    async incrementView(id) {
      const r = questions.get(id);
      if (r && !r.deletedAt) r.viewCount++;
    },
    async create(input) {
      const t = now();
      const r: QRow = { id: ++seq.q, ...input, acceptedAnswerId: null, viewCount: 0, createdAt: t, updatedAt: t, deletedAt: null };
      questions.set(r.id, r);
      return toQ(r);
    },
    async update(id, patch) {
      const r = questions.get(id);
      if (!r || r.deletedAt) return null;
      if (patch.title !== undefined) r.title = patch.title;
      if (patch.body !== undefined) r.body = patch.body;
      if (patch.lessonSlug !== undefined) r.lessonSlug = patch.lessonSlug;
      r.updatedAt = now();
      return toQ(r);
    },
    async softDelete(id) {
      const r = questions.get(id);
      if (!r || r.deletedAt) return false;
      r.deletedAt = now();
      return true;
    },
    async setAccepted(id, answerId) {
      const r = questions.get(id);
      if (!r || r.deletedAt) return null;
      r.acceptedAnswerId = answerId;
      r.updatedAt = now();
      return toQ(r);
    },
  };

  const answerRepo: AnswerRepo = {
    async listByQuestion(questionId) {
      return liveAnswers(questionId)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map(toA);
    },
    async listByUser(userId, limit) {
      return [...answers.values()]
        .filter((a) => a.userId === userId && !a.deletedAt)
        .filter((a) => {
          const q = questions.get(a.questionId);
          return q && !q.deletedAt;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit)
        .map((a) => ({ ...toA(a), questionTitle: questions.get(a.questionId)!.title }));
    },
    async get(id) {
      const r = answers.get(id);
      return r && !r.deletedAt ? toA(r) : null;
    },
    async create(input) {
      const t = now();
      const r: ARow = { id: ++seq.a, ...input, createdAt: t, updatedAt: t, deletedAt: null };
      answers.set(r.id, r);
      return toA(r);
    },
    async update(id, body) {
      const r = answers.get(id);
      if (!r || r.deletedAt) return null;
      r.body = body;
      r.updatedAt = now();
      return toA(r);
    },
    async softDelete(id) {
      const r = answers.get(id);
      if (!r || r.deletedAt) return false;
      r.deletedAt = now();
      for (const q of questions.values()) if (q.acceptedAnswerId === id) q.acceptedAnswerId = null;
      return true;
    },
  };

  const documentRepo: DocumentRepo = {
    async list({ category, q, userId, offset, limit }) {
      const rows = [...documents.values()]
        .filter((r) => !r.deletedAt)
        .filter((r) => (category ? r.category === category : true))
        .filter((r) => (userId ? r.userId === userId : true))
        .filter((r) =>
          q ? contains(r.title, q) || contains(r.summary, q) || contains(r.body, q) || r.tags.some((t) => contains(t, q)) : true,
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
      return { total: rows.length, items: rows.slice(offset, offset + limit).map(toD) };
    },
    async get(id) {
      const r = documents.get(id);
      return r && !r.deletedAt ? toD(r) : null;
    },
    async create(input) {
      const t = now();
      const r: DRow = { id: ++seq.d, ...input, tags: [...input.tags], createdAt: t, updatedAt: t, deletedAt: null };
      documents.set(r.id, r);
      return toD(r);
    },
    async update(id, patch) {
      const r = documents.get(id);
      if (!r || r.deletedAt) return null;
      for (const key of ['title', 'summary', 'body', 'category'] as const) {
        const v = patch[key];
        if (v !== undefined) r[key] = v;
      }
      if (patch.tags !== undefined) r.tags = [...patch.tags];
      if (patch.file !== undefined) r.file = patch.file;
      r.updatedAt = now();
      return toD(r);
    },
    async softDelete(id) {
      const r = documents.get(id);
      if (!r || r.deletedAt) return false;
      r.deletedAt = now();
      return true;
    },
    async categories() {
      const counts = new Map<string, number>();
      for (const r of documents.values()) if (!r.deletedAt) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
      return [...counts.entries()]
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => a.category.localeCompare(b.category));
    },
  };

  return {
    users: userRepo,
    progress: progressRepo,
    questions: questionRepo,
    answers: answerRepo,
    documents: documentRepo,
    async ping() {
      if (pingMode === 'down') throw new Error('memory db is down (simulated)');
      if (pingMode === 'hang') await new Promise(() => {});
    },
    setPingMode(m) {
      pingMode = m ?? 'up';
    },
  };
}
