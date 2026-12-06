import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static guards against the 360px overflow regressions found in review:
 * - globals.css uses word-break: keep-all, so long Latin runs (e.g. "Settings·Scheduling·Properties·Relationships·Comments")
 *   must be allowed to wrap, otherwise they set the min-content width of headings/cards;
 * - grid containers on the NiFi pages must use minmax(0, …) tracks so min-content cannot widen the page;
 * - code and tables scroll inside their own box on every skin.
 * Real widths are checked in the browser (360/768/1280/1920); this test keeps the CSS rules from being dropped.
 */
const css = fs
  .readFileSync(path.resolve(__dirname, "../../src/app/vk-skin.css"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ");

/** Declarations of every rule whose selector list contains `html[data-skin="vk"] <sel>` as a whole selector. */
const declsFor = (sel: string) => {
  const target = `html[data-skin="vk"] ${sel}`;
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const selectors = m[1]!.split(",").map((s) => s.trim());
    if (selectors.includes(target)) out.push(m[2]!);
  }
  return out.join(";");
};

describe("vk-skin narrow-screen guards", () => {
  it("lets long words wrap", () => {
    expect(declsFor("body")).toContain("overflow-wrap: break-word");
    for (const sel of [".subtitle", ".station__sub", ".station__title", ".track__head p", ".md-content p"]) {
      expect(declsFor(sel), sel).toContain("overflow-wrap: anywhere");
    }
  });

  it("grid tracks use minmax(0, …) for roadmap, track, hero", () => {
    expect(css).toMatch(/html\[data-skin="vk"\] \.roadmap, html\[data-skin="vk"\] \.track, html\[data-skin="vk"\] \.hero \{ grid-template-columns: minmax\(0, 1fr\); \}/);
    expect(css).toMatch(/\.track \{ grid-template-columns: 220px minmax\(0, 1fr\); \}/);
  });

  it("code blocks and tables scroll inside their own box", () => {
    expect(css).toMatch(/\.table-scroll \{ overflow-x: auto;/);
    expect(css).toMatch(/\.code-block__body pre \{ overflow-x: auto; \}/);
    expect(css).toMatch(/\.code-block,? [^{]*\{ position: relative; \}/);
  });
});
