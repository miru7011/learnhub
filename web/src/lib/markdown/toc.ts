import GithubSlugger from "github-slugger";

export interface TocItem {
  depth: 2 | 3;
  text: string;
  id: string;
}

/** Strips inline markdown so the text matches what the heading renders as. */
export function plainHeadingText(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/\s+#+\s*$/, "")
    .trim();
}

/**
 * Extracts H2/H3 headings (ATX style) outside fenced code blocks.
 * IDs come from the same github-slugger sequence that rehypeHeadingIds uses, so anchors match.
 */
export function extractToc(markdown: string, maxDepth: 2 | 3 = 3): TocItem[] {
  const slugger = new GithubSlugger();
  const items: TocItem[] = [];
  let fence: string | null = null;
  for (const line of markdown.split(/\r?\n/)) {
    const f = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (f) {
      const marker = f[1]!;
      if (fence === null) fence = marker[0]!.repeat(marker.length);
      else if (marker.startsWith(fence)) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const h = /^\s{0,3}(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!h) continue;
    const text = plainHeadingText(h[2]!);
    if (!text) continue;
    const depth = h[1]!.length as 2 | 3;
    const id = slugger.slug(text);
    if (depth <= maxDepth) items.push({ depth, text, id });
  }
  return items;
}
