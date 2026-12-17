import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler } from "../lib/errors";
import {
  authRateLimiter,
  clearAuthCookies,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  setAuthCookies,
  verifyPassword,
} from "../lib/security";
import { requireAuth, requireCsrf, sanitizeUser } from "../middleware/auth";
import { demoLoginSchema, loginSchema, registerSchema } from "../../shared/validators";

export const authRouter = Router();

async function createSessionForUser(userId: string, req: { ip?: string; get: (h: string) => string | undefined }) {
  const rawToken = generateOpaqueToken();
  const csrfToken = generateOpaqueToken();
  const maxAgeMs = env.sessionTtlHours * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + maxAgeMs);

  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(rawToken),
      csrfToken,
      ipAddress: req.ip || null,
      userAgent: req.get("user-agent") || null,
      expiresAt,
    },
  });

  return { rawToken, csrfToken, maxAgeMs };
}

async function buildCapabilitiesPayload(userId: string) {
  const [caps, sitterProfile, petCount] = await Promise.all([
    prisma.userCapability.findMany({ where: { userId } }),
    prisma.sitterProfile.findUnique({
      where: { userId },
      select: { id: true, headline: true, bio: true, district: true, verificationStatus: true },
    }),
    prisma.pet.count({ where: { ownerId: userId, isArchived: false } }),
  ]);

  const ownerCap = caps.find((c) => c.mode === "OWNER");
  const sitterCap = caps.find((c) => c.mode === "SITTER");
  const sitterProfileReady = Boolean(sitterProfile?.headline && sitterProfile?.bio && sitterProfile?.district);

  return {
    owner: {
      enabled: ownerCap ? ownerCap.disabledAt === null : true,
      onboarded: Boolean(ownerCap?.onboardedAt || petCount > 0),
    },
    sitter: {
      enabled: sitterCap ? sitterCap.disabledAt === null : true,
      onboarded: Boolean(sitterCap?.onboardedAt || sitterProfileReady),
      hasProfile: Boolean(sitterProfile),
      verificationStatus: sitterProfile?.verificationStatus || "UNVERIFIED",
    },
  };
}

authRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    if (!req.auth) {
      return res.json({
        ok: true,
        data: {
          authenticated: false,
          user: null,
          capabilities: null,
          csrfToken: null,
          demoMode: env.demoMode,
          unreadNotifications: 0,
          unreadMessages: 0,
          pendingContracts: 0,
        },
      });
    }

    const userId = req.auth.user.id;
    const [unreadNotifications, memberships, capabilities, pendingContracts] = await Promise.all([
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.conversationParticipant.findMany({
        where: { userId },
        include: {
          conversation: {
            include: {
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          },
        },
      }),
      buildCapabilitiesPayload(userId),
      prisma.bookingContract.count({
        where: {
          status: { in: ["SENT", "OWNER_ACCEPTED", "SITTER_ACCEPTED"] },
          booking: { OR: [{ ownerId: userId }, { sitterId: userId }] },
          acceptances: { none: { userId } },
        },
      }),
    ]);

    const unreadMessages = memberships.filter((m) => {
      const latest = m.conversation.messages[0];
      if (!latest || latest.senderId === userId) return false;
      if (!m.lastReadAt) return true;
      return latest.createdAt > m.lastReadAt;
    }).length;

    return res.json({
      ok: true,
      data: {
        authenticated: true,
        user: sanitizeUser(req.auth.user),
        capabilities,
        csrfToken: req.auth.session.csrfToken,
        demoMode: env.demoMode,
        unreadNotifications,
        unreadMessages,
        pendingContracts,
      },
    });
  })
);

authRouter.post(
  "/demo",
  authRateLimiter,
  asyncHandler(async (req, res) => {
    if (!env.demoMode) {
      throw new AppError(403, "DEMO_MODE_DISABLED", "Demo kirish hozircha o'chirilgan.");
    }

    const parsed = demoLoginSchema.parse(req.body);
    const demoKey = parsed.demoRole === "owner" ? "demo_owner" : "demo_sitter";

    const user = await prisma.user.findUnique({
      where: { demoKey },
    });

    if (!user || !user.isDemo || user.role !== "USER" || user.status === "SUSPENDED") {
      throw new AppError(404, "DEMO_ACCOUNT_UNAVAILABLE", "Demo akkaunt topilmadi yoki faol emas.");
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        activeMode: parsed.demoRole === "owner" ? "OWNER" : "SITTER",
      },
    });

    const { rawToken, csrfToken, maxAgeMs } = await createSessionForUser(updatedUser.id, req);
    setAuthCookies(res, rawToken, csrfToken, maxAgeMs);

    return res.json({
      ok: true,
      data: {
        user: sanitizeUser(updatedUser),
        csrfToken,
        demoMode: env.demoMode,
        redirectTo: "/dashboard",
      },
    });
  })
);

authRouter.post(
  "/admin-demo",
  authRateLimiter,
  asyncHandler(async (req, res) => {
    if (!env.demoMode) {
      throw new AppError(403, "DEMO_MODE_DISABLED", "Admin demo kirish o'chirilgan.");
    }

    const adminUser = await prisma.user.findUnique({
      where: { demoKey: "demo_admin" },
    });

    if (
      !adminUser ||
      !adminUser.isDemo ||
      !["ADMIN", "SUPER_ADMIN", "MODERATOR"].includes(adminUser.role) ||
      adminUser.status === "SUSPENDED"
    ) {
      throw new AppError(404, "DEMO_ADMIN_UNAVAILABLE", "Demo administrator akkaunti topilmadi.");
    }

    const { rawToken, csrfToken, maxAgeMs } = await createSessionForUser(adminUser.id, req);
    setAuthCookies(res, rawToken, csrfToken, maxAgeMs);

    await prisma.adminAuditLog.create({
      data: {
        actorId: adminUser.id,
        actorRole: adminUser.role,
        action: "ADMIN_DEMO_LOGIN",
        entityType: "Session",
        entityId: adminUser.id,
        metadata: { isDemo: true },
        ipAddress: req.ip || null,
      },
    });

    return res.json({
      ok: true,
      data: {
        user: sanitizeUser(adminUser),
        csrfToken,
        demoMode: env.demoMode,
        redirectTo: "/admin",
      },
    });
  })
);

authRouter.post(
  "/register",
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const email = input.email ? input.email.toLowerCase() : null;
    const phone = input.phone || null;

    if (!email && !phone) {
      throw new AppError(400, "CONTACT_REQUIRED", "Email yoki telefon raqamidan birini kiriting.");
    }

    if (email) {
      const existingEmail = await prisma.user.findUnique({ where: { email } });
      if (existingEmail) {
        throw new AppError(409, "EMAIL_TAKEN", "Bu email allaqachon ro'yxatdan o'tgan.");
      }
    }

    if (phone) {
      const existingPhone = await prisma.user.findUnique({ where: { phone } });
      if (existingPhone) {
        throw new AppError(409, "PHONE_TAKEN", "Bu telefon raqam allaqachon ro'yxatdan o'tgan.");
      }
    }

    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        fullName: input.fullName,
        email,
        phone,
        passwordHash,
        city: input.city,
        district: input.district || null,
        role: "USER",
        isDemo: false,
        ownerProfile: { create: {} },
        capabilities: {
          create: [
            { mode: "OWNER", onboardedAt: new Date() },
            { mode: "SITTER", onboardedAt: null },
          ],
        },
      },
    });

    // Record explicit consents provided during registration (separate checkboxes)
    const bodyConsents = req.body?.consents as Record<string, boolean> | undefined;
    if (bodyConsents && typeof bodyConsents === "object") {
      const allowedPurposes = [
        "PERSONAL_DATA_CORE",
        "MARKETING_UPDATES",
        "ANALYTICS_IMPROVEMENT",
        "PARTNER_SERVICES_SHARE",
      ];
      for (const purpose of allowedPurposes) {
        if (bodyConsents[purpose] === true) {
          await prisma.userConsent.create({
            data: {
              userId: user.id,
              purpose,
              consentTextVersion: "v1-draft",
              method: "REGISTRATION_CHECKBOX",
              ipAddress: req.ip || null,
            },
          });
        }
      }
    }

    const { rawToken, csrfToken, maxAgeMs } = await createSessionForUser(user.id, req);
    setAuthCookies(res, rawToken, csrfToken, maxAgeMs);

    return res.status(201).json({
      ok: true,
      data: {
        user: sanitizeUser(user),
        csrfToken,
      },
    });
  })
);

authRouter.post(
  "/login",
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const identifier = input.identifier.trim();

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
        deletedAt: null,
      },
    });

    if (!user || !user.passwordHash || user.isDemo) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Login yoki parol noto'g'ri.");
    }

    if (user.status === "SUSPENDED") {
      throw new AppError(403, "ACCOUNT_SUSPENDED", "Akkauntingiz vaqtincha bloklangan.");
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Login yoki parol noto'g'ri.");
    }

    const { rawToken, csrfToken, maxAgeMs } = await createSessionForUser(user.id, req);
    setAuthCookies(res, rawToken, csrfToken, maxAgeMs);

    return res.json({
      ok: true,
      data: {
        user: sanitizeUser(user),
        csrfToken,
      },
    });
  })
);

authRouter.post(
  "/logout",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    await prisma.session.update({
      where: { id: req.auth!.session.id },
      data: { revokedAt: new Date() },
    });
    clearAuthCookies(res);
    return res.json({ ok: true, data: { loggedOut: true } });
  })
);

authRouter.patch(
  "/mode",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const schema = z.object({ mode: z.enum(["OWNER", "SITTER"]) });
    const { mode } = schema.parse(req.body);
    const userId = req.auth!.user.id;

    // Authorization source of truth: check UserCapability (do not allow switching into an admin-disabled mode)
    const existingCap = await prisma.userCapability.findUnique({
      where: { userId_mode: { userId, mode } },
    });
    if (existingCap && existingCap.disabledAt !== null) {
      throw new AppError(
        403,
        "CAPABILITY_DISABLED",
        `${mode === "SITTER" ? "Pet-sitter" : "Pet egasi"} rejimi ushbu akkaunt uchun cheklangan.`
      );
    }

    if (!existingCap) {
      await prisma.userCapability.create({
        data: {
          userId,
          mode,
          onboardedAt: mode === "OWNER" ? new Date() : null,
        },
      });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { activeMode: mode },
    });
    const capabilities = await buildCapabilitiesPayload(userId);
    const needsOnboarding = mode === "SITTER" ? !capabilities.sitter.onboarded : !capabilities.owner.onboarded;

    return res.json({
      ok: true,
      data: {
        user: sanitizeUser(updated),
        capabilities,
        needsOnboarding,
      },
    });
  })
);
