import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT = path.resolve(__dirname, "../../scripts/copy-diagrams.mjs");
const tmp: string[] = [];
afterEach(() => {
  for (const d of tmp.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function write(root: string, files: Record<string, string>) {
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
}

const run = (hub: string, pub: string) =>
  execFileSync(process.execPath, [SCRIPT], { env: { ...process.env, LEARNHUB_ROOT: hub, COPY_ASSETS_PUBLIC: pub }, encoding: "utf8" });

describe("copy-diagrams.mjs (diagrams + labs → public)", () => {
  it("copies svg diagrams and labs/** for native courses, skipping .gitkeep and jars; proxy courses are ignored", () => {
    const hub = fs.mkdtempSync(path.join(os.tmpdir(), "lh-hub-"));
    const pub = fs.mkdtempSync(path.join(os.tmpdir(), "lh-pub-"));
    tmp.push(hub, pub);
    write(hub, {
      "Nifi/course.json": JSON.stringify({ slug: "nifistep", kind: "native" }),
      "Nifi/content/diagrams/a.svg": "<svg/>",
      "Nifi/content/diagrams/notes.txt": "x",
      "Nifi/content/labs/step00/docker-compose.yml": "services: {}",
      "Nifi/content/labs/step09/api/p1.json": "{}",
      "Nifi/content/labs/drivers/.gitkeep": "",
      "Nifi/content/labs/drivers/postgresql-42.7.4.jar": "bin",
      "Proxy/course.json": JSON.stringify({ slug: "kube", kind: "proxy", upstream: "http://x" }),
      "Proxy/content/labs/x.yml": "x",
      "Broken/course.json": "{not json",
    });
    write(pub, { "labs/nifistep/stale.txt": "old" });
    const out = run(hub, pub);
    expect(out).toMatch(/nifistep: labs 2개/);
    expect(fs.existsSync(path.join(pub, "diagrams/nifistep/a.svg"))).toBe(true);
    expect(fs.existsSync(path.join(pub, "diagrams/nifistep/notes.txt"))).toBe(false);
    expect(fs.readFileSync(path.join(pub, "labs/nifistep/step00/docker-compose.yml"), "utf8")).toBe("services: {}");
    expect(fs.existsSync(path.join(pub, "labs/nifistep/step09/api/p1.json"))).toBe(true);
    expect(fs.existsSync(path.join(pub, "labs/nifistep/drivers/.gitkeep"))).toBe(false);
    expect(fs.existsSync(path.join(pub, "labs/nifistep/drivers/postgresql-42.7.4.jar"))).toBe(false);
    expect(fs.existsSync(path.join(pub, "labs/nifistep/stale.txt"))).toBe(false);
    expect(fs.existsSync(path.join(pub, "labs/kube"))).toBe(false);
  });
});
