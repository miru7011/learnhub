import type { Logger } from '../logger';
import type { Repositories, User, Question, Answer, DocumentRec, AttachedFile } from '../repositories/types';
import type { TokenVerifier } from '../auth/tokenVerifier';
import { InvalidTokenError } from '../auth/tokenVerifier';
import { AppError, notFound, forbidden } from '../errors';
import { assertOwnerOrAdmin } from '../auth/session';

/** Business rules. Routes only parse input and shape HTTP; all decisions live here. */

export const publicUser = (u: User) => ({ id: u.id, email: u.email, name: u.name, picture: u.picture, role: u.role });

export interface ServiceDeps {
  repos: Repositories;
  verifier: TokenVerifier;
  adminEmails: string[];
  logger: Logger;
}

export function createServices({ repos, verifier, adminEmails, logger }: ServiceDeps) {
  const roleFor = (email: string) => (adminEmails.includes(email.toLowerCase()) ? 'admin' : 'user') as User['role'];

  const auth = {
    async loginWithGoogle(credential: string): Promise<User> {
      let id;
      try {
        id = await verifier.verify(credential);
      } catch (err) {
        if (err instanceof InvalidTokenError) {
          logger.warn({ reason: err.message }, 'google token rejected');
          throw new AppError('UNAUTHORIZED', 'Google 인증 토큰이 유효하지 않습니다.');
        }
        throw err;
      }
      if (!id.emailVerified) throw new AppError('FORBIDDEN', '이메일 인증이 완료된 Google 계정만 사용할 수 있습니다.');
      const user = await repos.users.upsertByGoogleSub({
        googleSub: id.sub,
        email: id.email,
        name: id.name.slice(0, 200),
        picture: id.picture,
        role: roleFor(id.email),
      });
      logger.info({ userId: user.id, role: user.role }, 'user logged in');
      return user;
    },
    async devLogin(input: { email: string; name: string; role: User['role'] }): Promise<User> {
      return repos.users.upsertByGoogleSub({ googleSub: `dev:${input.email}`, email: input.email, name: input.name, picture: null, role: input.role });
    },
  };

  const progress = {
    async summary(userId: number) {
      const [items, quiz] = await Promise.all([repos.progress.list(userId), repos.progress.listQuizResults(userId)]);
      // best score per lesson (latest first in quiz list)
      const best = new Map<string, { lessonSlug: string; bestScore: number; total: number; attempts: number; lastAt: Date }>();
      for (const r of quiz) {
        const cur = best.get(r.lessonSlug);
        if (!cur) best.set(r.lessonSlug, { lessonSlug: r.lessonSlug, bestScore: r.score, total: r.total, attempts: 1, lastAt: r.createdAt });
        else {
          cur.attempts++;
          if (r.score / r.total > cur.bestScore / cur.total) {
            cur.bestScore = r.score;
            cur.total = r.total;
          }
        }
      }
      return { items, quiz: [...best.values()] };
    },
    complete: (userId: number, slug: string) => repos.progress.complete(userId, slug),
    async remove(userId: number, slug: string) {
      const ok = await repos.progress.remove(userId, slug);
      if (!ok) throw notFound('완료 기록');
    },
    async sync(userId: number, items: { slug: string; completedAt?: Date }[]) {
      const nowMs = Date.now();
      const normalized = items.map((i) => {
        // clamp invalid/future timestamps from the client to now
        const t = i.completedAt && !Number.isNaN(i.completedAt.getTime()) && i.completedAt.getTime() <= nowMs ? i.completedAt : new Date(nowMs);
        return { lessonSlug: i.slug, completedAt: t };
      });
      return repos.progress.merge(userId, normalized);
    },
    addQuiz: (userId: number, input: { lessonSlug: string; score: number; total: number }) => repos.progress.addQuizResult(userId, input),
  };

  async function liveQuestion(id: number): Promise<Question> {
    const q = await repos.questions.get(id);
    if (!q) throw notFound('질문');
    return q;
  }
  async function liveAnswer(id: number): Promise<Answer> {
    const a = await repos.answers.get(id);
    if (!a) throw notFound('답변');
    return a;
  }

  const qna = {
    async list(query: { lesson?: string; q?: string; page: number; pageSize: number }) {
      const offset = (query.page - 1) * query.pageSize;
      const res = await repos.questions.list({ lessonSlug: query.lesson, q: query.q, offset, limit: query.pageSize });
      return { ...res, page: query.page, pageSize: query.pageSize, totalPages: Math.max(1, Math.ceil(res.total / query.pageSize)) };
    },
    async detail(id: number) {
      await liveQuestion(id);
      await repos.questions.incrementView(id);
      const [question, answers] = await Promise.all([liveQuestion(id), repos.answers.listByQuestion(id)]);
      return { question, answers };
    },
    create: (user: User, input: { title: string; body: string; lessonSlug: string | null }) =>
      repos.questions.create({ userId: user.id, ...input }),
    async update(user: User | undefined, id: number, patch: { title?: string; body?: string; lessonSlug?: string | null }) {
      const q = await liveQuestion(id);
      assertOwnerOrAdmin(user, q.userId);
      return (await repos.questions.update(id, patch)) ?? Promise.reject(notFound('질문'));
    },
    async remove(user: User | undefined, id: number) {
      const q = await liveQuestion(id);
      assertOwnerOrAdmin(user, q.userId);
      await repos.questions.softDelete(id);
    },
    async answer(user: User, questionId: number, body: string) {
      await liveQuestion(questionId);
      return repos.answers.create({ questionId, userId: user.id, body });
    },
    async updateAnswer(user: User | undefined, id: number, body: string) {
      const a = await liveAnswer(id);
      assertOwnerOrAdmin(user, a.userId);
      return (await repos.answers.update(id, body)) ?? Promise.reject(notFound('답변'));
    },
    async removeAnswer(user: User | undefined, id: number) {
      const a = await liveAnswer(id);
      assertOwnerOrAdmin(user, a.userId);
      await repos.answers.softDelete(id);
    },
    async accept(user: User, questionId: number, answerId: number | null) {
      const q = await liveQuestion(questionId);
      if (q.userId !== user.id) throw forbidden('질문 작성자만 답변을 채택할 수 있습니다.');
      if (answerId !== null) {
        const a = await liveAnswer(answerId);
        if (a.questionId !== questionId) throw new AppError('BAD_REQUEST', '이 질문에 달린 답변이 아닙니다.');
      }
      return (await repos.questions.setAccepted(questionId, answerId))!;
    },
  };

  const documents = {
    async list(query: { category?: string; q?: string; page: number; pageSize: number }) {
      const offset = (query.page - 1) * query.pageSize;
      const [res, categories] = await Promise.all([
        repos.documents.list({ category: query.category, q: query.q, offset, limit: query.pageSize }),
        repos.documents.categories(),
      ]);
      return {
        ...res,
        items: res.items.map(publicDocument),
        categories,
        page: query.page,
        pageSize: query.pageSize,
        totalPages: Math.max(1, Math.ceil(res.total / query.pageSize)),
      };
    },
    async get(id: number) {
      const d = await repos.documents.get(id);
      if (!d) throw notFound('문서');
      return d;
    },
    create: (user: User, input: { title: string; summary: string; body: string; category: string; tags: string[]; file: AttachedFile | null }) =>
      repos.documents.create({ userId: user.id, ...input }),
    async update(
      user: User | undefined,
      id: number,
      patch: { title?: string; summary?: string; body?: string; category?: string; tags?: string[]; file?: AttachedFile | null },
    ) {
      const d = await documents.get(id);
      assertOwnerOrAdmin(user, d.userId);
      const updated = await repos.documents.update(id, patch);
      if (!updated) throw notFound('문서');
      return { before: d, after: updated };
    },
    async remove(user: User | undefined, id: number) {
      const d = await documents.get(id);
      assertOwnerOrAdmin(user, d.userId);
      await repos.documents.softDelete(id);
      return d;
    },
  };

  const activity = {
    async forUser(userId: number) {
      const [questions, answers, docs] = await Promise.all([
        repos.questions.list({ userId, offset: 0, limit: 50 }),
        repos.answers.listByUser(userId, 50),
        repos.documents.list({ userId, offset: 0, limit: 50 }),
      ]);
      return { questions: questions.items, answers, documents: docs.items.map(publicDocument) };
    },
  };

  return { auth, progress, qna, documents, activity };
}

/** Hides the stored path; clients only see name/size/mime. */
export function publicDocument(d: DocumentRec) {
  const { file, ...rest } = d;
  return { ...rest, file: file ? { name: file.fileName, size: file.fileSize, mime: file.fileMime } : null };
}

export type Services = ReturnType<typeof createServices>;
