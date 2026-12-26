import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

function startProcess(label, color, prefix) {
  const child = spawn(npmCmd, ["--prefix", prefix, "run", "dev"], {
    stdio: ["inherit", "pipe", "pipe"],
    shell: isWindows,
  });

  const tag = `\x1b[${color}m[${label}]\x1b[0m`;

  child.stdout.on("data", (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) console.log(`${tag} ${line}`);
    }
  });

  child.stderr.on("data", (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) console.error(`${tag} ${line}`);
    }
  });

  child.on("close", (code) => {
    console.log(`${tag} exited with code ${code ?? 0}`);
  });

  return child;
}

const backend = startProcess("backend", "36", "backend");
const frontend = startProcess("frontend", "35", "frontend");

function shutdown() {
  backend.kill("SIGINT");
  frontend.kill("SIGINT");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
