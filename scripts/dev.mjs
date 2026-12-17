import fs from "fs";
import net from "net";
import path from "path";
import { spawn, spawnSync } from "child_process";

const ROOT = process.cwd();
const PGDATA = path.join(ROOT, ".local", "pgdata");
const isProd = process.argv.includes("--prod");
const isWin = process.platform === "win32";

const COLOR = {
  reset: "\x1b[0m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  red: "\x1b[31m",
};

function logLine(tag, color, line) {
  if (!line.trim()) return;
  process.stdout.write(`${color}[${tag}]${COLOR.reset} ${line}\n`);
}

function pipePrefixed(stream, tag, color, onlyErrors = false) {
  let buf = "";
  stream.on("data", (chunk) => {
    buf += chunk.toString();
    const parts = buf.split(/\r?\n/);
    buf = parts.pop() ?? "";
    for (const line of parts) {
      if (onlyErrors && (!/(FATAL|ERROR|PANIC)/i.test(line) || /starting up|role ".*" does not exist/i.test(line))) continue;
      logLine(tag, color, line);
    }
  });
}

function parseDbHostPort() {
  let dbUrl = process.env.DATABASE_URL || "";
  if (!dbUrl) {
    const envPath = path.join(ROOT, ".env");
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf8");
      const m = content.match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m);
      if (m) dbUrl = m[1];
    }
  }
  try {
    const parsed = new URL(dbUrl);
    return { host: parsed.hostname || "127.0.0.1", port: Number(parsed.port || 5432) };
  } catch {
    return { host: "127.0.0.1", port: 5432 };
  }
}

function isPortOpen(host, port, timeoutMs = 600) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.once("timeout", () => done(false));
    socket.connect(port, host);
  });
}

async function waitForPostgresReady(host, port, maxWaitMs = 20000) {
  const pgIsReady = findPgBin("pg_isready");
  const started = Date.now();
  while (Date.now() - started < maxWaitMs) {
    const check = spawnSync(pgIsReady, ["-h", host, "-p", String(port), "-U", "postgres"], {
      stdio: "ignore",
      windowsHide: true,
    });
    if (check.status === 0) return true;
    if (check.error && (await isPortOpen(host, port, 600))) return true;
    await new Promise((r) => setTimeout(r, 350));
  }
  return false;
}

function findPgBin(binName) {
  if (isWin) {
    const base = "C:\\Program Files\\PostgreSQL";
    if (fs.existsSync(base)) {
      const versions = fs
        .readdirSync(base)
        .filter((d) => /^\d+$/.test(d))
        .sort((a, b) => Number(b) - Number(a));
      for (const ver of versions) {
        const candidate = path.join(base, ver, "bin", `${binName}.exe`);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return binName;
}

async function ensurePostgres() {
  const { host, port } = parseDbHostPort();
  if (await isPortOpen(host, port)) {
    logLine("DB", COLOR.yellow, `PostgreSQL already running on ${host}:${port}`);
    return null;
  }

  if (fs.existsSync(PGDATA)) {
    const postgresBin = findPgBin("postgres");
    logLine("DB", COLOR.yellow, `Starting local PostgreSQL (${PGDATA})...`);
    const pgChild = spawn(postgresBin, ["-D", PGDATA], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    pipePrefixed(pgChild.stderr, "DB", COLOR.red, true);

    const ready = await waitForPostgresReady(host, port, 20000);
    if (!ready) {
      pgChild.kill();
      logLine("DB", COLOR.red, `PostgreSQL failed to start on ${host}:${port}.`);
      process.exit(1);
    }
    logLine("DB", COLOR.yellow, `PostgreSQL is ready on ${host}:${port}`);
    return pgChild;
  }

  logLine("DB", COLOR.yellow, "Starting PostgreSQL via docker compose...");
  spawnSync("docker", ["compose", "up", "-d"], { stdio: "inherit", cwd: ROOT });
  const ready = await waitForPostgresReady(host, port, 20000);
  if (!ready) {
    logLine("DB", COLOR.red, `Could not connect to PostgreSQL on ${host}:${port}.`);
    process.exit(1);
  }
  return null;
}

function spawnBin(name, args) {
  const binPath = path.join(ROOT, "node_modules", ".bin", isWin ? `${name}.cmd` : name);
  if (isWin) {
    return spawn("cmd.exe", ["/d", "/s", "/c", binPath, ...args], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });
  }
  return spawn(binPath, args, {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
    env: process.env,
  });
}

async function main() {
  const pgChild = await ensurePostgres();

  if (await isPortOpen("127.0.0.1", 4000)) {
    logLine("API", COLOR.red, "Port 4000 is already in use. Stop the existing process and try again.");
    process.exit(1);
  }
  if (await isPortOpen("127.0.0.1", 3000)) {
    logLine("WEB", COLOR.red, "Port 3000 is already in use. Stop the existing process and try again.");
    process.exit(1);
  }

  const apiChild = spawnBin("tsx", isProd ? ["src/server/index.ts"] : ["watch", "src/server/index.ts"]);
  const webChild = spawnBin("next", isProd ? ["start", "-p", "3000"] : ["dev", "--turbopack", "-p", "3000"]);

  pipePrefixed(apiChild.stdout, "API", COLOR.cyan);
  pipePrefixed(apiChild.stderr, "API", COLOR.red);
  pipePrefixed(webChild.stdout, "WEB", COLOR.green);
  pipePrefixed(webChild.stderr, "WEB", COLOR.green);

  let shuttingDown = false;
  const shutdown = (code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;

    for (const child of [apiChild, webChild]) {
      if (child && !child.killed) {
        if (isWin && child.pid) {
          spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
        } else {
          child.kill("SIGTERM");
        }
      }
    }

    if (pgChild && !pgChild.killed) {
      const pgCtl = findPgBin("pg_ctl");
      spawnSync(pgCtl, ["-D", PGDATA, "-m", "fast", "stop"], { stdio: "ignore", windowsHide: true });
      try {
        pgChild.kill();
      } catch {
        // ignore
      }
    }

    process.exit(code);
  };

  process.on("SIGINT", () => shutdown(0));
  process.on("SIGTERM", () => shutdown(0));

  apiChild.on("exit", (code) => {
    if (!shuttingDown) {
      logLine("API", COLOR.red, `API exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });
  webChild.on("exit", (code) => {
    if (!shuttingDown) {
      logLine("WEB", COLOR.red, `WEB exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });
}

main().catch((err) => {
  console.error("[PetGO] Startup failed:", err);
  process.exit(1);
});
