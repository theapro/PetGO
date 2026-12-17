import fs from "fs";
import net from "net";
import path from "path";
import { spawnSync } from "child_process";

const ROOT = process.cwd();
const PGDATA = path.join(ROOT, ".local", "pgdata");
const PGLOG = path.join(ROOT, ".local", "postgres.log");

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
    return {
      host: parsed.hostname || "127.0.0.1",
      port: Number(parsed.port || 5432),
    };
  } catch {
    return { host: "127.0.0.1", port: 5432 };
  }
}

function isPortOpen(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
    socket.connect(port, host);
  });
}

function findPgCtl() {
  if (process.platform === "win32") {
    const base = "C:\\Program Files\\PostgreSQL";
    if (fs.existsSync(base)) {
      const versions = fs
        .readdirSync(base)
        .filter((d) => /^\d+$/.test(d))
        .sort((a, b) => Number(b) - Number(a));
      for (const ver of versions) {
        const candidate = path.join(base, ver, "bin", "pg_ctl.exe");
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return "pg_ctl";
}

async function waitForPort(host, port, maxWaitMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await isPortOpen(host, port, 700)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  const { host, port } = parseDbHostPort();

  if (await isPortOpen(host, port)) {
    console.log(`[PetGO DB] PostgreSQL is ready at ${host}:${port}`);
    return;
  }

  console.log(`[PetGO DB] PostgreSQL is not running at ${host}:${port}. Starting automatically...`);

  if (fs.existsSync(PGDATA)) {
    const pgCtl = findPgCtl();
    fs.mkdirSync(path.dirname(PGLOG), { recursive: true });
    const res = spawnSync(pgCtl, ["-D", PGDATA, "-l", PGLOG, "-w", "start"], {
      stdio: "inherit",
      windowsHide: true,
    });
    if (res.status !== 0) {
      console.warn(`[PetGO DB] pg_ctl exited with code ${res.status}; checking connection...`);
    }
  } else {
    console.log("[PetGO DB] Trying docker compose up -d...");
    spawnSync("docker", ["compose", "up", "-d"], { stdio: "inherit", cwd: ROOT });
  }

  const ready = await waitForPort(host, port, 20000);
  if (!ready) {
    console.error(
      `[PetGO DB] Could not connect to PostgreSQL at ${host}:${port}.\n` +
        `Please make sure PostgreSQL (or Docker) is installed and running.`
    );
    process.exit(1);
  }

  console.log(`[PetGO DB] PostgreSQL started and accepting connections at ${host}:${port}`);
}

main().catch((err) => {
  console.error("[PetGO DB] Startup check failed:", err);
  process.exit(1);
});
