import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { UserMarkdown } from "@/components/markdown/UserMarkdown";
import { extractToc } from "@/lib/markdown/toc";
import { renderLessonMarkdown } from "@/components/markdown/LessonMarkdown";

describe("user markdown (sanitized)", () => {
  it("strips scripts, event handlers and javascript: urls", () => {
    const html = renderToStaticMarkup(
      <UserMarkdown source={'<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n<img src=x onerror=alert(1)>\n\n**ok**'} />,
    );
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/javascript:/i);
    expect(html).not.toMatch(/onerror/i);
    expect(html).toContain("<strong>ok</strong>");
  });

  it("renders GFM tables, task lists and callouts", () => {
    const html = renderToStaticMarkup(<UserMarkdown source={"| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n\n> [!WARNING]\n> careful"} />);
    expect(html).toContain("<table");
    expect(html).toContain('type="checkbox"');
    expect(html).toMatch(/class="callout callout-warning"/);
    expect(html).toContain("주의");
  });

  it("renders empty input without crashing", () => {
    expect(renderToStaticMarkup(<UserMarkdown source="" />)).toContain("md-content");
  });
});

describe("lesson markdown", () => {
  it("adds heading ids that match the TOC, callouts, highlighted code, figure for images", async () => {
    const md =
      "## 핵심 개념\n\n![구조도](/diagrams/a.svg)\n\n### 요청 흐름: `kubectl apply`부터\n\n> [!TIP]\n> 팁\n\n```yaml\nkind: Pod\n```\n\n- [x] 체크";
    const html = renderToStaticMarkup(await renderLessonMarkdown(md));
    for (const t of extractToc(md)) expect(html).toContain(`id="${t.id}"`);
    expect(html).toMatch(/class="callout callout-tip"/);
    expect(html).toContain("shiki");
    expect(html).toContain("data-copy-source");
    expect(html).toContain("<figure");
    expect(html).not.toMatch(/<p[^>]*>\s*<figure/);
    expect(html).toContain("<figcaption");
    expect(html).toContain('type="checkbox"');
  });

  it("image + italic caption line becomes one figure with that caption, never <p><figure>", async () => {
    const md = ["![구조도](/diagrams/a.svg)", "*그림 3-1. 클러스터 구조*", "", "텍스트 ![인라인](/diagrams/b.svg) 뒤"].join("\n");
    const html = renderToStaticMarkup(await renderLessonMarkdown(md));
    expect(html).not.toMatch(/<p(?=[\s>])[^>]*>(?:(?!<\/p>)[\s\S])*<figure/);
    expect(html).toMatch(/<figcaption>그림 3-1. 클러스터 구조<\/figcaption>/);
    expect(html).not.toContain("<em>그림 3-1");
    expect(html).toContain("그림 확대: 인라인");
  });

  it("falls back to plain text for unsupported languages (promql) and wraps wide tables in a scroll region", async () => {
    const rows = Array.from({ length: 85 }, (_, i) => `| cmd${i} | ${"설명 ".repeat(20)} | x |`).join("\n");
    const md = ["```promql", "sum(rate(http_requests_total[5m])) by (pod)", "```", "", "| 명령 | 설명 | 비고 |", "| --- | --- | --- |", rows].join("\n");
    const html = renderToStaticMarkup(await renderLessonMarkdown(md));
    expect(html).toContain('data-lang="promql"');
    expect(html).toContain("sum(rate(http_requests_total[5m])) by (pod)");
    expect(html).toMatch(/class="table-scroll"[^>]*>\s*<table/);
    expect((html.match(/<tr>/g) ?? []).length).toBe(86);
  });
});
