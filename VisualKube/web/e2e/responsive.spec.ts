import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { devLogin, expectNoHorizontalOverflow, lessonSlugs } from "./helpers";

const VIEWPORTS = [
  { w: 375, h: 812 },
  { w: 768, h: 1024 },
  { w: 1280, h: 800 },
  { w: 1920, h: 1080 },
];
const SCREEN_DIR = path.resolve(__dirname, "..", "test-results", "screens");

test.describe("반응형: 가로 오버플로 없음 + 스크린샷", () => {
  test.beforeAll(() => fs.mkdirSync(SCREEN_DIR, { recursive: true }));

  for (const vp of VIEWPORTS) {
    test(`${vp.w}x${vp.h}`, async ({ page }) => {
      test.setTimeout(180_000);
      const pageErrors: string[] = [];
      page.on("pageerror", (e) => pageErrors.push(`${page.url()}: ${e.message}`));
      await devLogin(page.request, `resp${vp.w}`);
      const slugs = await lessonSlugs(page);
      // pick a heavy lesson (code + tables) when present
      const lesson = slugs.find((s) => s === "cluster-architecture") ?? slugs[0]!;
      const pages = [
        { name: "home", url: "/" },
        { name: "lesson", url: `/learn/${lesson}` },
        { name: "lesson-last", url: `/learn/${slugs[slugs.length - 1]}` },
        { name: "guides", url: "/guides" },
        { name: "qna", url: "/qna" },
        { name: "qna-new", url: "/qna/new" },
        { name: "documents", url: "/documents" },
        { name: "me", url: "/me" },
      ];
      // big-table guide (ops command reference) when present
      await page.goto("/guides");
      const guideHrefs = await page.locator(".guide-grid a").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
      const tableGuide = guideHrefs.find((h) => h.endsWith("/ops-command-reference")) ?? guideHrefs[0];
      if (tableGuide) pages.push({ name: "guide-table", url: tableGuide });
      await page.setViewportSize({ width: vp.w, height: vp.h });
      for (const p of pages) {
        await page.goto(p.url);
        await page.waitForLoadState("networkidle");
        await expectNoHorizontalOverflow(page, `${p.name}@${vp.w}`);
        // wide tables / code must scroll inside their own region, never push the page
        const regions = await page.locator(".table-scroll, .code-block__body pre").evaluateAll((els) =>
          els.map((e) => ({ right: e.getBoundingClientRect().right, overflowX: getComputedStyle(e).overflowX })),
        );
        for (const r of regions) {
          expect(r.right).toBeLessThanOrEqual(vp.w + 1);
          expect(["auto", "scroll"]).toContain(r.overflowX);
        }
        await page.screenshot({ path: path.join(SCREEN_DIR, `${vp.w}x${vp.h}-${p.name}.png`), fullPage: p.name !== "lesson" && p.name !== "lesson-last" });
      }
      // dark mode snapshot of the lesson page
      await page.goto(`/learn/${lesson}`);
      await page.evaluate(() => {
        localStorage.setItem("vk-theme", "dark");
      });
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expectNoHorizontalOverflow(page, `lesson-dark@${vp.w}`);
      await page.screenshot({ path: path.join(SCREEN_DIR, `${vp.w}x${vp.h}-lesson-dark.png`) });
      // hydration mismatches surface as uncaught page errors (React #418 etc.)
      expect(pageErrors).toEqual([]);
      // touch target sanity on mobile: primary header controls ≥ 44px
      if (vp.w < 768) {
        const sizes = await page.locator(".site-header .icon-btn:visible").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
        for (const s of sizes) expect(s).toBeGreaterThanOrEqual(44);
      }
    });
  }
});
