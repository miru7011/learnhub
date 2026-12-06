import fs from "node:fs";
import path from "node:path";
import { XMLValidator } from "fast-xml-parser";
import { loadGuidesSafe, loadLessonsSafe } from "@/lib/content/loader";
import { labFromCode, labFromLeadIn } from "@/lib/content/links";

/** Lesson body sections that must appear, in this order, as `## ` headings. */
export const REQUIRED_SECTIONS = ["핵심 개념", "비유로 이해하기", "실습", "자주 하는 실수", "정리"] as const;

export interface ContractOptions {
  /** Steps must be exactly 0..expectedSteps-1. */
  expectedSteps: number;
  minQuiz?: number;
  minGuides?: number;
  expectedGuides?: string[];
}

interface Fence {
  lang: string;
  code: string;
  /** Last non-empty line before the fence (for the JSON "실습 파일: `labs/...`" lead-in). */
  lead: string;
}

/** Fenced code blocks (``` or ~~~), outside of which headings/links are scanned. */
export function splitFences(body: string): { fences: Fence[]; prose: string } {
  const fences: Fence[] = [];
  const prose: string[] = [];
  const lines = body.split("\n");
  let open: { marker: string; lang: string; start: number; lead: string } | null = null;
  let buf: string[] = [];
  let lastText = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const m = /^\s{0,3}(`{3,}|~{3,})\s*([\w+-]*)/.exec(line);
    if (!open && m) {
      open = { marker: m[1]!, lang: m[2] ?? "", start: i, lead: lastText };
      buf = [];
      continue;
    }
    if (open) {
      if (/^\s{0,3}(`{3,}|~{3,})\s*$/.test(line) && line.trim().startsWith(open.marker[0]!.repeat(open.marker.length))) {
        fences.push({ lang: open.lang, code: buf.join("\n"), lead: open.lead });
        open = null;
        // a lead-in sentence belongs only to the fence right after it (blank lines allowed), never to a later one
        lastText = "";
      } else buf.push(line);
      continue;
    }
    prose.push(line);
    if (line.trim()) lastText = line.trim();
  }
  return { fences, prose: prose.join("\n") };
}

/**
 * Lab paths in a body that must exist on disk:
 * - every path declared by a "실습 파일:" marker (first-line comment or JSON lead-in), and
 * - any other `labs/...` mention whose last segment has a file extension (.sql, .sh, .json, .csv, .yml, ...).
 * Extension-less mentions (directories, files created at run time such as `labs/step12/nifi-token`) are not checked.
 * Skipped: "labs/stepNN" placeholders and downloaded driver jars.
 */
export function labRefsToCheck(body: string): string[] {
  const out = new Set<string>();
  for (const f of splitFences(body).fences) {
    const marked = labFromCode(f.code) ?? labFromLeadIn(f.lead);
    if (marked) out.add(marked);
  }
  for (const m of body.matchAll(/(?<![\w./-])labs\/[\w./-]*[\w-]/g)) {
    const rel = m[0];
    if (/NN/.test(rel)) continue; // "labs/stepNN" placeholder in prose
    if (/^labs\/drivers\/.+\.jar$/.test(rel)) continue; // drivers are downloaded, not committed
    const last = rel.split("/").pop() ?? "";
    if (rel.includes("..") || /\.[A-Za-z0-9]+$/.test(last)) out.add(rel);
  }
  return [...out];
}

const norm = (s: string) => s.replace(/\r\n?/g, "\n").replace(/\s+$/g, "").replace(/^﻿/, "");

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** Returns human-readable problems ("<file>: <problem>"). Empty array = contract satisfied. */
export function checkContentContract(root: string, opts: ContractOptions): string[] {
  const problems: string[] = [];
  const minQuiz = opts.minQuiz ?? 5;
  const { lessons, errors } = loadLessonsSafe(root);
  for (const e of errors) for (const p of e.problems) problems.push(`${e.file}: ${p}`);
  const guidesResult = loadGuidesSafe(root);
  for (const e of guidesResult.errors) for (const p of e.problems) problems.push(`guides/${e.file}: ${p}`);
  const guides = guidesResult.guides;

  const lessonSlugs = new Set(lessons.map((l) => l.slug));
  const guideSlugs = new Set(guides.map((g) => g.slug));
  const diagramsDir = path.join(root, "diagrams");

  // steps 0..N-1, no gaps
  const steps = lessons.map((l) => l.step);
  for (let s = 0; s < opts.expectedSteps; s++) if (!steps.includes(s)) problems.push(`lessons/: step ${s} 강의 파일이 없습니다 (${String(s).padStart(2, "0")}-*.md)`);
  for (const s of steps) if (s >= opts.expectedSteps) problems.push(`lessons/: step ${s}는 범위(0..${opts.expectedSteps - 1}) 밖입니다`);

  const checkLinks = (file: string, prose: string) => {
    for (const m of prose.matchAll(/\]\((\/(learn|guides)\/([^)\s#?]+))[^)]*\)/g)) {
      const [, href, kind, slug] = m;
      const ok = kind === "learn" ? lessonSlugs.has(slug!) : guideSlugs.has(slug!);
      if (!ok) problems.push(`${file}: 없는 ${kind === "learn" ? "강의" : "가이드"} 링크 ${href}`);
    }
    for (const m of prose.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
      const src = m[1]!;
      if (/^https?:/.test(src)) continue;
      const dm = /^\/diagrams\/([^/]+)$/.exec(src);
      if (!dm) problems.push(`${file}: 이미지 경로는 /diagrams/파일명 형식이어야 합니다 (${src})`);
      else if (!fs.existsSync(path.join(diagramsDir, dm[1]!))) problems.push(`${file}: 본문 그림 파일이 없습니다 diagrams/${dm[1]}`);
    }
  };

  const checkLabRefs = (file: string, body: string) => {
    for (const rel of labRefsToCheck(body)) {
      if (rel.includes("..")) problems.push(`${file}: 실습 경로에 '..'를 쓸 수 없습니다 (${rel})`);
      else if (!fs.existsSync(path.join(root, rel))) problems.push(`${file}: 참조한 실습 파일이 없습니다 ${rel}`);
    }
  };

  const checkLabBlocks = (file: string, fences: Fence[]) => {
    for (const f of fences) {
      const fromLead = labFromLeadIn(f.lead);
      const rel = labFromCode(f.code) ?? fromLead;
      if (!rel) continue;
      const abs = path.join(root, rel);
      if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) continue; // reported by checkLabRefs
      const disk = norm(fs.readFileSync(abs, "utf8"));
      const block = norm(f.code);
      const blockNoHeader = norm(f.code.split("\n").slice(1).join("\n"));
      const diskNoShebang = norm(disk.split("\n").filter((l, i) => !(i === 0 && l.startsWith("#!"))).join("\n"));
      if (![block, blockNoHeader].some((b) => b === disk || b === diskNoShebang)) {
        problems.push(`${file}: 코드 블록 내용이 ${rel} 파일과 다릅니다`);
      }
    }
  };

  for (const l of lessons) {
    const file = l.fileName;
    if (l.quiz.length < minQuiz) problems.push(`${file}: quiz가 ${l.quiz.length}개입니다 (최소 ${minQuiz})`);
    if (!fs.existsSync(path.join(diagramsDir, l.diagram))) problems.push(`${file}: frontmatter diagram 파일이 없습니다 diagrams/${l.diagram}`);
    const { fences, prose } = splitFences(l.body);
    const h2 = [...prose.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1]!.trim());
    let cursor = -1;
    for (const sec of REQUIRED_SECTIONS) {
      const at = h2.indexOf(sec);
      if (at < 0) problems.push(`${file}: 필수 섹션 누락: ## ${sec}`);
      else if (at < cursor) problems.push(`${file}: 섹션 순서가 틀렸습니다: ## ${sec}`);
      else cursor = at;
    }
    checkLinks(file, prose);
    checkLabRefs(file, l.body);
    checkLabBlocks(file, fences);
  }

  for (const g of guides) {
    const { fences, prose } = splitFences(g.body);
    checkLinks(`guides/${g.fileName}`, prose);
    checkLabRefs(`guides/${g.fileName}`, g.body);
    checkLabBlocks(`guides/${g.fileName}`, fences);
  }
  if (opts.minGuides !== undefined && guides.length < opts.minGuides) problems.push(`guides/: 가이드가 ${guides.length}개입니다 (최소 ${opts.minGuides})`);
  for (const slug of opts.expectedGuides ?? []) if (!guideSlugs.has(slug)) problems.push(`guides/: ${slug}.md 가이드가 없습니다`);

  for (const svg of walk(diagramsDir).filter((f) => f.endsWith(".svg"))) {
    const res = XMLValidator.validate(fs.readFileSync(svg, "utf8"));
    if (res !== true) problems.push(`diagrams/${path.basename(svg)}: XML 파싱 실패 (줄 ${res.err.line}: ${res.err.msg})`);
  }
  return problems;
}
