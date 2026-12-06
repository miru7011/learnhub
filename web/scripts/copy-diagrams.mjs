import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Publishes static course assets for native courses:
 *   <Course>/content/diagrams/*.svg → web/public/diagrams/<slug>/   (committed)
 *   <Course>/content/labs/**        → web/public/labs/<slug>/       (generated, git-ignored; .gitkeep and *.jar skipped)
 */
const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// overridable for the test harness (test/unit/copy-assets.test.ts)
const hub = process.env.LEARNHUB_ROOT ? path.resolve(process.env.LEARNHUB_ROOT) : path.resolve(web, "..");
const publicDir = process.env.COPY_ASSETS_PUBLIC ? path.resolve(process.env.COPY_ASSETS_PUBLIC) : path.join(web, "public");

const SKIP_LAB = (name) => name === ".gitkeep" || name.toLowerCase().endsWith(".jar") || name === ".DS_Store" || name === "Thumbs.db";

function copyTree(src, dest) {
  let count = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      count += copyTree(from, to);
    } else if (entry.isFile() && !SKIP_LAB(entry.name)) {
      fs.mkdirSync(dest, { recursive: true });
      fs.copyFileSync(from, to);
      count++;
    }
  }
  return count;
}

for (const name of fs.readdirSync(hub)) {
  const manifestPath = path.join(hub, name, "course.json");
  if (!fs.existsSync(manifestPath)) continue;
  let course;
  try {
    course = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (err) {
    console.warn(`[copy-diagrams] ${manifestPath}: JSON 파싱 실패 (${err.message})`);
    continue;
  }
  if (course.kind === "proxy" || typeof course.slug !== "string") continue;

  const diagrams = path.join(hub, name, "content", "diagrams");
  if (fs.existsSync(diagrams)) {
    const dest = path.join(publicDir, "diagrams", course.slug);
    fs.mkdirSync(dest, { recursive: true });
    let n = 0;
    for (const file of fs.readdirSync(diagrams)) {
      if (!file.endsWith(".svg")) continue;
      fs.copyFileSync(path.join(diagrams, file), path.join(dest, file));
      n++;
    }
    console.log(`[copy-diagrams] ${course.slug}: diagrams ${n}개`);
  }

  const labs = path.join(hub, name, "content", "labs");
  const labDest = path.join(publicDir, "labs", course.slug);
  // regenerate from scratch so files deleted in content/labs do not linger
  fs.rmSync(labDest, { recursive: true, force: true });
  if (fs.existsSync(labs)) {
    const n = copyTree(labs, labDest);
    console.log(`[copy-diagrams] ${course.slug}: labs ${n}개`);
  }
}
