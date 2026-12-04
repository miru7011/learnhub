import { execSync } from "node:child_process";
import path from "node:path";

/** Deletes every dev:e2e-* user (and cascaded rows + uploaded files) created during the run. */
export default function globalTeardown() {
  const server = path.resolve(__dirname, "..", "..", "server");
  try {
    execSync("npm run e2e:cleanup", { cwd: server, stdio: "inherit" });
  } catch (err) {
    console.error(JSON.stringify({ level: "error", msg: "e2e cleanup failed", error: (err as Error).message }));
    throw err;
  }
}
