import fs from 'node:fs';
import { Router, type Request, type RequestHandler } from 'express';
import type { AppConfig } from '../config';
import type { Repositories, AttachedFile } from '../repositories/types';
import type { Services } from '../services';
import { publicUser, publicDocument } from '../services';
import { AppError, unauthorized } from '../errors';
import { SESSION_COOKIE, cookieOptions, requireAuth, signSession } from '../auth/session';
import {
  acceptSchema,
  answerSchema,
  credentialSchema,
  devLoginSchema,
  documentCreateSchema,
  documentListQuery,
  documentPatchSchema,
  idParam,
  progressSyncSchema,
  questionCreateSchema,
  questionListQuery,
  questionPatchSchema,
  quizResultSchema,
  slugSchema,
} from '../schemas';
import { checkFileType, contentDisposition, createUploader, normalizeOriginalName, removeStoredFile, safeUploadPath } from '../storage/files';
import { limiter } from '../middleware/security';

export interface ApiDeps {
  config: Pick<AppConfig, 'jwtSecret' | 'cookieSecure' | 'devLoginEnabled' | 'uploadDir' | 'rateLimitDisabled'>;
  repos: Repositories;
  services: Services;
  healthTimeoutMs?: number;
}

const id = (req: Request, key = 'id') => idParam.parse(req.params[key]);
const user = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user;
};

export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

export function createApiRouter({ config, repos, services, healthTimeoutMs = 2_000 }: ApiDeps): Router {
  const r = Router();
  const upload = createUploader(config.uploadDir);
  const authLimit = limiter({ windowMs: 60_000, limit: 20, disabled: config.rateLimitDisabled });
  const writeLimit = limiter({ windowMs: 60_000, limit: 60, disabled: config.rateLimitDisabled, onlyWrites: true });

  // ---------- health ----------
  r.get('/health', async (req, res) => {
    const started = Date.now();
    try {
      await withTimeout(repos.ping(), healthTimeoutMs, 'db ping');
      res.json({ status: 'ok', db: 'up', latencyMs: Date.now() - started, time: new Date().toISOString() });
    } catch (err) {
      req.log?.error({ msg: (err as Error).message }, 'health check: db unavailable');
      res.status(503).json({ status: 'degraded', db: 'down', time: new Date().toISOString() });
    }
  });

  // ---------- auth ----------
  const issueSession: RequestHandler = (req, res) => {
    const u = user(req);
    res.cookie(SESSION_COOKIE, signSession(u, config.jwtSecret), cookieOptions(config.cookieSecure));
    res.json({ user: publicUser(u) });
  };

  r.post(
    '/auth/google',
    authLimit,
    async (req, _res, next) => {
      const { credential } = credentialSchema.parse(req.body ?? {});
      req.user = await services.auth.loginWithGoogle(credential);
      next();
    },
    issueSession,
  );

  r.post(
    '/auth/dev-login',
    (req, _res, next) => (config.devLoginEnabled ? next() : next(new AppError('NOT_FOUND', '요청한 API가 없습니다.'))),
    async (req, _res, next) => {
      req.user = await services.auth.devLogin(devLoginSchema.parse(req.body ?? {}));
      req.log?.warn({ userId: req.user.id }, 'dev login used');
      next();
    },
    issueSession,
  );

  r.get('/auth/me', (req, res) => {
    res.json({ user: req.user ? publicUser(req.user) : null });
  });

  r.post('/auth/logout', (_req, res) => {
    const { maxAge: _m, ...opts } = cookieOptions(config.cookieSecure);
    res.clearCookie(SESSION_COOKIE, opts);
    res.json({ ok: true });
  });

  // ---------- progress ----------
  r.get('/progress', requireAuth, async (req, res) => {
    res.json(await services.progress.summary(user(req).id));
  });
  r.put('/progress/:slug', requireAuth, writeLimit, async (req, res) => {
    const item = await services.progress.complete(user(req).id, slugSchema.parse(req.params.slug));
    res.json({ item });
  });
  r.delete('/progress/:slug', requireAuth, writeLimit, async (req, res) => {
    await services.progress.remove(user(req).id, slugSchema.parse(req.params.slug));
    res.status(204).end();
  });
  r.post('/progress/sync', requireAuth, writeLimit, async (req, res) => {
    const { items } = progressSyncSchema.parse(req.body ?? {});
    res.json({ items: await services.progress.sync(user(req).id, items) });
  });
  r.post('/quiz-results', requireAuth, writeLimit, async (req, res) => {
    const result = await services.progress.addQuiz(user(req).id, quizResultSchema.parse(req.body ?? {}));
    res.status(201).json({ result });
  });

  // ---------- Q&A ----------
  r.get('/questions', async (req, res) => {
    res.json(await services.qna.list(questionListQuery.parse(req.query)));
  });
  r.get('/questions/:id', async (req, res) => {
    res.json(await services.qna.detail(id(req)));
  });
  r.post('/questions', requireAuth, writeLimit, async (req, res) => {
    const question = await services.qna.create(user(req), questionCreateSchema.parse(req.body ?? {}));
    res.status(201).json({ question });
  });
  r.patch('/questions/:id', requireAuth, writeLimit, async (req, res) => {
    const qid = id(req);
    res.json({ question: await services.qna.update(req.user, qid, questionPatchSchema.parse(req.body ?? {})) });
  });
  r.delete('/questions/:id', requireAuth, writeLimit, async (req, res) => {
    await services.qna.remove(req.user, id(req));
    res.status(204).end();
  });
  r.post('/questions/:id/answers', requireAuth, writeLimit, async (req, res) => {
    const qid = id(req);
    const answer = await services.qna.answer(user(req), qid, answerSchema.parse(req.body ?? {}).body);
    res.status(201).json({ answer });
  });
  r.post('/questions/:id/accept', requireAuth, writeLimit, async (req, res) => {
    const qid = id(req);
    const { answerId } = acceptSchema.parse(req.body ?? {});
    res.json({ question: await services.qna.accept(user(req), qid, answerId) });
  });
  r.patch('/answers/:id', requireAuth, writeLimit, async (req, res) => {
    const aid = id(req);
    res.json({ answer: await services.qna.updateAnswer(req.user, aid, answerSchema.parse(req.body ?? {}).body) });
  });
  r.delete('/answers/:id', requireAuth, writeLimit, async (req, res) => {
    await services.qna.removeAnswer(req.user, id(req));
    res.status(204).end();
  });

  // ---------- documents ----------
  const toAttached = (file: Express.Multer.File | undefined): AttachedFile | null => {
    if (!file) return null;
    const original = normalizeOriginalName(file.originalname);
    const { mime } = checkFileType(original, file.mimetype);
    return { fileName: original, filePath: file.filename, fileSize: file.size, fileMime: mime };
  };
  /** Runs handler; if it throws after multer stored a file, removes the orphan. */
  const cleanupOnError =
    (fn: RequestHandler): RequestHandler =>
    async (req, res, next) => {
      try {
        await fn(req, res, next);
      } catch (err) {
        await removeStoredFile(config.uploadDir, req.file?.filename);
        throw err;
      }
    };

  r.get('/documents', async (req, res) => {
    res.json(await services.documents.list(documentListQuery.parse(req.query)));
  });
  r.get('/documents/:id', async (req, res) => {
    res.json({ document: publicDocument(await services.documents.get(id(req))) });
  });
  r.post(
    '/documents',
    requireAuth,
    writeLimit,
    upload.single('file'),
    cleanupOnError(async (req, res) => {
      const input = documentCreateSchema.parse(req.body ?? {});
      const doc = await services.documents.create(user(req), { ...input, file: toAttached(req.file) });
      req.log?.info({ documentId: doc.id, hasFile: !!doc.file, size: doc.file?.fileSize }, 'document created');
      res.status(201).json({ document: publicDocument(doc) });
    }),
  );
  r.patch(
    '/documents/:id',
    requireAuth,
    writeLimit,
    upload.single('file'),
    cleanupOnError(async (req, res) => {
      const did = id(req);
      const { removeFile, ...patch } = documentPatchSchema.parse(req.body ?? {});
      const newFile = toAttached(req.file);
      const filePatch = newFile ? { file: newFile } : removeFile ? { file: null } : {};
      const { before, after } = await services.documents.update(req.user, did, { ...patch, ...filePatch });
      if ('file' in filePatch && before.file) await removeStoredFile(config.uploadDir, before.file.filePath);
      res.json({ document: publicDocument(after) });
    }),
  );
  r.delete('/documents/:id', requireAuth, writeLimit, async (req, res) => {
    await services.documents.remove(req.user, id(req));
    // soft delete: the file stays on disk so the record can be restored by an admin
    res.status(204).end();
  });
  r.get('/documents/:id/file', async (req, res) => {
    const doc = await services.documents.get(id(req));
    if (!doc.file) throw new AppError('NOT_FOUND', '첨부 파일이 없습니다.');
    const full = safeUploadPath(config.uploadDir, doc.file.filePath);
    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(full);
    } catch {
      req.log?.error({ documentId: doc.id }, 'attachment missing on disk');
      throw new AppError('NOT_FOUND', '첨부 파일을 찾을 수 없습니다.');
    }
    res.setHeader('Content-Type', doc.file.fileMime);
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Content-Disposition', contentDisposition(doc.file.fileName));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    await new Promise<void>((resolve, reject) => {
      const stream = fs.createReadStream(full);
      stream.on('error', reject);
      stream.on('end', () => resolve());
      stream.pipe(res);
    });
  });

  // ---------- me ----------
  r.get('/me/activity', requireAuth, async (req, res) => {
    res.json(await services.activity.forUser(user(req).id));
  });

  return r;
}
