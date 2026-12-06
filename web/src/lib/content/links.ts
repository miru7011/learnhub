/**
 * Content files link as if the course were mounted at "/": `/diagrams/x.svg`, `/learn/<slug>`, `/guides/<slug>`,
 * `labs/stepNN/file`. LearnHub serves several courses, so these are rewritten under the course.
 */

const LAB_PATH = /^labs\/(?:[\w.-]+\/)*[\w.-]+$/;

function safeLabPath(rel: string): string | null {
  const clean = rel.trim().replace(/^\.\//, "");
  if (!LAB_PATH.test(clean) || clean.split("/").some((seg) => seg === ".." || seg === ".")) return null;
  return clean;
}

/** `labs/step07/a.sql` → `/labs/<course>/step07/a.sql` (served from web/public/labs/<course>/). */
export function labUrl(course: string, rel: string): string {
  return `/labs/${course}/${rel.replace(/^\/?labs\//, "")}`;
}

export function rewriteHref(course: string, href: string): string;
export function rewriteHref(course: string, href: string | undefined): string | undefined;
export function rewriteHref(course: string, href: string | undefined): string | undefined {
  if (!href) return href;
  if (href.startsWith(`/diagrams/${course}/`) || href.startsWith(`/labs/${course}/`)) return href;
  if (href.startsWith("/diagrams/")) return `/diagrams/${course}/${href.slice("/diagrams/".length)}`;
  if (href.startsWith("/labs/")) return labUrl(course, href.slice(1));
  if (href.startsWith("labs/") && safeLabPath(href.split(/[?#]/)[0]!)) return labUrl(course, href);
  if (/^\/(learn|guides)(?=$|[/?#])/.test(href)) return `/${course}${href}`;
  return href;
}

/** First-line marker in a code block: `# 실습 파일: labs/...`, `-- 실습 파일: ...`, `// 실습 파일: ...`. */
const LAB_HEADER = /^\s*(?:#|--|\/\/)\s*실습\s*파일\s*:\s*(\S+)\s*$/;

/** Line before a code block (JSON has no comments): "실습 파일: `labs/...`". */
export const LAB_LEAD_IN = /^실습\s*파일\s*:\s*`?(labs\/[^`\s]+)`?\s*\.?$/;

/** Returns the lab path declared on the first line of a code block, or null. */
export function labFromCode(code: string): string | null {
  const first = code.split("\n", 1)[0] ?? "";
  const m = LAB_HEADER.exec(first);
  return m ? safeLabPath(m[1]!) : null;
}

export function labFromLeadIn(text: string): string | null {
  const m = LAB_LEAD_IN.exec(text.trim());
  return m ? safeLabPath(m[1]!) : null;
}
