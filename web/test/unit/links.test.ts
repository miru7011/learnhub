import { describe, expect, it } from "vitest";
import { labFromCode, labUrl, rewriteHref } from "@/lib/content/links";

describe("rewriteHref", () => {
  it.each([
    ["/diagrams/x.svg", "/diagrams/nifistep/x.svg"],
    ["/diagrams/nifistep/x.svg", "/diagrams/nifistep/x.svg"],
    ["/learn/database", "/nifistep/learn/database"],
    ["/learn/database#실습", "/nifistep/learn/database#실습"],
    ["/guides/glossary", "/nifistep/guides/glossary"],
    ["/guides", "/nifistep/guides"],
    ["/nifistep/learn/setup", "/nifistep/learn/setup"],
    ["labs/step07/incremental.sql", "/labs/nifistep/step07/incremental.sql"],
    ["/labs/step07/a.sql", "/labs/nifistep/step07/a.sql"],
    ["https://nifi.apache.org/docs", "https://nifi.apache.org/docs"],
    ["#section", "#section"],
    ["/learning", "/learning"],
    ["/qna", "/qna"],
    ["", ""],
  ])("%s → %s", (input, out) => {
    expect(rewriteHref("nifistep", input)).toBe(out);
  });

  it("passes undefined through", () => {
    expect(rewriteHref("nifistep", undefined)).toBeUndefined();
  });
});

describe("lab file header", () => {
  it.each([
    ["# 실습 파일: labs/step07/a.yml\nkey: v", "labs/step07/a.yml"],
    ["-- 실습 파일: labs/step07/incremental.sql\nSELECT 1;", "labs/step07/incremental.sql"],
    ["#  실습 파일 : labs/step00/docker-compose.yml  \nservices:", "labs/step00/docker-compose.yml"],
    ["// 실습 파일: labs/step09/x.json\n{}", "labs/step09/x.json"],
    ["echo hi\n# 실습 파일: labs/a.sh", null],
    ["# 실습 파일: ../etc/passwd", null],
    ["# 실습 파일: labs/../../secret", null],
    ["", null],
  ])("%j → %s", (code, expected) => {
    expect(labFromCode(code)).toBe(expected);
  });

  it("builds a public URL under /labs/<course>/", () => {
    expect(labUrl("nifistep", "labs/step07/a.sql")).toBe("/labs/nifistep/step07/a.sql");
  });
});
