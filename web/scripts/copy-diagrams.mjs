import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const hub = path.resolve(web, "..");

for (const name of fs.readdirSync(hub)) {
  const manifestPath = path.join(hub, name, "course.json");
  const diagrams = path.join(hub, name, "content", "diagrams");
  if (!fs.existsSync(manifestPath) || !fs.existsSync(diagrams)) continue;
  const course = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (course.kind === "proxy" || typeof course.slug !== "string") continue;
  const dest = path.join(web, "public", "diagrams", course.slug);
  fs.mkdirSync(dest, { recursive: true });
  for (const file of fs.readdirSync(diagrams)) {
    if (!file.endsWith(".svg")) continue;
    fs.copyFileSync(path.join(diagrams, file), path.join(dest, file));
  }
}
