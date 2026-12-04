#!/usr/bin/env node
/**
 * Copies ../content/diagrams → public/diagrams (Windows-safe, no shell globbing).
 * Runs from predev/prebuild. CONTENT_DIR overrides the content root.
 * Missing source dir is not fatal (content may be produced in parallel); it logs a warning.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const contentRoot = process.env.CONTENT_DIR ? path.resolve(webRoot, process.env.CONTENT_DIR) : path.resolve(webRoot, "..", "content");
const src = path.join(contentRoot, "diagrams");
const dest = path.join(webRoot, "public", "diagrams");
const ALLOWED = /\.(svg|png|jpe?g|webp|gif)$/i;

const log = (level, msg, extra = {}) => console[level === "error" ? "error" : "log"](JSON.stringify({ level, script: "copy-diagrams", msg, ...extra }));

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

if (!fs.existsSync(src)) {
  log("warn", "content/diagrams not found; skipping", { src });
  process.exit(0);
}

let copied = 0;
for (const name of fs.readdirSync(src)) {
  const from = path.join(src, name);
  if (!fs.statSync(from).isFile() || !ALLOWED.test(name)) continue;
  fs.copyFileSync(from, path.join(dest, name));
  copied++;
}
log("info", "diagrams copied", { copied, src, dest });
