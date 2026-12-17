import { env } from "./config/env";
import { prisma } from "./db/prisma";
import { createApp } from "./app";
import { ensureStorageDirs } from "./services/providers";

async function connectWithRetry(maxAttempts = 10, delayMs = 1000) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await prisma.$connect();
      return;
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      console.warn(`PostgreSQL connection attempt ${attempt}/${maxAttempts} failed; retrying in ${delayMs}ms...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

async function start() {
  await ensureStorageDirs();
  await connectWithRetry();

  const app = createApp();
  app.listen(env.port, "127.0.0.1", () => {
    console.log(`PetGO API server listening on http://127.0.0.1:${env.port} (DEMO_MODE=${env.demoMode})`);
  });
}

start().catch((err) => {
  console.error("Failed to start PetGO API server:", err);
  process.exit(1);
});
