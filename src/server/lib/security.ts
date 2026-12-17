import crypto from "crypto";
import bcrypt from "bcryptjs";
import type { CookieOptions, Response } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env";
import { AppError } from "./errors";

export const SESSION_COOKIE_NAME = "petgo_session";
export const CSRF_COOKIE_NAME = "petgo_csrf";

export function hashToken(rawToken: string): string {
  return crypto
    .createHmac("sha256", env.sessionSecret)
    .update(rawToken)
    .digest("hex");
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function getSessionCookieOptions(maxAgeMs: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
    maxAge: maxAgeMs,
  };
}

export function getCsrfCookieOptions(maxAgeMs: number): CookieOptions {
  return {
    httpOnly: false,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
    maxAge: maxAgeMs,
  };
}

export function setAuthCookies(
  res: Response,
  rawSessionToken: string,
  csrfToken: string,
  maxAgeMs: number
) {
  res.cookie(SESSION_COOKIE_NAME, rawSessionToken, getSessionCookieOptions(maxAgeMs));
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions(maxAgeMs));
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
  res.clearCookie(CSRF_COOKIE_NAME, { path: "/" });
}

export function assertDemoIsolation(
  actorIsDemo: boolean,
  targetIsDemo: boolean,
  entityLabel = "ma'lumot"
) {
  if (actorIsDemo && !targetIsDemo) {
    throw new AppError(
      403,
      "DEMO_ISOLATION_VIOLATION",
      `Demo akkaunt haqiqiy foydalanuvchilarning ${entityLabel}larini o'zgartira olmaydi yoki ular bilan amaliyot o'tkaza olmaydi.`
    );
  }
  if (!actorIsDemo && targetIsDemo) {
    throw new AppError(
      403,
      "DEMO_DATA_ISOLATION",
      `Haqiqiy akkaunt demo ${entityLabel}lar bilan bandlov yoki yozishma o'tkaza olmaydi.`
    );
  }
}

export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.nodeEnv === "production" ? 15 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      code: "RATE_LIMITED",
      message: "Juda ko'p urinish. Iltimos, 1 daqiqadan so'ng qayta urinib ko'ring.",
    },
  },
});

export const messageRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    error: {
      code: "RATE_LIMITED",
      message: "Xabar yuborish limiti oshib ketdi. Biroz kuting.",
    },
  },
});
