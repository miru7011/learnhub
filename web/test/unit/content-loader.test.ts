import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ContentError, diagramExists, loadGuides, loadLessons, loadLessonsSafe, parseLessonFile } from "@/lib/content/loader";
import { NIFI_TRACKS, groupByTrack } from "@/lib/content/tracks";
import { toSummary } from "@/lib/content/schema";

const FIXTURES = path.resolve(__dirname, "../fixtures");
const CONTENT = path.join(FIXTURES, "content");
const VALID = fs.readFileSync(path.join(CONTENT, "lessons/00-setup.md"), "utf8");

const tmpRoots: string[] = [];
function tmpContent(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "lh-content-"));
  tmpRoots.push(root);
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}
afterEach(() => {
  for (const r of tmpRoots.splice(0)) fs.rmSync(r, { recursive: true, force: true });
});

function expectContentError(fn: () => unknown, ...patterns: RegExp[]) {
  let caught: unknown;
  try {
    fn();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(ContentError);
  for (const p of patterns) expect((caught as Error).message).toMatch(p);
}

describe("lesson loader", () => {
  it("loads the valid fixture lessons sorted by step, with seeFirst and quiz", () => {
    const lessons = loadLessons(CONTENT);
    expect(lessons.map((l) => l.slug)).toEqual(["setup", "overview"]);
    const first = lessons[0]!;
    expect(first.step).toBe(0);
    expect(first.seeFirst).toHaveLength(3);
    expect(first.seeFirst[0]).toEqual({ label: "왼쪽 상자", text: "원본입니다." });
    expect(first.quiz).toHaveLength(5);
    expect(first.quiz[1]!.answer).toBe(1);
    expect(first.body).toContain("## 핵심 개념");
    expect(first.fileName).toBe("00-setup.md");
    expect(lessons[1]!.level).toBe("중급");
  });

  it("returns [] when the lessons dir is missing or has no markdown", () => {
    expect(loadLessons(tmpContent({}))).toEqual([]);
    expect(loadLessons(tmpContent({ "lessons/README.txt": "x" }))).toEqual([]);
  });

  it.each([
    ["bad-yaml", /YAML/],
    ["step-mismatch", /step\(3\).*파일 번호\(00\)/],
    ["quiz-answer", /quiz\.3\.answer/],
    ["no-seefirst", /seeFirst/],
    ["empty-body", /본문이 비어/],
  ])("broken fixture %s → ContentError naming the file and field", (name, pattern) => {
    const root = path.join(FIXTURES, "broken", name);
    expectContentError(() => loadLessons(root), pattern, /00-setup\.md/);
  });

  it.each([
    ["objectives not 3", VALID.replace('  - "셋째 목표"\n', ""), /objectives/],
    ["seeFirst too few", VALID.replace(/  - label: "오른쪽 상자"\n    text: "대상입니다."\n/, "").replace(/  - label: "가운데 선"\n    text: "큐입니다."\n/, ""), /seeFirst/],
    ["quiz fewer than 5", VALID.replace(/  - question: "Q5\?"[\s\S]*?explanation: "e5"\n/, ""), /quiz/],
    ["options not 4", VALID.replace('options: ["a", "b", "c", "d"]\n    answer: 0\n    explanation: "e1"', 'options: ["a", "b", "c"]\n    answer: 0\n    explanation: "e1"'), /options/],
    ["bad level", VALID.replace('level: "초급"', 'level: "입문"'), /level/],
    ["slug mismatch", VALID.replace("slug: setup", "slug: other"), /파일명 slug/],
    ["diagram path", VALID.replace('diagram: "step00-setup.svg"', 'diagram: "../x.svg"'), /diagram/],
  ])("rejects %s", (_name, text, pattern) => {
    const root = tmpContent({ "lessons/00-setup.md": text });
    expectContentError(() => loadLessons(root), pattern, /00-setup\.md/);
  });

  it("rejects bad file names and duplicate step/slug", () => {
    const bad = tmpContent({ "lessons/setup.md": VALID });
    expectContentError(() => parseLessonFile(path.join(bad, "lessons/setup.md")), /NN-slug/);
    const dupSlug = tmpContent({ "lessons/00-setup.md": VALID, "lessons/01-setup.md": VALID.replace("step: 0", "step: 1") });
    expectContentError(() => loadLessons(dupSlug), /slug setup 중복/);
  });

  it("normalizes CRLF line endings", () => {
    const root = tmpContent({ "lessons/00-setup.md": VALID.replace(/\n/g, "\r\n") });
    const [l] = loadLessons(root);
    expect(l!.body).not.toContain("\r");
  });

  it("safe loader keeps valid lessons and reports every broken file", () => {
    const root = tmpContent({
      "lessons/00-setup.md": VALID,
      "lessons/01-overview.md": VALID.replace("step: 0", "step: 1").replace("slug: setup", "slug: overview").replace("answer: 3", "answer: 9"),
      "lessons/02-dup.md": VALID.replace("step: 0", "step: 0").replace("slug: setup", "slug: dup"),
    });
    const { lessons, errors } = loadLessonsSafe(root);
    expect(lessons.map((l) => l.slug)).toEqual(["setup"]);
    expect(errors.map((e) => e.file).sort()).toEqual(["01-overview.md", "02-dup.md"]);
    expect(errors.find((e) => e.file === "02-dup.md")!.problems.join()).toMatch(/파일 번호|중복/);
  });

  it("reports diagram existence and blocks path traversal", () => {
    expect(diagramExists("step00-setup.svg", CONTENT)).toBe(true);
    expect(diagramExists("missing.svg", CONTENT)).toBe(false);
    expect(diagramExists("../lessons/00-setup.md", CONTENT)).toBe(false);
  });
});

describe("guide loader", () => {
  it("loads guides ordered by `order`", () => {
    expect(loadGuides(CONTENT).map((g) => g.slug)).toEqual(["learning-roadmap", "glossary"]);
  });
  it("rejects guides missing description or with an empty body", () => {
    expectContentError(() => loadGuides(tmpContent({ "guides/x.md": '---\nslug: x\ntitle: "X"\norder: 1\n---\nbody' })), /description/, /x\.md/);
    expectContentError(() => loadGuides(tmpContent({ "guides/x.md": '---\nslug: x\ntitle: "X"\ndescription: "d"\norder: 1\n---\n' })), /본문이 비어/);
  });
  it("rejects a guide whose slug differs from its file name", () => {
    const g = '---\nslug: other\ntitle: "X"\ndescription: "d"\norder: 1\n---\nbody';
    expectContentError(() => loadGuides(tmpContent({ "guides/x.md": g })), /파일명/);
  });
});

describe("tracks", () => {
  const summary = (step: number) => ({ step, slug: `s${step}`, title: `t${step}`, subtitle: "", level: "초급" as const, duration: "", tags: [] });

  it("groups 13 NiFi steps into 시작하기 / 화면과 데이터 / 실전 ETL / 운영", () => {
    const groups = groupByTrack(Array.from({ length: 13 }, (_, i) => summary(i)), NIFI_TRACKS);
    expect(groups.map((g) => [g.title, g.lessons.map((l) => l.step), g.range])).toEqual([
      ["시작하기", [0, 1, 2], "Step 0–2"],
      ["화면과 데이터", [3, 4, 5, 6], "Step 3–6"],
      ["실전 ETL", [7, 8, 9], "Step 7–9"],
      ["운영", [10, 11, 12], "Step 10–12"],
    ]);
  });

  it("drops empty tracks, narrows the range to present steps, and collects strays", () => {
    const groups = groupByTrack([summary(0), summary(1), summary(20)], NIFI_TRACKS);
    expect(groups.map((g) => g.id)).toEqual(["start", "more"]);
    expect(groups[0]!.range).toBe("Step 0–1");
    expect(groups[1]!.range).toBe("Step 20");
  });

  it("handles no lessons", () => {
    expect(groupByTrack([], NIFI_TRACKS)).toEqual([]);
  });

  it("toSummary strips body and quiz", () => {
    const s = toSummary(loadLessons(CONTENT)[0]!);
    expect(Object.keys(s).sort()).toEqual(["duration", "level", "slug", "step", "subtitle", "tags", "title"]);
  });
});
