import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { courseContentRoot } from "@/lib/content/loader";
import { checkContentContract } from "./contract";

/**
 * Contract check on the REAL NiFiStep content (NiFiStep/content/README.md).
 * Every problem is listed as "<file>: <problem>" so authors can fix them in one pass.
 */
const root = courseContentRoot("nifistep");

describe("NiFiStep content contract", () => {
  it("content folder exists", () => {
    expect(root && fs.existsSync(path.join(root, "lessons")), `lessons 폴더가 없습니다: ${root}`).toBeTruthy();
  });

  it.runIf(root)("satisfies the contract (13 lessons, 6 guides, labs, diagrams)", () => {
    const problems = checkContentContract(root!, {
      expectedSteps: 13,
      minQuiz: 5,
      expectedGuides: ["learning-roadmap", "glossary", "faq", "expression-language", "processor-cheatsheet", "operations-checklist"],
    });
    expect(problems, `콘텐츠 계약 위반 ${problems.length}건:\n${problems.join("\n")}`).toEqual([]);
  });
});
