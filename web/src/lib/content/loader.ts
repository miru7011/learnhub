import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { ZodError } from "zod";
import { loadCourses } from "../../../../server/src/courses";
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

export interface Loaded<T> {
  items: T[];
  errors: ContentError[];
}

/** Hub root (folder holding <Course>/course.json). Override with LEARNHUB_ROOT; default is the parent of web/. */
export function hubRoot(): string {
  const fromEnv = process.env.LEARNHUB_ROOT;
  // content is read at request time from the repo, not bundled: keep it out of output file tracing
  return fromEnv ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), fromEnv) : path.resolve(/*turbopackIgnore: true*/ process.cwd(), "..");
}

/**
 * Content folder of a native markdown course: <hub>/<folder>/content where <folder>/course.json has this slug
 * and kind "native", and content/lessons exists. Returns null otherwise (proxy courses, unknown slugs).
 */
export function courseContentRoot(course: string, root = hubRoot()): string | null {
  const manifest = loadCourses(root).find((c) => c.slug === course);
  if (!manifest || manifest.kind !== "native") return null;
  const dir = path.join(root, manifest.folder, "content");
  return fs.existsSync(path.join(dir, "lessons")) ? dir : null;
}

const zodProblems = (err: ZodError) => err.issues.map((i) => `${i.path.length ? i.path.join(".") : "(root)"}: ${i.message}`);

const LESSON_FILE = /^(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;

function listMarkdown(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md")
    .sort();
}

function parseFile(file: string) {
  // normalize Windows line endings so code blocks copy exactly what is shown
  const raw = fs.readFileSync(file, "utf8").replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  try {
    // fresh options object → gray-matter does not serve a cached parse of identical input
    return matter(raw, {});
  } catch (err) {
    throw new ContentError(path.basename(file), [`frontmatter YAML 파싱 실패: ${(err as Error).message.split("\n")[0]}`]);
  }
}

export function parseLessonFile(file: string): Lesson {
  const base = path.basename(file);
  const m = LESSON_FILE.exec(base);
  if (!m) throw new ContentError(base, ["파일명은 NN-slug.md 형식이어야 합니다"]);
  const { data, content } = parseFile(file);
  const parsed = lessonFrontmatterSchema.safeParse(data);
  if (!parsed.success) throw new ContentError(base, zodProblems(parsed.error));
  const fm = parsed.data;
  const problems: string[] = [];
  if (fm.step !== Number(m[1])) problems.push(`step(${fm.step})이 파일 번호(${m[1]})와 다릅니다`);
  if (fm.slug !== m[2]) problems.push(`slug(${fm.slug})가 파일명 slug(${m[2]})와 다릅니다`);
  if (!content.trim()) problems.push("본문이 비어 있습니다");
  if (problems.length) throw new ContentError(base, problems);
  return { ...fm, body: content, fileName: base };
}

export function parseGuideFile(file: string): Guide {
  const base = path.basename(file);
  const { data, content } = parseFile(file);
  const parsed = guideFrontmatterSchema.safeParse(data);
  if (!parsed.success) throw new ContentError(base, zodProblems(parsed.error));
  const problems: string[] = [];
  if (`${parsed.data.slug}.md` !== base) problems.push(`slug(${parsed.data.slug})가 파일명(${base})과 다릅니다`);
  if (!content.trim()) problems.push("본문이 비어 있습니다");
  if (problems.length) throw new ContentError(base, problems);
  return { ...parsed.data, body: content, fileName: base };
}

function collect<T>(files: string[], parse: (f: string) => T): Loaded<T> {
  const items: T[] = [];
  const errors: ContentError[] = [];
  for (const f of files) {
    try {
      items.push(parse(f));
    } catch (err) {
      if (err instanceof ContentError) errors.push(err);
      else errors.push(new ContentError(path.basename(f), [`읽기 실패: ${(err as Error).message}`]));
    }
  }
  return { items, errors };
}

/** Lenient: keeps every valid lesson, reports broken files and duplicates (later file loses). Sorted by step. */
export function loadLessonsSafe(root: string): { lessons: Lesson[]; errors: ContentError[] } {
  const dir = path.join(root, "lessons");
  const { items, errors } = collect(
    listMarkdown(dir).map((f) => path.join(dir, f)),
    parseLessonFile,
  );
  const seenStep = new Map<number, string>();
  const seenSlug = new Map<string, string>();
  const lessons: Lesson[] = [];
  for (const l of items) {
    const problems: string[] = [];
    if (seenStep.has(l.step)) problems.push(`step ${l.step} 중복 (${seenStep.get(l.step)})`);
    if (seenSlug.has(l.slug)) problems.push(`slug ${l.slug} 중복 (${seenSlug.get(l.slug)})`);
    if (problems.length) {
      errors.push(new ContentError(l.fileName, problems));
      continue;
    }
    seenStep.set(l.step, l.fileName);
    seenSlug.set(l.slug, l.fileName);
    lessons.push(l);
  }
  return { lessons: lessons.sort((a, b) => a.step - b.step), errors };
}

/** Strict: throws the first ContentError. */
export function loadLessons(root: string): Lesson[] {
  const { lessons, errors } = loadLessonsSafe(root);
  if (errors.length) throw errors[0];
  return lessons;
}

export function loadGuidesSafe(root: string): { guides: Guide[]; errors: ContentError[] } {
  const dir = path.join(root, "guides");
  const { items, errors } = collect(
    listMarkdown(dir).map((f) => path.join(dir, f)),
    parseGuideFile,
  );
  const seen = new Map<string, string>();
  const guides: Guide[] = [];
  for (const g of items) {
    if (seen.has(g.slug)) {
      errors.push(new ContentError(g.fileName, [`slug ${g.slug} 중복 (${seen.get(g.slug)})`]));
      continue;
    }
    seen.set(g.slug, g.fileName);
    guides.push(g);
  }
  return { guides: guides.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, "ko")), errors };
}

export function loadGuides(root: string): Guide[] {
  const { guides, errors } = loadGuidesSafe(root);
  if (errors.length) throw errors[0];
  return guides;
}

export function diagramExists(fileName: string, root: string): boolean {
  if (fileName !== path.basename(fileName)) return false;
  return fs.existsSync(path.join(root, "diagrams", fileName));
}
