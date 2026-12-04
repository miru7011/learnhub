// SVG → PNG 변환기. web/ 에 설치된 Playwright Chromium 으로 SVG 를 그대로 렌더링해 스크린샷을 찍는다.
// 사용: node scripts/docs/render_svgs.mjs <outDir> <svg...>
// 이미 최신 PNG 가 있으면 건너뛴다(입력 SVG 수정 시각 기준).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..", "..");
const require = createRequire(path.join(repo, "web", "package.json"));
const { chromium } = require("playwright");

const [outDir, ...inputs] = process.argv.slice(2);
if (!outDir || inputs.length === 0) {
  console.error("usage: render_svgs.mjs <outDir> <svg...>");
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

function svgSize(text) {
  const vb = text.match(/viewBox\s*=\s*"([\d.\s-]+)"/);
  if (vb) {
    const [, , w, h] = vb[1].trim().split(/\s+/).map(Number);
    if (w > 0 && h > 0) return { w, h };
  }
  const w = Number(text.match(/\bwidth="(\d+(?:\.\d+)?)"/)?.[1] ?? 1280);
  const h = Number(text.match(/\bheight="(\d+(?:\.\d+)?)"/)?.[1] ?? 720);
  return { w, h };
}

const todo = inputs.filter((src) => {
  const dst = path.join(outDir, path.basename(src).replace(/\.svg$/i, ".png"));
  return !fs.existsSync(dst) || fs.statSync(dst).mtimeMs < fs.statSync(src).mtimeMs;
});
if (todo.length === 0) {
  console.log(JSON.stringify({ event: "render_svgs", rendered: 0, skipped: inputs.length }));
  process.exit(0);
}

const browser = await chromium.launch();
let rendered = 0;
const failed = [];
try {
  const page = await browser.newPage({ deviceScaleFactor: 1.6 });
  for (const src of todo) {
    const dst = path.join(outDir, path.basename(src).replace(/\.svg$/i, ".png"));
    try {
      const text = fs.readFileSync(src, "utf8");
      const { w, h } = svgSize(text);
      await page.setViewportSize({ width: Math.ceil(w), height: Math.ceil(h) });
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        html,body{margin:0;padding:0;background:#fff}
        svg{display:block;width:${w}px;height:${h}px;font-family:'Malgun Gothic','맑은 고딕',sans-serif}
      </style></head><body>${text.replace(/<\?xml[^>]*>/, "")}</body></html>`;
      await page.setContent(html, { waitUntil: "load" });
      await page.screenshot({ path: dst, clip: { x: 0, y: 0, width: w, height: h } });
      rendered++;
    } catch (err) {
      failed.push({ src: path.basename(src), msg: err.message });
    }
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify({ event: "render_svgs", rendered, skipped: inputs.length - todo.length, failed }));
process.exit(failed.length ? 1 : 0);
