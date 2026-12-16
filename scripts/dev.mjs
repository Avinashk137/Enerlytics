import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const rootDir = process.cwd();
const isWin = process.platform === "win32";
const apiOnly = process.argv.includes("--api-only");

const venvPython = isWin
  ? path.join(rootDir, ".venv", "Scripts", "python.exe")
  : path.join(rootDir, ".venv", "bin", "python");

const pythonCmd = existsSync(venvPython) ? venvPython : "python";

const processes = [];
let shuttingDown = false;

function prefixStream(stream, label, colorCode, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      target.write(`\x1b[${colorCode}m[${label}]\x1b[0m ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) {
      target.write(`\x1b[${colorCode}m[${label}]\x1b[0m ${buffer}\n`);
    }
  });
}

function killProcessTree(child) {
  if (!child || child.exitCode !== null || child.killed) return;
  if (isWin && child.pid) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill("SIGTERM");
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of processes) {
    killProcessTree(child);
  }
  setTimeout(() => process.exit(exitCode), 200);
}

function startService(name, colorCode, command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: rootDir,
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });

  processes.push(child);
  prefixStream(child.stdout, name, colorCode, process.stdout);
  prefixStream(child.stderr, name, colorCode, process.stderr);

  child.on("error", (err) => {
    process.stderr.write(`\x1b[${colorCode}m[${name}]\x1b[0m Failed to start: ${err.message}\n`);
    shutdown(1);
  });

  child.on("exit", (code) => {
    if (!shuttingDown) {
      process.stdout.write(`\x1b[${colorCode}m[${name}]\x1b[0m Exited with code ${code ?? 0}\n`);
      shutdown(code ?? 0);
    }
  });

  return child;
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

startService(
  "backend",
  "36",
  pythonCmd,
  ["-m", "uvicorn", "api.main:app", "--reload", "--host", "127.0.0.1", "--port", "8000"]
);

if (!apiOnly) {
  startService(
    "frontend",
    "35",
    isWin ? "cmd.exe" : "npm",
    isWin
      ? ["/c", "npm", "--prefix", "frontend", "run", "dev"]
      : ["--prefix", "frontend", "run", "dev"]
  );
}
