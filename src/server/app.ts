import express from "express";
import path from "path";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { errorMiddleware } from "./lib/errors";
import { attachSession } from "./middleware/auth";
import { adminRouter } from "./routes/admin";
import { authRouter } from "./routes/auth";
import { bookingsRouter } from "./routes/bookings";
import { contractsRouter } from "./routes/contracts";
import { messagesRouter } from "./routes/messages";
import { ownerRouter } from "./routes/owner";
import { publicRouter } from "./routes/public";
import { safetyRouter } from "./routes/safety";
import { sitterRouter } from "./routes/sitter";
import { uploadsRouter } from "./routes/uploads";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "same-site" },
    })
  );
  app.use(
    cors({
      origin: env.appUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());
  app.use(attachSession);

  // Serve public uploaded files safely
  app.use("/uploads", express.static(path.resolve(process.cwd(), "public", "uploads")));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      data: {
        service: "petgo-api",
        demoMode: env.demoMode,
        timezone: env.defaultTimezone,
        currency: env.defaultCurrency,
      },
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/public", publicRouter);
  app.use("/api", ownerRouter);
  app.use("/api/sitter", sitterRouter);
  app.use("/api/bookings", bookingsRouter);
  app.use("/api", contractsRouter);
  app.use("/api", safetyRouter);
  app.use("/api", messagesRouter);
  app.use("/api", uploadsRouter);
  app.use("/api/admin", adminRouter);

  app.use("/api/*", (_req, res) => {
    res.status(404).json({
      ok: false,
      error: { code: "NOT_FOUND", message: "API manzili topilmadi." },
    });
  });

  app.use(errorMiddleware);
  return app;
}
