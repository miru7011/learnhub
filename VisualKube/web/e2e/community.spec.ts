import { expect, test } from "@playwright/test";
import { devLogin, RUN_ID } from "./helpers";

test.describe("Q&A", () => {
  test("비로그인 시 질문 작성 화면은 로그인을 안내한다", async ({ page }) => {
    await page.goto("/qna/new");
    await expect(page.getByTestId("login-gate")).toBeVisible();
  });

  test("dev-login → 질문 작성 → 다른 사용자 답변 → 질문자 채택", async ({ browser }) => {
    const askerCtx = await browser.newContext({ baseURL: "http://localhost:8703" });
    const asker = await askerCtx.newPage();
    await devLogin(asker.request, "asker");

    const title = `E2E 질문 ${RUN_ID}`;
    await asker.goto("/qna/new");
    await asker.locator("#q-title").fill(title);
    await asker.locator("textarea[name=body]").fill("Pod가 `Pending` 상태입니다.\n\n```bash\nkubectl describe pod web\n```");
    await asker.getByTestId("submit-question").click();
    await expect(asker).toHaveURL(/\/qna\/\d+$/);
    await expect(asker.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(asker.locator(".code-block")).toBeVisible();
    const qUrl = asker.url();

    const answererCtx = await browser.newContext({ baseURL: "http://localhost:8703" });
    const answerer = await answererCtx.newPage();
    await devLogin(answerer.request, "answerer");
    await answerer.goto(qUrl);
    await answerer.locator("textarea[name=answer]").fill("노드 리소스가 부족한지 `kubectl describe node` 로 확인해 보세요.");
    await answerer.getByTestId("submit-answer").click();
    await expect(answerer.locator(".answer")).toHaveCount(1);
    // answerer is not the asker → cannot accept
    await expect(answerer.locator("[data-testid^=accept-]")).toHaveCount(0);

    await asker.reload();
    await asker.locator("[data-testid^=accept-]").first().click();
    await expect(asker.locator(".answer[data-accepted=true]")).toBeVisible();
    await expect(asker.getByText("채택된 답변")).toBeVisible();

    // search finds it
    await asker.goto(`/qna?q=${encodeURIComponent(RUN_ID)}`);
    await expect(asker.getByTestId("qna-list").getByText(title)).toBeVisible();

    await askerCtx.close();
    await answererCtx.close();
  });
});

test.describe("자료실", () => {
  test("문서 등록(파일 첨부) → 열람 → 다운로드", async ({ page }) => {
    await devLogin(page.request, "doc");
    const title = `E2E 문서 ${RUN_ID}`;
    const fileText = `# 노트 ${RUN_ID}\n내용`;
    await page.goto("/documents/new");
    await page.locator("#d-title").fill(title);
    await page.locator("#d-cat").selectOption("cheatsheet");
    await page.locator("#d-tags").fill(`e2e, ${RUN_ID}`);
    await page.locator("#d-summary").fill("E2E 테스트 요약");
    await page.locator("textarea[name=body]").fill("## 본문\n\n> [!TIP]\n> 콜아웃");
    await page.locator("#d-file").setInputFiles({ name: "e2e-노트.md", mimeType: "text/markdown", buffer: Buffer.from(fileText) });
    await page.getByTestId("submit-document").click();
    await expect(page).toHaveURL(/\/documents\/\d+$/);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.locator(".callout-tip")).toBeVisible();
    await expect(page.getByText("e2e-노트.md")).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("download-file").click()]);
    expect(download.suggestedFilename()).toBe("e2e-노트.md");
    const p = await download.path();
    const { readFileSync } = await import("node:fs");
    expect(readFileSync(p, "utf8")).toBe(fileText);
  });

  test("허용되지 않는 파일은 클라이언트에서 거부된다", async ({ page }) => {
    await devLogin(page.request, "doc2");
    await page.goto("/documents/new");
    await page.locator("#d-file").setInputFiles({ name: "evil.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") });
    await expect(page.locator(".alert-error")).toContainText("허용되지 않는 파일 형식");
  });
});
