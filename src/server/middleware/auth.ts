import type { NextFunction, Request, Response } from "express";
import type { Session, User, UserRole } from "@prisma/client";
import { prisma } from "../db/prisma";
import { AppError } from "../lib/errors";
import { CSRF_COOKIE_NAME, hashToken, SESSION_COOKIE_NAME } from "../lib/security";

export interface AuthContext {
  user: User;
  session: Session;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function attachSession(req: Request, _res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== "string") {
      return next();
    }

    const tokenHash = hashToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      session.user.deletedAt !== null ||
      session.user.status === "SUSPENDED"
    ) {
      return next();
    }

    req.auth = {
      user: session.user,
      session,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) {
    return next(new AppError(401, "UNAUTHORIZED", "Davom etish uchun tizimga kiring."));
  }
  return next();
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return next();
  }

  // Only enforce CSRF for cookie-authenticated sessions
  if (!req.auth) {
    return next();
  }

  const headerToken = req.get("x-csrf-token");
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];

  if (
    !headerToken ||
    headerToken !== req.auth.session.csrfToken ||
    (cookieToken && cookieToken !== headerToken)
  ) {
    return next(
      new AppError(403, "CSRF_INVALID", "Xavfsizlik tekshiruvi (CSRF) muvaffaqiyatsiz tugadi. Sahifani yangilang.")
    );
  }

  return next();
}

const ADMIN_ROLES: UserRole[] = ["MODERATOR", "ADMIN", "SUPER_ADMIN"];
const SENIOR_ADMIN_ROLES: UserRole[] = ["ADMIN", "SUPER_ADMIN"];

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) {
    return next(new AppError(401, "UNAUTHORIZED", "Admin panelga kirish uchun tizimga kiring."));
  }
  if (!ADMIN_ROLES.includes(req.auth.user.role)) {
    return next(new AppError(403, "FORBIDDEN", "Sizda admin panel uchun ruxsat yo'q."));
  }
  return next();
}

export function requireSeniorAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) {
    return next(new AppError(401, "UNAUTHORIZED", "Tizimga kiring."));
  }
  if (!SENIOR_ADMIN_ROLES.includes(req.auth.user.role)) {
    return next(new AppError(403, "FORBIDDEN", "Ushbu amal faqat bosh administrator uchun ruxsat etilgan."));
  }
  return next();
}

/**
 * Verifies the user holds an active (non-disabled) capability for the given mode.
 * Kept intentionally separate from User.activeMode (which is only a UI preference).
 */
export function requireCapability(mode: "OWNER" | "SITTER") {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.auth) {
        return next(new AppError(401, "UNAUTHORIZED", "Davom etish uchun tizimga kiring."));
      }
      const cap = await prisma.userCapability.findUnique({
        where: { userId_mode: { userId: req.auth.user.id, mode } },
      });
      if (cap && cap.disabledAt !== null) {
        return next(
          new AppError(
            403,
            "CAPABILITY_DISABLED",
            `${mode === "SITTER" ? "Pet-sitter" : "Pet egasi"} imkoniyati ma'muriyat tomonidan cheklangan.`
          )
        );
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function sanitizeUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    city: user.city,
    district: user.district,
    language: user.language,
    timezone: user.timezone,
    role: user.role,
    status: user.status,
    activeMode: user.activeMode,
    isDemo: user.isDemo,
    demoKey: user.demoKey,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    createdAt: user.createdAt,
  };
}
