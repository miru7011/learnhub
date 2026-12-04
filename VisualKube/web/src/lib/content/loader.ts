import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { ZodError } from "zod";
import { guideFrontmatterSchema, lessonFrontmatterSchema, type Guide, type Lesson } from "./schema";

/** Raised for any content contract violation; message names the file and every failing field. */
export class ContentError extends Error {
  constructor(
    readonly file: string,
    readonly problems: string[],
  ) {
    super(`[content] ${file}\n  - ${problems.join("\n  - ")}`);
    this.name = "ContentError";
  }
}

/** content/ root. Override with CONTENT_DIR (absolute or relative to the web app). */
export function contentRoot(): string {
  const fromEnv = process.env.CONTENT_DIR;
  // content is read at build/request time from the repo, not bundled: keep it out of output file tracing
  return fromEnv ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), fromEnv) : path.resolve(/*turbopackIgnore: true*/ process.cwd(), "..", "content");
}

const zodProblems = (err: ZodError) =>
  err.issues.map((i) => `${i.path.length ? i.path.join(".") : "(root)"}: ${i.message}`);

const LESSON_FILE = /^(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;

function listMarkdown(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .sort();
}

function parseFile(file: string) {
  // normalize Windows line endings so code blocks copy exactly what is shown
  const raw = fs.readFileSync(file, "utf8").replace(/\r\n?/g, "\n");
  try {
    return matter(raw);
  } catch (err) {
    throw new ContentError(file, [`frontmatter YAML 파싱 실패: ${(err as Error).message}`]);
  }
}

export function parseLessonFile(file: string): Lesson {
  const base = path.basename(file);
  const m = LESSON_FILE.exec(base);
  if (!m) throw new ContentError(file, ["파일명은 NN-slug.md 형식이어야 합니다"]);
  const { data, content } = parseFile(file);
  const parsed = lessonFrontmatterSchema.safeParse(data);
  if (!parsed.success) throw new ContentError(file, zodProblems(parsed.error));
  const fm = parsed.data;
  const problems: string[] = [];
  if (fm.step !== Number(m[1])) problems.push(`step(${fm.step})이 파일 번호(${m[1]})와 다릅니다`);
  if (fm.slug !== m[2]) problems.push(`slug(${fm.slug})가 파일명 slug(${m[2]})와 다릅니다`);
  if (!content.trim()) problems.push("본문이 비어 있습니다");
  if (problems.length) throw new ContentError(file, problems);
  return { ...fm, body: content, fileName: base };
}

export function parseGuideFile(file: string): Guide {
  const { data, content } = parseFile(file);
  const parsed = guideFrontmatterSchema.safeParse(data);
  if (!parsed.success) throw new ContentError(file, zodProblems(parsed.error));
  return { ...parsed.data, body: content, fileName: path.basename(file) };
}

/** Loads every lesson, sorted by step. Throws ContentError on any contract violation or duplicate step/slug. */
export function loadLessons(root = contentRoot()): Lesson[] {
  const dir = path.join(root, "lessons");
  const lessons = listMarkdown(dir).map((f) => parseLessonFile(path.join(dir, f)));
  const seenStep = new Map<number, string>();
  const seenSlug = new Map<string, string>();
  for (const l of lessons) {
    if (seenStep.has(l.step)) throw new ContentError(l.fileName, [`step ${l.step} 중복 (${seenStep.get(l.step)})`]);
    if (seenSlug.has(l.slug)) throw new ContentError(l.fileName, [`slug ${l.slug} 중복 (${seenSlug.get(l.slug)})`]);
    seenStep.set(l.step, l.fileName);
    seenSlug.set(l.slug, l.fileName);
  }
  return lessons.sort((a, b) => a.step - b.step);
}

export function loadGuides(root = contentRoot()): Guide[] {
  const dir = path.join(root, "guides");
  const guides = listMarkdown(dir).map((f) => parseGuideFile(path.join(dir, f)));
  const seen = new Set<string>();
  for (const g of guides) {
    if (seen.has(g.slug)) throw new ContentError(g.fileName, [`slug ${g.slug} 중복`]);
    seen.add(g.slug);
  }
  return guides.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, "ko"));
}

export function diagramExists(fileName: string, root = contentRoot()): boolean {
  return fs.existsSync(path.join(root, "diagrams", path.basename(fileName)));
}

// ---- memoized accessors for server components (content is static per build / dev reload) ----
let lessonCache: { root: string; lessons: Lesson[] } | null = null;
let guideCache: { root: string; guides: Guide[] } | null = null;
const cacheEnabled = () => process.env.NODE_ENV === "production";

export function getLessons(): Lesson[] {
  const root = contentRoot();
  if (cacheEnabled() && lessonCache?.root === root) return lessonCache.lessons;
  const lessons = loadLessons(root);
  lessonCache = { root, lessons };
  return lessons;
}

export function getLesson(slug: string): { lesson: Lesson; prev: Lesson | null; next: Lesson | null; index: number } | null {
  const lessons = getLessons();
  const index = lessons.findIndex((l) => l.slug === slug);
  if (index < 0) return null;
  return { lesson: lessons[index]!, prev: lessons[index - 1] ?? null, next: lessons[index + 1] ?? null, index };
}

export function getGuides(): Guide[] {
  const root = contentRoot();
  if (cacheEnabled() && guideCache?.root === root) return guideCache.guides;
  const guides = loadGuides(root);
  guideCache = { root, guides };
  return guides;
}

export function getGuide(slug: string): Guide | null {
  return getGuides().find((g) => g.slug === slug) ?? null;
}
