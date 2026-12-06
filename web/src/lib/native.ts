import { ContentError, courseContentRoot, loadGuidesSafe, loadLessonsSafe } from "./content/loader";
import { toGuideSummary, toSummary, type Guide, type GuideSummary, type Lesson, type LessonSummary } from "./content/schema";
import { groupByTrack, tracksFor, type TrackGroup } from "./content/tracks";

export type { Guide, GuideSummary, Lesson, LessonSummary, QuizItem, SeeFirstItem } from "./content/schema";
export type { TrackGroup } from "./content/tracks";

/** Everything a native (markdown) course renders, read from <Course>/content on the server. */
export interface NativeCourse {
  course: string;
  root: string;
  lessons: Lesson[];
  guides: Guide[];
  tracks: TrackGroup[];
  /** Broken content files: shown on the page instead of failing the whole build/request. */
  errors: { file: string; problems: string[] }[];
}

const cache = new Map<string, NativeCourse>();
// content is static in production builds; re-read on every request in dev so edits show immediately
const cacheEnabled = () => process.env.NODE_ENV === "production";

export function nativeCourse(course: string): NativeCourse | null {
  if (cacheEnabled() && cache.has(course)) return cache.get(course)!;
  const root = courseContentRoot(course);
  if (!root) return null;
  const l = loadLessonsSafe(root);
  const g = loadGuidesSafe(root);
  const errors = [...l.errors, ...g.errors.map((e) => new ContentError(`guides/${e.file}`, e.problems))].map((e) => ({ file: e.file, problems: e.problems }));
  for (const e of errors) console.error(JSON.stringify({ level: "error", event: "content.invalid", course, file: e.file, problems: e.problems }));
  const result: NativeCourse = {
    course,
    root,
    lessons: l.lessons,
    guides: g.guides,
    tracks: groupByTrack(l.lessons.map(toSummary), tracksFor(course)),
    errors,
  };
  cache.set(course, result);
  return result;
}

export function lessonsFor(course: string): Lesson[] | null {
  return nativeCourse(course)?.lessons ?? null;
}

export function findLesson(course: string, slug: string) {
  const data = nativeCourse(course);
  if (!data) return null;
  const index = data.lessons.findIndex((l) => l.slug === slug);
  if (index < 0) return null;
  return { data, lesson: data.lessons[index]!, prev: data.lessons[index - 1] ?? null, next: data.lessons[index + 1] ?? null };
}

export function findGuide(course: string, slug: string) {
  const data = nativeCourse(course);
  const guide = data?.guides.find((g) => g.slug === slug);
  return data && guide ? { data, guide } : null;
}

export const summaries = (lessons: Lesson[]): LessonSummary[] => lessons.map(toSummary);
export const guideSummaries = (guides: Guide[]): GuideSummary[] => guides.map(toGuideSummary);
