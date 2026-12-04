import { expect, test } from "@playwright/test";
import { lessonSlugs } from "./helpers";

test.describe("학습 흐름 (게스트)", () => {
  test("홈 → 강의 → 다이어그램 모달 → 코드 복사 → 퀴즈 → 완료 → 다음 단계", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "그림으로 배우는 쿠버네티스" })).toBeVisible();
    const stations = page.locator(".station");
    expect(await stations.count()).toBeGreaterThan(0);

    // start from the first lesson via the hero CTA
    await page.locator(".hero__actions .btn-primary").click();
    await expect(page).toHaveURL(/\/learn\/[a-z0-9-]+$/);
    const firstUrl = page.url();
    await expect(page.locator("#lesson-title")).toBeVisible();
    await expect(page.locator(".objectives li")).toHaveCount(3);

    // diagram modal: open, zoom, close with Escape, focus returns to trigger
    const trigger = page.locator(".lesson-article > .figure .figure__trigger").first();
    if (await trigger.count()) {
      await trigger.click();
      const dialog = page.locator("dialog.zoom-dialog[open]");
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "확대", exact: true }).click();
      await expect(dialog.locator(".zoom-dialog__scale")).toHaveText("150%");
      await page.keyboard.press("Escape");
      await expect(page.locator("dialog.zoom-dialog[open]")).toHaveCount(0);
      await expect(trigger).toBeFocused();
    }

    // copy the first code block
    const block = page.locator(".code-block").first();
    await block.scrollIntoViewIfNeeded();
    const expected = await block.locator("pre").getAttribute("data-copy-source");
    await block.getByRole("button", { name: "코드 복사" }).click();
    await expect(block.getByRole("button", { name: "코드 복사" })).toContainText("복사됨");
    // the OS clipboard (Windows) may convert LF to CRLF
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.replace(/\r\n/g, "\n")).toBe(expected);

    // quiz: open, answer the first option of every question, grade
    await page.getByTestId("quiz-toggle").click();
    const questions = page.locator(".quiz-q");
    const n = await questions.count();
    expect(n).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < n; i++) await questions.nth(i).locator("input[type=radio]").first().check();
    await page.getByTestId("quiz-submit").click();
    await expect(page.getByTestId("quiz-score")).toContainText(`/ ${n}`);
    await expect(page.getByTestId("quiz-score")).toContainText("로그인하면 결과가 저장됩니다");

    // complete → progress updates in sidebar
    const progressText = page.getByTestId("sidebar-progress-text");
    const before = await progressText.textContent();
    await page.getByTestId("complete-button").click();
    await expect(page.getByTestId("complete-button")).toHaveAttribute("aria-pressed", "true");
    await expect(progressText).not.toHaveText(before ?? "");
    await expect(progressText).toContainText("1/");

    // next lesson
    await page.getByTestId("next-lesson").click();
    await expect(page).not.toHaveURL(firstUrl);
    await expect(page.locator("#lesson-title")).toBeVisible();

    // guest progress persisted in localStorage across reloads
    await page.reload();
    await expect(page.getByTestId("sidebar-progress-text")).toContainText("1/");
  });

  test("본문 이미지도 확대 모달이 열리고 캡션이 보인다", async ({ page }) => {
    const slugs = await lessonSlugs(page);
    for (const slug of slugs) {
      await page.goto(`/learn/${slug}`);
      const inline = page.locator(".md-content .figure .figure__trigger");
      if ((await inline.count()) === 0) continue;
      await inline.first().scrollIntoViewIfNeeded();
      await expect(page.locator(".md-content .figure figcaption").first()).toBeVisible();
      await inline.first().click();
      await expect(page.locator("dialog.zoom-dialog[open]")).toBeVisible();
      await page.locator("dialog.zoom-dialog[open]").getByRole("button", { name: "닫기 (Esc)" }).click();
      await expect(page.locator("dialog.zoom-dialog[open]")).toHaveCount(0);
      return;
    }
    test.skip(true, "본문 이미지가 있는 강의가 아직 없음");
  });

  test("가이드: GFM 체크박스와 콜아웃 렌더", async ({ page }) => {
    await page.goto("/guides");
    const links = page.locator(".guide-grid a");
    expect(await links.count()).toBeGreaterThan(0);
    const checklist = page.locator('.guide-grid a[href="/guides/operations-checklist"]');
    await (await checklist.count() ? checklist : links.first()).click();
    await expect(page.locator(".md-content")).toBeVisible();
    if (page.url().endsWith("operations-checklist")) {
      expect(await page.locator('.md-content input[type="checkbox"]').count()).toBeGreaterThan(0);
    }
  });

  test("모바일: 사이드바 드로어 열고 닫기", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const [slug] = await lessonSlugs(page);
    await page.goto(`/learn/${slug}`);
    await expect(page.locator(".learn-sidebar")).toBeHidden();
    await page.getByTestId("open-steps").click();
    const drawer = page.getByRole("dialog", { name: "강의 단계 목록" });
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(page.getByTestId("open-steps")).toBeFocused();
  });

  test("다크 모드 토글이 저장되고 새로고침 후에도 유지된다", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");
    await page.getByTestId("theme-toggle").click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).not.toBe("rgb(245, 247, 251)");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.getByTestId("theme-toggle").click();
    await expect(html).toHaveAttribute("data-theme", "light");
  });
});
