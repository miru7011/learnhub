import { z } from 'zod';

/** Input contracts. Length limits are enforced here and mirrored in the DB column sizes. */

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug 형식이 올바르지 않습니다');

export const idParam = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);

const pageNum = z.coerce.number().int().min(1).max(10_000).default(1);
const pageSizeNum = z.coerce.number().int().min(1).max(50).default(20);
const searchText = z
  .string()
  .trim()
  .max(100)
  .optional()
  .transform((v) => (v ? v : undefined));

export const credentialSchema = z.object({ credential: z.string().min(10).max(4096) });

export const devLoginSchema = z.object({
  email: z.string().trim().email().max(320).default('e2e@visualkube.test'),
  name: z.string().trim().min(1).max(100).default('E2E 테스터'),
  role: z.enum(['user', 'admin']).default('user'),
});

export const progressSyncSchema = z.object({
  items: z
    .array(
      z.object({
        slug: slugSchema,
        completedAt: z.coerce.date().optional(),
      }),
    )
    .max(200),
});

export const quizResultSchema = z
  .object({
    lessonSlug: slugSchema,
    score: z.number().int().min(0).max(100),
    total: z.number().int().min(1).max(100),
  })
  .refine((v) => v.score <= v.total, { message: 'score는 total 이하여야 합니다', path: ['score'] });

export const questionListQuery = z.object({
  lesson: slugSchema.optional(),
  q: searchText,
  page: pageNum,
  pageSize: pageSizeNum,
});

const title = z.string().trim().min(2, '제목은 2자 이상').max(200, '제목은 200자 이하');
const body = z.string().trim().min(1, '내용을 입력하세요').max(20_000, '내용은 20,000자 이하');

export const questionCreateSchema = z.object({
  title,
  body,
  lessonSlug: slugSchema.nullish().transform((v) => v ?? null),
});

export const questionPatchSchema = z
  .object({ title: title.optional(), body: body.optional(), lessonSlug: slugSchema.nullish() })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: '변경할 항목이 없습니다' });

export const answerSchema = z.object({ body: z.string().trim().min(1, '내용을 입력하세요').max(10_000, '답변은 10,000자 이하') });

export const acceptSchema = z.object({ answerId: idParam.nullable() });

export const DOCUMENT_CATEGORIES = ['guide', 'cheatsheet', 'troubleshooting', 'reference', 'etc'] as const;

export const documentListQuery = z.object({
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  q: searchText,
  page: pageNum,
  pageSize: pageSizeNum,
});

/** Tags arrive as a JSON array string or comma separated text (multipart). */
const tagsField = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v, ctx) => {
    if (v === undefined) return undefined;
    let arr: unknown = v;
    if (typeof v === 'string') {
      const s = v.trim();
      if (s.startsWith('[')) {
        try {
          arr = JSON.parse(s);
        } catch {
          ctx.addIssue({ code: 'custom', message: 'tags JSON 형식 오류' });
          return z.NEVER;
        }
      } else arr = s ? s.split(',') : [];
    }
    if (!Array.isArray(arr)) {
      ctx.addIssue({ code: 'custom', message: 'tags는 배열이어야 합니다' });
      return z.NEVER;
    }
    const tags = [...new Set(arr.map((t) => String(t).trim().toLowerCase()).filter(Boolean))];
    if (tags.length > 10 || tags.some((t) => t.length > 30)) {
      ctx.addIssue({ code: 'custom', message: '태그는 최대 10개, 각 30자 이하' });
      return z.NEVER;
    }
    return tags;
  });

const docTitle = title;
const docSummary = z.string().trim().max(500, '요약은 500자 이하');
const docBody = z.string().max(100_000, '본문은 100,000자 이하');

export const documentCreateSchema = z.object({
  title: docTitle,
  summary: docSummary.default(''),
  body: docBody.default(''),
  category: z.enum(DOCUMENT_CATEGORIES),
  tags: tagsField.transform((t) => t ?? []),
});

export const documentPatchSchema = z.object({
  title: docTitle.optional(),
  summary: docSummary.optional(),
  body: docBody.optional(),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  tags: tagsField,
  removeFile: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || v === 'true'),
});
