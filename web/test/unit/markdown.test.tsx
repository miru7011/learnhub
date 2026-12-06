import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderLessonMarkdown } from "@/components/markdown/LessonMarkdown";
import { extractToc } from "@/lib/markdown/toc";

const render = async (md: string) => renderToStaticMarkup(await renderLessonMarkdown(md, "nifistep"));

describe("lesson markdown", () => {
  it("heading ids match the TOC; callouts; highlighted code with copy source", async () => {
    const md = "## 핵심 개념\n\n### 요청 흐름: `GenerateFlowFile`부터\n\n> [!WARNING]\n> 조심\n\n> [!NOTE]\n> 참고\n\n```yaml\nkind: Pod\n```";
    const html = await render(md);
    for (const t of extractToc(md, 3)) expect(html).toContain(`id="${t.id}"`);
    expect(html).toMatch(/class="callout callout-warning"/);
    expect(html).toMatch(/class="callout callout-note"/);
    expect(html).toContain("shiki");
    expect(html).toContain("data-copy-source");
    expect(html).toContain("코드 복사");
  });

  it("rewrites diagram, lesson, guide and lab links to the course", async () => {
    const md = "![구조](/diagrams/a.svg)\n*그림 1-1. 캡션*\n\n[다음](/learn/database) [용어](/guides/glossary) [파일](labs/step07/a.sql) [외부](https://nifi.apache.org)";
    const html = await render(md);
    expect(html).toContain('src="/diagrams/nifistep/a.svg"');
    expect(html).toContain('href="/nifistep/learn/database"');
    expect(html).toContain('href="/nifistep/guides/glossary"');
    expect(html).toContain('href="/labs/nifistep/step07/a.sql"');
    expect(html).toMatch(/href="https:\/\/nifi\.apache\.org"[^>]*target="_blank"/);
    expect(html).toMatch(/<figcaption>그림 1-1. 캡션<\/figcaption>/);
    expect(html).not.toMatch(/<p(?=[\s>])[^>]*>(?:(?!<\/p>)[\s\S])*<figure/);
  });

  it("wraps tables in a scroll region", async () => {
    const html = await render("| 속성 | 값 | 설명 |\n| --- | --- | --- |\n| A | B | C |");
    expect(html).toMatch(/class="table-scroll"[^>]*role="region"/);
    expect(html).toContain("<table");
  });

  it("shows the lab file path and download link in the code header (comment line and JSON lead-in)", async () => {
    const sql = await render("```sql\n-- 실습 파일: labs/step07/incremental.sql\nSELECT 1;\n```");
    expect(sql).toContain("labs/step07/incremental.sql");
    expect(sql).toMatch(/href="\/labs\/nifistep\/step07\/incremental\.sql"[^>]*download/);
    const json = await render("실습 파일: `labs/step09/api/products-page-1.json`\n\n```json\n{\"a\":1}\n```");
    expect(json).toMatch(/href="\/labs\/nifistep\/step09\/api\/products-page-1\.json"/);
    expect(json).not.toMatch(/<p>실습 파일:/);
    // regression: the lead-in belongs only to the very next block
    const two = await render("실습 파일: `labs/step11/p.json`\n\n```json\n{}\n```\n\n```bash\ncurl x\n```");
    expect(two.match(/download=""/g) ?? []).toHaveLength(1);
    expect(two.match(/labs\/step11\/p\.json<\/code>/g) ?? []).toHaveLength(1);
    const plain = await render("```bash\necho hi\n```");
    expect(plain).not.toContain("download");
  });

  it("renders empty input without crashing", async () => {
    expect(await render("")).toContain("md-content");
  });
});

describe("toc", () => {
  it("ignores headings inside code fences and strips inline markdown", () => {
    const md = "## 하나 `code`\n\n```bash\n## 주석\n```\n\n### 둘 [링크](/x)\n\n## 하나 `code`";
    expect(extractToc(md, 3)).toEqual([
      { depth: 2, text: "하나 code", id: "하나-code" },
      { depth: 3, text: "둘 링크", id: "둘-링크" },
      { depth: 2, text: "하나 code", id: "하나-code-1" },
    ]);
    expect(extractToc(md, 2).map((t) => t.depth)).toEqual([2, 2]);
  });
});
