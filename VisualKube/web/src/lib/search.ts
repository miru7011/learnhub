import type { LessonSummary } from "./content/schema";

/** Client-side lesson search over title, subtitle, tags and "step N". Every whitespace-separated term must match. */
export function searchLessons(lessons: LessonSummary[], query: string, limit = 8): LessonSummary[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const stepMatch = /^(?:step\s*)?(\d{1,2})$/.exec(q);
  return lessons
    .map((l) => {
      const hay = [l.title, l.subtitle, l.slug, ...l.tags, `step ${l.step}`, `step${l.step}`].join(" ").toLowerCase();
      if (stepMatch && Number(stepMatch[1]) === l.step) return { l, rank: 0 };
      const terms = q.split(/\s+/);
      if (!terms.every((t) => hay.includes(t))) return null;
      const rank = l.title.toLowerCase().includes(q) ? 1 : l.tags.some((t) => t.toLowerCase() === q) ? 2 : 3;
      return { l, rank };
    })
    .filter((x): x is { l: LessonSummary; rank: number } => x !== null)
    .sort((a, b) => a.rank - b.rank || a.l.step - b.l.step)
    .slice(0, limit)
    .map((x) => x.l);
}
