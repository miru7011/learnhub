/** Pure progress helpers shared by the client store and tests. slug → ISO completion time. */
export type ProgressMap = Record<string, string>;

export const PROGRESS_STORAGE_KEY = "vk-progress-v1";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const validDate = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));

/** Parses localStorage content defensively: invalid JSON, wrong shapes and bad entries are dropped. */
export function parseStoredProgress(raw: string | null | undefined): ProgressMap {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  const out: ProgressMap = {};
  for (const [slug, at] of Object.entries(data as Record<string, unknown>)) {
    if (SLUG.test(slug) && slug.length <= 100 && validDate(at)) out[slug] = new Date(at).toISOString();
  }
  return out;
}

/** Union of both maps; when both have a slug the earliest completion wins (same rule as the server). */
export function mergeProgress(a: ProgressMap, b: ProgressMap): ProgressMap {
  const out: ProgressMap = { ...a };
  for (const [slug, at] of Object.entries(b)) {
    const cur = out[slug];
    if (!cur || Date.parse(at) < Date.parse(cur)) out[slug] = at;
  }
  return out;
}

export function fromServerItems(items: { lessonSlug: string; completedAt: string }[]): ProgressMap {
  const out: ProgressMap = {};
  for (const i of items) if (validDate(i.completedAt)) out[i.lessonSlug] = new Date(i.completedAt).toISOString();
  return out;
}

export function toSyncPayload(map: ProgressMap) {
  return { items: Object.entries(map).slice(0, 200).map(([slug, completedAt]) => ({ slug, completedAt })) };
}

/** Completion stats counted only over lessons that actually exist (stale slugs are ignored). */
export function progressStats(map: ProgressMap, lessonSlugs: string[]) {
  const total = lessonSlugs.length;
  const done = lessonSlugs.filter((s) => s in map).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const nextSlug = lessonSlugs.find((s) => !(s in map)) ?? null;
  return { total, done, percent, nextSlug };
}
