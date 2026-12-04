const BASE = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

/** Prefix diagram URLs when VisualKube is mounted under LearnHub (/visualkube). */
export function diagramSrc(src: string): string {
  if (!src.startsWith("/diagrams/")) return src;
  if (BASE && (src === BASE || src.startsWith(`${BASE}/`))) return src;
  return `${BASE}${src}`;
}
