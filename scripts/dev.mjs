import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apiDir = path.join(root, "VisualKube", "server");
const hubDir = path.join(root, "web");
const kubeDir = path.join(root, "VisualKube", "web");

const migrate = spawnSync("npm run migrate", {
  cwd: apiDir,
  stdio: "inherit",
  shell: true,
  env: process.env,
});
if (migrate.status !== 0) {
  console.error("데이터베이스 마이그레이션에 실패했습니다. API는 계속 띄웁니다.");
}

const kids = [];

function run(label, cwd, env) {
  const child = spawn("npm run dev", {
    cwd,
    env,
    stdio: "inherit",
    shell: true,
  });
  kids.push(child);
  child.on("exit", (code, signal) => {
    if (signal || code === 0 || code === null) return;
    console.error(`[${label}] 종료 코드 ${code}`);
    stop(code ?? 1);
  });
}

function stop(code = 0) {
  for (const child of kids) {
    if (!child.killed) child.kill();
  }
  setTimeout(() => process.exit(code), 400);
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

run("api", apiDir, process.env);
run("hub", hubDir, process.env);
run("visualkube", kubeDir, {
  ...process.env,
  PORT: "18703",
  NEXT_PUBLIC_BASE_PATH: "/visualkube",
});
