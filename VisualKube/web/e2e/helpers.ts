import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const RUN_ID = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Logs the page's browser context in via the dev-only endpoint. Email prefix e2e- is what teardown deletes. */
export async function devLogin(request: APIRequestContext, who: string) {
  const email = `e2e-${who}-${RUN_ID}@visualkube.test`;
  const res = await request.post("/api/auth/dev-login", { data: { email, name: `E2E ${who}` } });
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()).user as { id: number; email: string; name: string };
}

/** Href of the first lesson in the roadmap (content-driven, never hard-coded). */
export async function lessonSlugs(page: Page): Promise<string[]> {
  await page.goto("/learn");
  const hrefs = await page.locator(".station").evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""));
  return hrefs.map((h) => h.replace("/learn/", "")).filter(Boolean);
}

export async function expectNoHorizontalOverflow(page: Page, label: string) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(m.sw, `${label}: scrollWidth ${m.sw} > clientWidth ${m.cw}`).toBeLessThanOrEqual(m.cw);
}
