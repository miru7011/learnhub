import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ContentError, diagramExists, loadGuides, loadLessons, parseLessonFile } from "@/lib/content/loader";
import { groupByTrack } from "@/lib/content/tracks";
import { toSummary } from "@/lib/content/schema";

const FIXTURE = path.resolve(__dirname, "../fixtures/content");
const VALID = fs.readFileSync(path.join(FIXTURE, "lessons/00-intro.md"), "utf8");

const tmpRoots: string[] = [];
function tmpContent(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vk-content-"));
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

const expectContentError = (fn: () => unknown, pattern: RegExp) => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ContentError);
    expect((e as Error).message).toMatch(pattern);
    return;
  }
  throw new Error("expected ContentError");
};

describe("lesson loader", () => {
  it("loads fixture lessons sorted by step with parsed frontmatter", () => {
    const lessons = loadLessons(FIXTURE);
    expect(lessons.map((l) => l.slug)).toEqual(["intro", "pods"]);
    expect(lessons[0]!.objectives).toHaveLength(3);
    expect(lessons[0]!.quiz[1]!.answer).toBe(1);
    expect(lessons[0]!.body).toContain("## 핵심 개념");
    expect(lessons[1]!.level).toBe("중급");
  });

  it("returns [] when the lessons dir is missing or empty", () => {
    expect(loadLessons(tmpContent({}))).toEqual([]);
    expect(loadLessons(tmpContent({ "lessons/README.txt": "x" }))).toEqual([]);
  });

  it("step count is dynamic (17 lessons)", () => {
    const files: Record<string, string> = {};
    for (let i = 0; i <= 16; i++) {
      const nn = String(i).padStart(2, "0");
      files[`lessons/${nn}-s${i}.md`] = VALID.replace("step: 0", `step: ${i}`).replace("slug: intro", `slug: s${i}`);
    }
    const lessons = loadLessons(tmpContent(files));
    expect(lessons).toHaveLength(17);
    const groups = groupByTrack(lessons.map(toSummary));
    expect(groups.map((g) => [g.title, g.lessons.length])).toEqual([
      ["기초", 4],
      ["핵심", 3],
      ["심화", 5],
      ["실무 운영", 5],
    ]);
  });

  it("puts steps outside every track into an extra group", () => {
    const lessons = [0, 17].map((step) => ({ step, slug: `s${step}`, title: "", subtitle: "", level: "초급" as const, duration: "", tags: [] }));
    const groups = groupByTrack(lessons);
    expect(groups.map((g) => g.id)).toEqual(["basics", "more"]);
    expect(groups[0]!.range).toBe("Step 0");
  });

  it.each([
    ["objectives not 3", VALID.replace('  - "셋째 목표"\n', ""), /objectives/],
    ["bad level", VALID.replace('level: "초급"', 'level: "입문"'), /level/],
    ["answer out of range", VALID.replace("answer: 3", "answer: 4"), /answer/],
    ["options not 4", VALID.replace('options: ["a", "b", "c", "d"]\n    answer: 0', 'options: ["a", "b", "c"]\n    answer: 0'), /options/],
    ["missing title", VALID.replace('title: "픽스처 소개"\n', ""), /title/],
    ["step mismatch", VALID.replace("step: 0", "step: 5"), /파일 번호/],
    ["slug mismatch", VALID.replace("slug: intro", "slug: other"), /파일명 slug/],
    ["empty body", VALID.slice(0, VALID.indexOf("## 핵심 개념")), /본문이 비어/],
    ["broken yaml", VALID.replace("step: 0", "step: [0"), /YAML/],
  ])("rejects %s with a clear error naming the file", (_name, text, pattern) => {
    const root = tmpContent({ "lessons/00-intro.md": text });
    expectContentError(() => loadLessons(root), pattern);
    expectContentError(() => loadLessons(root), /00-intro\.md/);
  });

  it("rejects bad file names and duplicate slugs", () => {
    expectContentError(() => parseLessonFile(path.join(tmpContent({ "lessons/intro.md": VALID }), "lessons/intro.md")), /NN-slug/);
    const dup = tmpContent({
      "lessons/00-intro.md": VALID,
      "lessons/01-intro.md": VALID.replace("step: 0", "step: 1"),
    });
    expectContentError(() => loadLessons(dup), /slug/);
  });

  it("reports diagram existence", () => {
    expect(diagramExists("step00-intro.svg", FIXTURE)).toBe(true);
    expect(diagramExists("missing.svg", FIXTURE)).toBe(false);
    expect(diagramExists("../lessons/00-intro.md", FIXTURE)).toBe(false);
  });
});

describe("guide loader", () => {
  it("loads guides ordered by `order`", () => {
    expect(loadGuides(FIXTURE).map((g) => g.slug)).toEqual(["checklist", "cheatsheet"]);
  });
  it("rejects guides missing description", () => {
    const root = tmpContent({ "guides/x.md": '---\nslug: x\ntitle: "X"\norder: 1\n---\nbody' });
    expectContentError(() => loadGuides(root), /description/);
  });
});

describe("real content (if present)", () => {
  const real = path.resolve(__dirname, "../../../content");
  it.runIf(fs.existsSync(path.join(real, "lessons")))("passes the contract", () => {
    const lessons = loadLessons(real);
    expect(lessons.length).toBeGreaterThan(0);
    loadGuides(real);
  });
});
