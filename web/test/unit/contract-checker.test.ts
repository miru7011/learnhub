import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkContentContract, labRefsToCheck, splitFences } from "../contract";

const CONTENT = path.resolve(__dirname, "../fixtures/content");

describe("content contract checker (on fixtures)", () => {
  const problems = checkContentContract(CONTENT, { expectedSteps: 2, minGuides: 0 });
  const text = problems.join("\n");

  it("accepts the complete fixture lesson", () => {
    expect(problems.filter((p) => p.startsWith("00-setup.md"))).toEqual([]);
  });
  it("flags missing required sections on the incomplete lesson", () => {
    expect(text).toMatch(/01-overview\.md: 필수 섹션 누락: ## 비유로 이해하기/);
  });
  it("flags dangling lesson links", () => {
    // 00-setup links /learn/overview which exists, /guides/glossary which exists
    expect(text).not.toMatch(/00-setup\.md: .*링크/);
  });
});

describe("splitFences lead-in", () => {
  it("gives a lead-in sentence only to the fence right after it, not to later fences", () => {
    const md = [
      "실습 파일: `labs/step11/parameter-context-common.json`",
      "",
      "```json",
      "{}",
      "```",
      "",
      "```bash",
      "curl -k https://localhost:8443",
      "```",
    ].join("\n");
    const { fences } = splitFences(md);
    expect(fences.map((f) => f.lead)).toEqual(["실습 파일: `labs/step11/parameter-context-common.json`", ""]);
  });

  it("a prose line between two fences is the lead of the second", () => {
    const { fences } = splitFences("```sh\na\n```\n\n다음 명령:\n\n```sh\nb\n```");
    expect(fences[1]!.lead).toBe("다음 명령:");
  });
});

describe("labRefsToCheck", () => {
  it("checks paths with a file extension and marker paths; skips run-time paths without extension", () => {
    const md = [
      "토큰은 labs/step12/nifi-token 에 저장되고, 백업은 labs/step12/backup/nifi-…, 인증서는 labs/step12/certs 에 생깁니다.",
      "실패 파일은 labs/step08/archive/dead-letter/db-to-db 로 옮겨집니다. 폴더 labs/step08/inbox 를 보세요.",
      "스크립트 labs/step12/backup.sh 와 labs/step07/check-source.sql 을 실행합니다. labs/stepNN/x.sql 형식입니다.",
      "드라이버 labs/drivers/postgresql-42.7.4.jar",
      "",
      "```bash",
      "# 실습 파일: labs/step12/rotate",
      "echo",
      "```",
      "",
      "실습 파일: `labs/step11/parameter-context-common.json`",
      "",
      "```json",
      "{}",
      "```",
    ].join("\n");
    expect(labRefsToCheck(md).sort()).toEqual(
      ["labs/step07/check-source.sql", "labs/step11/parameter-context-common.json", "labs/step12/backup.sh", "labs/step12/rotate"].sort(),
    );
  });

  it("still reports '..' paths", () => {
    expect(labRefsToCheck("labs/../secret")).toEqual(["labs/../secret"]);
  });
});
