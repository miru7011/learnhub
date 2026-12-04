import { describe, expect, it } from "vitest";
import { fromServerItems, mergeProgress, parseStoredProgress, progressStats, toSyncPayload } from "@/lib/progress";
import { gradeMessage, gradeQuiz } from "@/lib/quiz";
import { extractToc, plainHeadingText } from "@/lib/markdown/toc";
import { searchLessons } from "@/lib/search";

describe("progress", () => {
  it("parseStoredProgress tolerates null, garbage, wrong shapes and bad entries", () => {
    expect(parseStoredProgress(null)).toEqual({});
    expect(parseStoredProgress("")).toEqual({});
    expect(parseStoredProgress("{oops")).toEqual({});
    expect(parseStoredProgress("[1,2]")).toEqual({});
    expect(parseStoredProgress("null")).toEqual({});
    expect(
      parseStoredProgress(JSON.stringify({ pods: "2024-01-01T00:00:00Z", "Bad Slug": "2024-01-01", setup: "not-a-date", x: 5 })),
    ).toEqual({ pods: "2024-01-01T00:00:00.000Z" });
  });

  it("mergeProgress unions and keeps earliest timestamp", () => {
    const merged = mergeProgress(
      { a: "2024-01-02T00:00:00.000Z", b: "2024-01-01T00:00:00.000Z" },
      { a: "2024-01-01T00:00:00.000Z", c: "2024-03-01T00:00:00.000Z", b: "2024-05-01T00:00:00.000Z" },
    );
    expect(merged).toEqual({ a: "2024-01-01T00:00:00.000Z", b: "2024-01-01T00:00:00.000Z", c: "2024-03-01T00:00:00.000Z" });
    expect(mergeProgress({}, {})).toEqual({});
  });

  it("server items and sync payload round trip; payload capped at 200", () => {
    const map = fromServerItems([{ lessonSlug: "pods", completedAt: "2024-01-01T00:00:00Z" }, { lessonSlug: "x", completedAt: "bad" }]);
    expect(map).toEqual({ pods: "2024-01-01T00:00:00.000Z" });
    const big = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`s${i}`, "2024-01-01T00:00:00.000Z"]));
    expect(toSyncPayload(big).items).toHaveLength(200);
  });

  it("progressStats ignores unknown slugs and handles zero lessons", () => {
    expect(progressStats({ a: "x", zzz: "x" }, ["a", "b", "c", "d"])).toEqual({ total: 4, done: 1, percent: 25, nextSlug: "b" });
    expect(progressStats({}, [])).toEqual({ total: 0, done: 0, percent: 0, nextSlug: null });
    expect(progressStats({ a: "x" }, ["a"]).nextSlug).toBeNull();
  });
});

describe("quiz grading", () => {
  const quiz = [
    { answer: 0, options: ["a", "b", "c", "d"] },
    { answer: 3, options: ["a", "b", "c", "d"] },
    { answer: 1, options: ["a", "b", "c", "d"] },
  ];
  it("scores correct answers and tracks completeness", () => {
    const g = gradeQuiz(quiz, [0, 2, 1]);
    expect(g).toMatchObject({ score: 2, total: 3, answered: 3, complete: true });
    expect(g.results.map((r) => r.correct)).toEqual([true, false, true]);
  });
  it("treats missing, null, out-of-range and non-integer answers as unanswered", () => {
    const g = gradeQuiz(quiz, [null, 9, 1.5]);
    expect(g).toMatchObject({ score: 0, answered: 0, complete: false });
    expect(gradeQuiz(quiz, [])).toMatchObject({ score: 0, answered: 0 });
    expect(gradeQuiz([], [])).toMatchObject({ score: 0, total: 0, complete: true });
  });
  it("messages by ratio", () => {
    expect(gradeMessage(3, 3)).toMatch(/모두/);
    expect(gradeMessage(2, 3)).toMatch(/대부분/);
    expect(gradeMessage(0, 3)).toMatch(/다시/);
    expect(gradeMessage(0, 0)).toBe("");
  });
});

describe("toc", () => {
  it("extracts h2/h3 outside code fences with unique github-style ids", () => {
    const md = [
      "# 제목",
      "## 핵심 개념",
      "### 요청 흐름: `kubectl apply`부터",
      "```bash",
      "## not a heading",
      "```",
      "~~~",
      "### also not",
      "~~~",
      "## 핵심 개념",
      "#### 너무 깊음",
      "## **굵은** [링크](http://x) ##",
    ].join("\n");
    expect(extractToc(md)).toEqual([
      { depth: 2, text: "핵심 개념", id: "핵심-개념" },
      { depth: 3, text: "요청 흐름: kubectl apply부터", id: "요청-흐름-kubectl-apply부터" },
      { depth: 2, text: "핵심 개념", id: "핵심-개념-1" },
      { depth: 2, text: "굵은 링크", id: "굵은-링크" },
    ]);
    expect(extractToc("")).toEqual([]);
  });
  it("plainHeadingText strips inline markup", () => {
    expect(plainHeadingText("`a` **b** _c_ ~~d~~")).toBe("a b c d");
  });
});

describe("lesson search", () => {
  const lessons = [
    { step: 0, slug: "setup", title: "실습 환경 준비", subtitle: "kind 설치", level: "초급" as const, duration: "30분", tags: ["kind"] },
    { step: 4, slug: "core-objects", title: "핵심 오브젝트", subtitle: "Pod와 Deployment", level: "초급" as const, duration: "90분", tags: ["pod", "service"] },
  ];
  it("matches title, subtitle, tags and step number case-insensitively", () => {
    expect(searchLessons(lessons, "POD").map((l) => l.slug)).toEqual(["core-objects"]);
    expect(searchLessons(lessons, "환경").map((l) => l.slug)).toEqual(["setup"]);
    expect(searchLessons(lessons, "step 4").map((l) => l.slug)).toEqual(["core-objects"]);
    expect(searchLessons(lessons, "   ")).toEqual([]);
    expect(searchLessons(lessons, "없는말")).toEqual([]);
  });
});
