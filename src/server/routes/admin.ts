import { Router } from "express";
import type { Prisma, ReportStatus, UserStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";
import { assertDemoIsolation } from "../lib/security";
import {
  requireAdmin,
  requireCsrf,
  requireSeniorAdmin,
  sanitizeUser,
} from "../middleware/auth";
import { sha256Hex } from "../services/legal-templates";
import { getStorageComplianceInfo } from "../services/providers";

export const adminRouter = Router();

adminRouter.use(requireAdmin);
adminRouter.use(requireCsrf);

async function writeAudit(params: {
  actorId: string;
  actorRole: "USER" | "MODERATOR" | "ADMIN" | "SUPER_ADMIN";
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  await prisma.adminAuditLog.create({
    data: {
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: (params.metadata || {}) as Prisma.InputJsonValue,
      ipAddress: params.ipAddress || null,
    },
  });
}

adminRouter.get(
  "/overview",
  asyncHandler(async (_req, res) => {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [
      totalUsers,
      demoUsers,
      newRegistrations,
      sitterCount,
      ownerWithPetsCount,
      pendingVerifications,
      pendingListings,
      openReports,
      bookingsByStatus,
      completedFinancials,
      recentAudits,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { deletedAt: null, isDemo: true } }),
      prisma.user.count({ where: { deletedAt: null, createdAt: { gte: sevenDaysAgo } } }),
      prisma.sitterProfile.count(),
      prisma.pet.groupBy({ by: ["ownerId"], where: { isArchived: false } }),
      prisma.sitterVerification.count({ where: { status: "PENDING" } }),
      prisma.serviceListing.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.report.count({ where: { status: { in: ["OPEN", "IN_REVIEW", "ESCALATED"] } } }),
      prisma.booking.groupBy({ by: ["status"], _count: { id: true } }),
      prisma.bookingPriceBreakdown.aggregate({
        where: { booking: { status: "COMPLETED" } },
        _sum: {
          totalPayableUzs: true,
          platformCommissionUzs: true,
          ownerServiceFeeUzs: true,
        },
        _count: { id: true },
      }),
      prisma.adminAuditLog.findMany({
        include: { actor: { select: { id: true, fullName: true, role: true } } },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

    return res.json({
      ok: true,
      data: {
        metrics: {
          totalUsers,
          demoUsers,
          realUsers: totalUsers - demoUsers,
          newRegistrations,
          sitterCount,
          ownerWithPetsCount: ownerWithPetsCount.length,
          pendingVerifications,
          pendingListings,
          openReports,
          bookingsByStatus: Object.fromEntries(bookingsByStatus.map((b) => [b.status, b._count.id])),
          completedBookingsCount: completedFinancials._count.id,
          completedGrossUzs: completedFinancials._sum.totalPayableUzs || 0,
          completedCommissionUzs:
            (completedFinancials._sum.platformCommissionUzs || 0) +
            (completedFinancials._sum.ownerServiceFeeUzs || 0),
        },
        recentAudits,
      },
    });
  })
);

adminRouter.get(
  "/users",
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const demoOnly = req.query.demo === "true";

    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(status ? { status: status as UserStatus } : {}),
        ...(demoOnly ? { isDemo: true } : {}),
        ...(q
          ? {
              OR: [
                { fullName: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { phone: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        sitterProfile: {
          select: { id: true, verificationStatus: true, averageRating: true },
        },
        capabilities: true,
        _count: {
          select: { pets: true, bookingsAsOwner: true, bookingsAsSitter: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return res.json({
      ok: true,
      data: {
        users: users.map((u) => ({
          ...sanitizeUser(u),
          sitterProfile: u.sitterProfile,
          capabilities: u.capabilities,
          counts: u._count,
        })),
      },
    });
  })
);

adminRouter.patch(
  "/users/:id/status",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["ACTIVE", "SUSPENDED", "FLAGGED"]),
      reason: z.string().trim().min(3).max(500),
    });
    const input = schema.parse(req.body);

    const target = await prisma.user.findUnique({ where: { id: paramStr(req.params.id) } });
    if (!target) throw new AppError(404, "USER_NOT_FOUND", "Foydalanuvchi topilmadi.");
    if (target.id === req.auth!.user.id) {
      throw new AppError(400, "SELF_STATUS_CHANGE", "O'z akkauntingiz holatini o'zgartira olmaysiz.");
    }
    if (req.auth!.user.isDemo) {
      assertDemoIsolation(true, target.isDemo, "foydalanuvchi");
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { status: input.status },
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `USER_STATUS_${input.status}`,
      entityType: "User",
      entityId: target.id,
      metadata: { reason: input.reason, previousStatus: target.status },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { user: sanitizeUser(updated) } });
  })
);

adminRouter.get(
  "/verifications",
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const verifications = await prisma.sitterVerification.findMany({
      where: status
        ? {
            status: status as
              | "UNVERIFIED"
              | "PENDING"
              | "UNDER_REVIEW"
              | "VERIFIED"
              | "REJECTED"
              | "RESUBMISSION_REQUIRED",
          }
        : {},
      include: {
        documents: true,
        reviewer: { select: { id: true, fullName: true } },
        sitterProfile: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                city: true,
                district: true,
                isDemo: true,
              },
            },
          },
        },
      },
      orderBy: [{ status: "asc" }, { submittedAt: "desc" }],
    });
    return res.json({ ok: true, data: { verifications } });
  })
);

adminRouter.post(
  "/verifications/:id/decision",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      decision: z.enum(["UNDER_REVIEW", "VERIFIED", "REJECTED", "RESUBMISSION_REQUIRED"]),
      notes: z.string().trim().min(3).max(800),
    });
    const input = schema.parse(req.body);

    const verification = await prisma.sitterVerification.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { sitterProfile: { include: { user: true } } },
    });
    if (!verification) throw new AppError(404, "VERIFICATION_NOT_FOUND", "Ariza topilmadi.");
    if (req.auth!.user.isDemo) {
      assertDemoIsolation(true, verification.sitterProfile.user.isDemo, "verifikatsiya");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const v = await tx.sitterVerification.update({
        where: { id: verification.id },
        data: {
          status: input.decision,
          reviewNotes: input.notes,
          reviewerId: req.auth!.user.id,
          reviewedAt: new Date(),
        },
      });

      await tx.sitterProfile.update({
        where: { id: verification.sitterProfileId },
        data: { verificationStatus: input.decision },
      });

      if (input.decision === "VERIFIED") {
        await tx.serviceListing.updateMany({
          where: {
            sitterProfileId: verification.sitterProfileId,
            status: "PENDING_REVIEW",
          },
          data: { status: "PUBLISHED", moderatedById: req.auth!.user.id, moderatedAt: new Date() },
        });
      }

      await tx.moderationAction.create({
        data: {
          actorId: req.auth!.user.id,
          entityType: "SitterVerification",
          entityId: verification.id,
          action: input.decision,
          reason: input.notes,
        },
      });

      await tx.notification.create({
        data: {
          userId: verification.sitterProfile.userId,
          type: "VERIFICATION_UPDATED",
          title: "Sitter verifikatsiya holati yangilandi",
          body: `Verifikatsiya natijasi: ${input.decision}. Izoh: ${input.notes}`,
          linkUrl: "/dashboard?tab=sitter",
        },
      });

      return v;
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `VERIFICATION_${input.decision}`,
      entityType: "SitterVerification",
      entityId: verification.id,
      metadata: { notes: input.notes },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { verification: updated } });
  })
);

adminRouter.get(
  "/listings",
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const listings = await prisma.serviceListing.findMany({
      where: status ? { status: status as "PENDING_REVIEW" | "PUBLISHED" | "REJECTED" | "HIDDEN" } : {},
      include: {
        category: true,
        photos: { take: 1 },
        sitterProfile: {
          include: {
            user: { select: { id: true, fullName: true, city: true, isDemo: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return res.json({ ok: true, data: { listings } });
  })
);

adminRouter.post(
  "/listings/:id/moderate",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["PUBLISHED", "REJECTED", "HIDDEN"]),
      reason: z.string().trim().min(3).max(500),
    });
    const input = schema.parse(req.body);

    const listing = await prisma.serviceListing.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { sitterProfile: true },
    });
    if (!listing) throw new AppError(404, "LISTING_NOT_FOUND", "E'lon topilmadi.");
    if (req.auth!.user.isDemo) {
      assertDemoIsolation(true, listing.isDemo, "e'lon");
    }

    const updated = await prisma.serviceListing.update({
      where: { id: listing.id },
      data: {
        status: input.status,
        moderationReason: input.reason,
        moderatedById: req.auth!.user.id,
        moderatedAt: new Date(),
      },
    });

    await prisma.moderationAction.create({
      data: {
        actorId: req.auth!.user.id,
        entityType: "ServiceListing",
        entityId: listing.id,
        action: input.status,
        reason: input.reason,
      },
    });

    await prisma.notification.create({
      data: {
        userId: listing.sitterProfile.userId,
        type: "LISTING_MODERATED",
        title: `E'lon moderatsiya natijasi: ${input.status}`,
        body: `"${listing.title}" e'loni bo'yicha izoh: ${input.reason}`,
        linkUrl: "/dashboard?tab=sitter",
      },
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `LISTING_${input.status}`,
      entityType: "ServiceListing",
      entityId: listing.id,
      metadata: { reason: input.reason },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { listing: updated } });
  })
);

adminRouter.get(
  "/bookings",
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const bookings = await prisma.booking.findMany({
      where: status ? { status: status as "REQUESTED" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "DISPUTED" | "CANCELLED" } : {},
      include: {
        owner: { select: { id: true, fullName: true } },
        sitter: { select: { id: true, fullName: true } },
        listing: { select: { id: true, title: true } },
        priceBreakdown: true,
        payment: true,
        contracts: {
          orderBy: { versionNo: "desc" },
          take: 1,
          select: { id: true, contractNumber: true, status: true, versionNo: true },
        },
        incidents: {
          select: { id: true, kind: true, isEmergency: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return res.json({ ok: true, data: { bookings } });
  })
);

adminRouter.post(
  "/bookings/:id/action",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      action: z.enum(["ADD_NOTE", "RESOLVE_COMPLETE", "RESOLVE_CANCEL"]),
      note: z.string().trim().min(3).max(800),
    });
    const input = schema.parse(req.body);

    const booking = await prisma.booking.findUnique({ where: { id: paramStr(req.params.id) } });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");
    if (req.auth!.user.isDemo) {
      assertDemoIsolation(true, booking.isDemo, "bandlov");
    }

    if (input.action !== "ADD_NOTE") {
      const toStatus = input.action === "RESOLVE_COMPLETE" ? "COMPLETED" : "CANCELLED";
      await prisma.booking.update({
        where: { id: booking.id },
        data: { status: toStatus },
      });
      await prisma.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus,
          changedById: req.auth!.user.id,
          reason: `Admin qarori: ${input.note}`,
        },
      });
    } else {
      await prisma.moderationAction.create({
        data: {
          actorId: req.auth!.user.id,
          entityType: "Booking",
          entityId: booking.id,
          action: "ADMIN_NOTE",
          reason: input.note,
        },
      });
    }

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `BOOKING_${input.action}`,
      entityType: "Booking",
      entityId: booking.id,
      metadata: { note: input.note },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { updated: true } });
  })
);

adminRouter.get(
  "/reviews",
  asyncHandler(async (_req, res) => {
    const reviews = await prisma.review.findMany({
      include: {
        author: { select: { id: true, fullName: true } },
        targetSitter: { select: { id: true, fullName: true } },
        booking: { select: { id: true, bookingNumber: true, isDemo: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return res.json({ ok: true, data: { reviews } });
  })
);

adminRouter.post(
  "/reviews/:id/moderate",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["VISIBLE", "HIDDEN", "REMOVED"]),
      reason: z.string().trim().min(3).max(500),
    });
    const input = schema.parse(req.body);

    const review = await prisma.review.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { booking: { select: { isDemo: true } } },
    });
    if (!review) throw new AppError(404, "REVIEW_NOT_FOUND", "Sharh topilmadi.");
    if (req.auth!.user.isDemo) {
      assertDemoIsolation(true, review.booking.isDemo, "sharh");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const r = await tx.review.update({
        where: { id: review.id },
        data: {
          status: input.status,
          moderationReason: input.reason,
          moderatedById: req.auth!.user.id,
        },
      });

      const stats = await tx.review.aggregate({
        where: { targetSitterId: review.targetSitterId, status: "VISIBLE" },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await tx.sitterProfile.updateMany({
        where: { userId: review.targetSitterId },
        data: {
          averageRating: Number((stats._avg.rating || 0).toFixed(2)),
          reviewCount: stats._count.rating,
        },
      });

      return r;
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `REVIEW_${input.status}`,
      entityType: "Review",
      entityId: review.id,
      metadata: { reason: input.reason },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { review: updated } });
  })
);

adminRouter.get(
  "/reports",
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const reports = await prisma.report.findMany({
      where: status ? { status: status as ReportStatus } : {},
      include: {
        reporter: { select: { id: true, fullName: true, isDemo: true } },
        assignedAdmin: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ ok: true, data: { reports } });
  })
);

adminRouter.patch(
  "/reports/:id",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["IN_REVIEW", "RESOLVED", "ESCALATED", "DISMISSED"]),
      resolutionNote: z.string().trim().min(3).max(800),
    });
    const input = schema.parse(req.body);

    const existing = await prisma.report.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { reporter: { select: { isDemo: true } } },
    });
    if (!existing) throw new AppError(404, "REPORT_NOT_FOUND", "Shikoyat topilmadi.");
    if (req.auth!.user.isDemo) {
      assertDemoIsolation(true, existing.reporter.isDemo, "shikoyat");
    }

    const updated = await prisma.report.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        resolutionNote: input.resolutionNote,
        assignedAdminId: req.auth!.user.id,
        ...(input.status === "RESOLVED" || input.status === "DISMISSED"
          ? { resolvedAt: new Date() }
          : {}),
      },
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `REPORT_${input.status}`,
      entityType: "Report",
      entityId: existing.id,
      metadata: { resolutionNote: input.resolutionNote },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { report: updated } });
  })
);

adminRouter.get(
  "/settings",
  asyncHandler(async (_req, res) => {
    const [commission, commissionHistory, categories, animalTypes, insurancePackages, siteConfig] =
      await Promise.all([
        prisma.commissionSetting.findFirst({
          where: { isActive: true },
          orderBy: { effectiveFrom: "desc" },
        }),
        prisma.commissionSetting.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
        prisma.serviceCategory.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.animalType.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.insurancePackage.findMany({ orderBy: { priceUzs: "asc" } }),
        prisma.platformSetting.findUnique({ where: { key: "site_config" } }),
      ]);

    return res.json({
      ok: true,
      data: {
        commission,
        commissionHistory,
        categories,
        animalTypes,
        insurancePackages,
        siteConfig: siteConfig?.value || {},
      },
    });
  })
);

adminRouter.put(
  "/settings/commission",
  requireSeniorAdmin,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      ownerFeeBps: z.coerce.number().int().min(0).max(3000),
      sitterCommissionBps: z.coerce.number().int().min(0).max(4000),
      notes: z.string().trim().max(400).optional(),
    });
    const input = schema.parse(req.body);

    const created = await prisma.$transaction(async (tx) => {
      await tx.commissionSetting.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });
      return tx.commissionSetting.create({
        data: {
          ownerFeeBps: input.ownerFeeBps,
          sitterCommissionBps: input.sitterCommissionBps,
          effectiveFrom: new Date(),
          isActive: true,
          updatedById: req.auth!.user.id,
          notes: input.notes || "Admin panel orqali yangilandi",
        },
      });
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: "COMMISSION_UPDATED",
      entityType: "CommissionSetting",
      entityId: created.id,
      metadata: {
        ownerFeeBps: input.ownerFeeBps,
        sitterCommissionBps: input.sitterCommissionBps,
      },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { commission: created } });
  })
);

adminRouter.post(
  "/settings/categories",
  requireSeniorAdmin,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      slug: z.string().trim().min(2).max(50).regex(/^[a-z0-9-]+$/),
      nameUz: z.string().trim().min(2).max(80),
      descriptionUz: z.string().trim().max(300).optional(),
      icon: z.string().trim().max(30).default("paw"),
    });
    const input = schema.parse(req.body);

    const created = await prisma.serviceCategory.create({
      data: {
        slug: input.slug,
        nameUz: input.nameUz,
        descriptionUz: input.descriptionUz || null,
        icon: input.icon,
      },
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: "CATEGORY_CREATED",
      entityType: "ServiceCategory",
      entityId: created.id,
      metadata: { slug: input.slug },
      ipAddress: req.ip,
    });

    return res.status(201).json({ ok: true, data: { category: created } });
  })
);

adminRouter.patch(
  "/settings/categories/:id",
  requireSeniorAdmin,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      nameUz: z.string().trim().min(2).max(80).optional(),
      isActive: z.boolean().optional(),
    });
    const input = schema.parse(req.body);
    const updated = await prisma.serviceCategory.update({
      where: { id: paramStr(req.params.id) },
      data: input,
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: "CATEGORY_UPDATED",
      entityType: "ServiceCategory",
      entityId: updated.id,
      metadata: input,
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { category: updated } });
  })
);

adminRouter.patch(
  "/settings/animal-types/:id",
  requireSeniorAdmin,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      nameUz: z.string().trim().min(2).max(80).optional(),
      isActive: z.boolean().optional(),
    });
    const input = schema.parse(req.body);
    const updated = await prisma.animalType.update({
      where: { id: paramStr(req.params.id) },
      data: input,
    });
    return res.json({ ok: true, data: { animalType: updated } });
  })
);

adminRouter.put(
  "/settings/insurance/:id",
  requireSeniorAdmin,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      nameUz: z.string().trim().min(2).max(120).optional(),
      priceUzs: z.coerce.number().int().min(0).max(5000000).optional(),
      coverageLimitUzs: z.coerce.number().int().min(0).max(100000000).optional(),
      isActive: z.boolean().optional(),
    });
    const input = schema.parse(req.body);
    const updated = await prisma.insurancePackage.update({
      where: { id: paramStr(req.params.id) },
      data: {
        ...input,
        isSimulatedOnly: true,
      },
    });
    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: "INSURANCE_PACKAGE_UPDATED",
      entityType: "InsurancePackage",
      entityId: updated.id,
      metadata: { ...input, isSimulatedOnly: true },
      ipAddress: req.ip,
    });
    return res.json({ ok: true, data: { insurancePackage: updated } });
  })
);

adminRouter.put(
  "/settings/site",
  requireSeniorAdmin,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      platformName: z.string().trim().min(2).max(60),
      supportPhone: z.string().trim().min(5).max(40),
      supportEmail: z.string().trim().email(),
      announcementUz: z.string().trim().max(300),
    });
    const input = schema.parse(req.body);
    const updated = await prisma.platformSetting.upsert({
      where: { key: "site_config" },
      update: { value: input, updatedById: req.auth!.user.id },
      create: { key: "site_config", value: input, updatedById: req.auth!.user.id },
    });
    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: "SITE_CONFIG_UPDATED",
      entityType: "PlatformSetting",
      entityId: updated.id,
      ipAddress: req.ip,
    });
    return res.json({ ok: true, data: { siteConfig: updated.value } });
  })
);

adminRouter.get(
  "/audit-logs",
  asyncHandler(async (_req, res) => {
    const logs = await prisma.adminAuditLog.findMany({
      include: {
        actor: { select: { id: true, fullName: true, role: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
    return res.json({ ok: true, data: { logs } });
  })
);


// ---------------------------------------------------------------------------
// Extended Admin APIs: Capabilities, Legal Templates, Contracts, Incidents, Privacy
// ---------------------------------------------------------------------------

adminRouter.patch(
  "/users/:id/capability",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      mode: z.enum(["OWNER", "SITTER"]),
      enabled: z.boolean(),
      reason: z.string().trim().min(3).max(400),
    });
    const input = schema.parse(req.body);
    const target = await prisma.user.findUnique({ where: { id: paramStr(req.params.id) } });
    if (!target) throw new AppError(404, "USER_NOT_FOUND", "Foydalanuvchi topilmadi.");
    if (req.auth!.user.isDemo) {
      assertDemoIsolation(true, target.isDemo, "foydalanuvchi");
    }

    const cap = await prisma.userCapability.upsert({
      where: { userId_mode: { userId: target.id, mode: input.mode } },
      update: { disabledAt: input.enabled ? null : new Date() },
      create: {
        userId: target.id,
        mode: input.mode,
        disabledAt: input.enabled ? null : new Date(),
      },
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: input.enabled ? "CAPABILITY_ENABLED" : "CAPABILITY_DISABLED",
      entityType: "UserCapability",
      entityId: cap.id,
      metadata: { targetUserId: target.id, mode: input.mode, reason: input.reason },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { capability: cap } });
  })
);

adminRouter.get(
  "/legal/templates",
  asyncHandler(async (_req, res) => {
    const templates = await prisma.contractTemplate.findMany({
      include: {
        versions: { orderBy: { versionNumber: "desc" } },
      },
      orderBy: { key: "asc" },
    });
    return res.json({ ok: true, data: { templates } });
  })
);

adminRouter.post(
  "/legal/templates/:templateId/versions",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(3).max(200),
      body: z.string().trim().min(30).max(50000),
      changeNotes: z.string().trim().max(500).optional(),
    });
    const input = schema.parse(req.body);
    const template = await prisma.contractTemplate.findUnique({
      where: { id: paramStr(req.params.templateId) },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
    });
    if (!template) throw new AppError(404, "TEMPLATE_NOT_FOUND", "Shablon topilmadi.");

    const nextNum = (template.versions[0]?.versionNumber || 0) + 1;
    const version = await prisma.contractVersion.create({
      data: {
        templateId: template.id,
        versionNumber: nextNum,
        title: input.title,
        body: input.body,
        contentHash: sha256Hex(input.body),
        status: "DRAFT",
        changeNotes: input.changeNotes || null,
        createdById: req.auth!.user.id,
      },
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: "LEGAL_VERSION_CREATED",
      entityType: "ContractVersion",
      entityId: version.id,
      metadata: { templateKey: template.key, versionNumber: nextNum },
      ipAddress: req.ip,
    });

    return res.status(201).json({ ok: true, data: { version } });
  })
);

const LEGAL_STATUS_FLOW: Record<string, string[]> = {
  DRAFT: ["UNDER_REVIEW", "ARCHIVED"],
  UNDER_REVIEW: ["DRAFT", "APPROVED", "ARCHIVED"],
  APPROVED: ["PUBLISHED", "UNDER_REVIEW", "ARCHIVED"],
  PUBLISHED: ["ARCHIVED"],
  ARCHIVED: [],
};

adminRouter.patch(
  "/legal/versions/:versionId/status",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["DRAFT", "UNDER_REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED"]),
      notes: z.string().trim().max(400).optional(),
    });
    const input = schema.parse(req.body);

    const ver = await prisma.contractVersion.findUnique({
      where: { id: paramStr(req.params.versionId) },
      include: { template: true },
    });
    if (!ver) throw new AppError(404, "VERSION_NOT_FOUND", "Hujjat versiyasi topilmadi.");

    const allowed = LEGAL_STATUS_FLOW[ver.status] || [];
    if (!allowed.includes(input.status)) {
      throw new AppError(
        400,
        "INVALID_DOC_TRANSITION",
        `Hujjatni "${ver.status}" holatidan "${input.status}" holatiga o'tkazib bo'lmaydi.`
      );
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      // Publishing a new version archives any currently published version of the same template
      if (input.status === "PUBLISHED") {
        await tx.contractVersion.updateMany({
          where: {
            templateId: ver.templateId,
            status: "PUBLISHED",
            id: { not: ver.id },
          },
          data: { status: "ARCHIVED", archivedAt: now },
        });
      }

      return tx.contractVersion.update({
        where: { id: ver.id },
        data: {
          status: input.status,
          reviewedById: req.auth!.user.id,
          ...(input.status === "APPROVED" ? { approvedAt: now } : {}),
          ...(input.status === "PUBLISHED" ? { publishedAt: now } : {}),
          ...(input.status === "ARCHIVED" ? { archivedAt: now } : {}),
        },
      });
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `LEGAL_VERSION_${input.status}`,
      entityType: "ContractVersion",
      entityId: ver.id,
      metadata: {
        templateKey: ver.template.key,
        versionNumber: ver.versionNumber,
        from: ver.status,
        to: input.status,
        notes: input.notes || null,
      },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { version: updated } });
  })
);

adminRouter.get(
  "/contracts",
  asyncHandler(async (_req, res) => {
    const contracts = await prisma.bookingContract.findMany({
      include: {
        booking: {
          select: {
            id: true,
            bookingNumber: true,
            status: true,
            owner: { select: { id: true, fullName: true } },
            sitter: { select: { id: true, fullName: true } },
          },
        },
        templateVersion: { select: { id: true, versionNumber: true, status: true, title: true } },
        acceptances: {
          include: { user: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return res.json({ ok: true, data: { contracts } });
  })
);

adminRouter.get(
  "/contracts/audit-logs",
  asyncHandler(async (_req, res) => {
    const logs = await prisma.contractAuditLog.findMany({
      orderBy: { seq: "desc" },
      take: 150,
    });
    return res.json({ ok: true, data: { logs } });
  })
);

adminRouter.get(
  "/incidents",
  asyncHandler(async (_req, res) => {
    const incidents = await prisma.incidentReport.findMany({
      include: {
        booking: {
          select: {
            id: true,
            bookingNumber: true,
            status: true,
            owner: { select: { id: true, fullName: true } },
            sitter: { select: { id: true, fullName: true } },
          },
        },
        reporter: { select: { id: true, fullName: true } },
      },
      orderBy: [{ isEmergency: "desc" }, { createdAt: "desc" }],
      take: 100,
    });
    return res.json({ ok: true, data: { incidents } });
  })
);

adminRouter.patch(
  "/incidents/:id",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["OPEN", "UNDER_REVIEW", "RESOLVED", "ESCALATED"]),
      adminDecision: z.string().trim().min(3).max(1000),
    });
    const input = schema.parse(req.body);
    const incident = await prisma.incidentReport.findUnique({
      where: { id: paramStr(req.params.id) },
    });
    if (!incident) throw new AppError(404, "INCIDENT_NOT_FOUND", "Hodisa topilmadi.");

    const updated = await prisma.incidentReport.update({
      where: { id: incident.id },
      data: {
        status: input.status,
        adminDecision: input.adminDecision,
        decidedById: req.auth!.user.id,
        decidedAt: new Date(),
      },
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `INCIDENT_${input.status}`,
      entityType: "IncidentReport",
      entityId: incident.id,
      metadata: { decision: input.adminDecision, bookingId: incident.bookingId },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { incident: updated } });
  })
);

adminRouter.get(
  "/privacy/overview",
  asyncHandler(async (_req, res) => {
    const [consents, requests, sensitiveLogs] = await Promise.all([
      prisma.userConsent.findMany({
        include: { user: { select: { id: true, fullName: true, email: true } } },
        orderBy: { grantedAt: "desc" },
        take: 100,
      }),
      prisma.privacyRequest.findMany({
        include: { user: { select: { id: true, fullName: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.sensitiveAccessLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

    return res.json({
      ok: true,
      data: {
        consents,
        requests,
        sensitiveLogs,
        compliance: getStorageComplianceInfo(),
      },
    });
  })
);

adminRouter.patch(
  "/privacy/requests/:id",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "REJECTED"]),
      resolutionNote: z.string().trim().min(3).max(800),
    });
    const input = schema.parse(req.body);
    const existing = await prisma.privacyRequest.findUnique({
      where: { id: paramStr(req.params.id) },
    });
    if (!existing) throw new AppError(404, "PRIVACY_REQUEST_NOT_FOUND", "So'rov topilmadi.");

    const updated = await prisma.privacyRequest.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        resolutionNote: input.resolutionNote,
        resolvedById: req.auth!.user.id,
        resolvedAt: ["COMPLETED", "REJECTED"].includes(input.status) ? new Date() : null,
      },
    });

    await writeAudit({
      actorId: req.auth!.user.id,
      actorRole: req.auth!.user.role,
      action: `PRIVACY_REQUEST_${input.status}`,
      entityType: "PrivacyRequest",
      entityId: existing.id,
      metadata: { type: existing.type, resolutionNote: input.resolutionNote },
      ipAddress: req.ip,
    });

    return res.json({ ok: true, data: { request: updated } });
  })
);
