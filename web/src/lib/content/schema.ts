import { z } from "zod";

/** Content contract: NiFiStep/content/README.md (VisualKube schema + seeFirst, quiz ≥ 5). */

export const LEVELS = ["초급", "중급", "고급"] as const;
export type Level = (typeof LEVELS)[number];

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug는 소문자·숫자·하이픈만 허용");

export const quizItemSchema = z
  .object({
    question: z.string().min(1),
    options: z.array(z.string().min(1)).length(4, "options는 정확히 4개"),
    answer: z.number().int().min(0),
    explanation: z.string().min(1),
  })
  .refine((q) => q.answer < q.options.length, { message: "answer가 options 범위(0~3)를 벗어남", path: ["answer"] });

export const seeFirstItemSchema = z.object({
  label: z.string().min(1),
  text: z.string().min(1),
});

export const lessonFrontmatterSchema = z.object({
  step: z.number().int().min(0).max(99),
  slug,
  title: z.string().min(1),
  subtitle: z.string().min(1),
  level: z.enum(LEVELS),
  duration: z.string().min(1),
  objectives: z.array(z.string().min(1)).length(3, "objectives는 정확히 3개"),
  diagram: z.string().regex(/^[A-Za-z0-9._-]+\.(svg|png|webp|jpe?g)$/, "diagram은 content/diagrams 안의 파일명"),
  diagramAlt: z.string().min(1),
  diagramCaption: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  seeFirst: z.array(seeFirstItemSchema).min(3, "seeFirst는 3~5개").max(5, "seeFirst는 3~5개"),
  quiz: z.array(quizItemSchema).min(5, "quiz는 5개 이상"),
});

export const guideFrontmatterSchema = z.object({
  slug,
  title: z.string().min(1),
  description: z.string().min(1),
  order: z.number().int(),
});

export type LessonFrontmatter = z.infer<typeof lessonFrontmatterSchema>;
export type QuizItem = z.infer<typeof quizItemSchema>;
export type SeeFirstItem = z.infer<typeof seeFirstItemSchema>;
export type GuideFrontmatter = z.infer<typeof guideFrontmatterSchema>;

export interface Lesson extends LessonFrontmatter {
  body: string;
  fileName: string;
}

export interface Guide extends GuideFrontmatter {
  body: string;
  fileName: string;
}

/** Minimal lesson info safe to hand to client components. */
export interface LessonSummary {
  step: number;
  slug: string;
  title: string;
  subtitle: string;
  level: Level;
  duration: string;
  tags: string[];
}

export const toSummary = (l: Lesson): LessonSummary => ({
  step: l.step,
  slug: l.slug,
  title: l.title,
  subtitle: l.subtitle,
  level: l.level,
  duration: l.duration,
  tags: l.tags,
});

export interface GuideSummary {
  slug: string;
  title: string;
  description: string;
  order: number;
}

export const toGuideSummary = (g: Guide): GuideSummary => ({ slug: g.slug, title: g.title, description: g.description, order: g.order });
