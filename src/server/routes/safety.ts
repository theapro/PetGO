import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";
import { requireAuth, requireCsrf } from "../middleware/auth";
import { getStorageComplianceInfo } from "../services/providers";
import {
  consentGrantSchema,
  emergencyContactSchema,
  handoverChecklistSchema,
  incidentReportSchema,
  privacyRequestSchema,
} from "../../shared/validators";

export const safetyRouter = Router();

// ---------------------------------------------------------------------------
// Emergency contacts
// ---------------------------------------------------------------------------

safetyRouter.get(
  "/safety/emergency-contacts",
  requireAuth,
  asyncHandler(async (req, res) => {
    const contacts = await prisma.emergencyContact.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
    });
    return res.json({ ok: true, data: { contacts } });
  })
);

safetyRouter.post(
  "/safety/emergency-contacts",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = emergencyContactSchema.parse(req.body);
    const userId = req.auth!.user.id;
    const contact = await prisma.$transaction(async (tx) => {
      if (input.isPrimary) {
        await tx.emergencyContact.updateMany({
          where: { userId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      return tx.emergencyContact.create({
        data: {
          userId,
          name: input.name,
          phone: input.phone,
          relation: input.relation || null,
          isPrimary: input.isPrimary,
        },
      });
    });
    return res.status(201).json({ ok: true, data: { contact } });
  })
);

safetyRouter.delete(
  "/safety/emergency-contacts/:id",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const existing = await prisma.emergencyContact.findUnique({
      where: { id: paramStr(req.params.id) },
    });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Favqulodda kontakt topilmadi.");
    if (existing.userId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }
    await prisma.emergencyContact.delete({ where: { id: existing.id } });
    return res.json({ ok: true, data: { deleted: true } });
  })
);

// ---------------------------------------------------------------------------
// User blocking
// ---------------------------------------------------------------------------

safetyRouter.get(
  "/safety/blocks",
  requireAuth,
  asyncHandler(async (req, res) => {
    const blocks = await prisma.userBlock.findMany({
      where: { blockerId: req.auth!.user.id },
      include: {
        blocked: { select: { id: true, fullName: true, avatarUrl: true, city: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ ok: true, data: { blocks } });
  })
);

safetyRouter.post(
  "/safety/blocks",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = z
      .object({
        blockedUserId: z.string().min(1),
        reason: z.string().trim().max(400).optional(),
      })
      .parse(req.body);

    if (input.blockedUserId === req.auth!.user.id) {
      throw new AppError(400, "SELF_BLOCK", "O'zingizni bloklay olmaysiz.");
    }
    const target = await prisma.user.findUnique({ where: { id: input.blockedUserId } });
    if (!target) throw new AppError(404, "USER_NOT_FOUND", "Foydalanuvchi topilmadi.");

    const block = await prisma.userBlock.upsert({
      where: {
        blockerId_blockedId: {
          blockerId: req.auth!.user.id,
          blockedId: target.id,
        },
      },
      update: { reason: input.reason || null },
      create: {
        blockerId: req.auth!.user.id,
        blockedId: target.id,
        reason: input.reason || null,
      },
    });
    return res.status(201).json({ ok: true, data: { block } });
  })
);

safetyRouter.delete(
  "/safety/blocks/:blockedUserId",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    await prisma.userBlock.deleteMany({
      where: {
        blockerId: req.auth!.user.id,
        blockedId: paramStr(req.params.blockedUserId),
      },
    });
    return res.json({ ok: true, data: { unblocked: true } });
  })
);

// ---------------------------------------------------------------------------
// Booking incident reports & emergency reporting
// ---------------------------------------------------------------------------

safetyRouter.get(
  "/safety/incidents",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.auth!.user.id;
    const incidents = await prisma.incidentReport.findMany({
      where: {
        OR: [
          { reporterId: userId },
          { booking: { OR: [{ ownerId: userId }, { sitterId: userId }] } },
        ],
      },
      include: {
        booking: { select: { id: true, bookingNumber: true, status: true } },
        reporter: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ ok: true, data: { incidents } });
  })
);

safetyRouter.get(
  "/safety/bookings/:bookingId/incidents",
  requireAuth,
  asyncHandler(async (req, res) => {
    const booking = await prisma.booking.findUnique({
      where: { id: paramStr(req.params.bookingId) },
    });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");
    const userId = req.auth!.user.id;
    const isAdmin = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth!.user.role);
    if (booking.ownerId !== userId && booking.sitterId !== userId && !isAdmin) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }

    const incidents = await prisma.incidentReport.findMany({
      where: { bookingId: booking.id },
      include: { reporter: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ ok: true, data: { incidents } });
  })
);

safetyRouter.post(
  "/safety/bookings/:bookingId/incidents",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = incidentReportSchema.parse(req.body);
    const booking = await prisma.booking.findUnique({
      where: { id: paramStr(req.params.bookingId) },
    });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");
    const userId = req.auth!.user.id;
    if (booking.ownerId !== userId && booking.sitterId !== userId) {
      throw new AppError(403, "FORBIDDEN", "Faqat bandlov ishtirokchilari hodisa qayd eta oladi.");
    }

    const incident = await prisma.$transaction(async (tx) => {
      const created = await tx.incidentReport.create({
        data: {
          bookingId: booking.id,
          reporterId: userId,
          kind: input.kind,
          severity: input.isEmergency ? "CRITICAL" : input.severity,
          isEmergency: input.isEmergency,
          description: input.description,
          status: "OPEN",
        },
        include: { reporter: { select: { id: true, fullName: true } } },
      });

      const otherUserId = userId === booking.ownerId ? booking.sitterId : booking.ownerId;
      await tx.notification.create({
        data: {
          userId: otherUserId,
          type: input.isEmergency ? "BOOKING_EMERGENCY" : "BOOKING_INCIDENT",
          title: input.isEmergency
            ? `FAVQULODDA HODISA (${booking.bookingNumber})`
            : `Bandlov bo'yicha hodisa qayd etildi (${booking.bookingNumber})`,
          body: input.description.slice(0, 180),
          linkUrl: `/bookings/${booking.id}`,
        },
      });

      return created;
    });

    return res.status(201).json({
      ok: true,
      data: {
        incident,
        disclaimerUz:
          "Eslatma: PetGO veterinariya klinikasi yoki shoshilinch qutqaruv xizmati emas. Hayvon hayotiga xavf tug'ilganda darhol veterinariya shifokoriga murojaat qiling.",
      },
    });
  })
);

// ---------------------------------------------------------------------------
// Pet handover checklists (check-in / check-out)
// ---------------------------------------------------------------------------

safetyRouter.get(
  "/safety/bookings/:bookingId/checklists",
  requireAuth,
  asyncHandler(async (req, res) => {
    const booking = await prisma.booking.findUnique({
      where: { id: paramStr(req.params.bookingId) },
    });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");
    const userId = req.auth!.user.id;
    const isAdmin = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth!.user.role);
    if (booking.ownerId !== userId && booking.sitterId !== userId && !isAdmin) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }
    const checklists = await prisma.handoverChecklist.findMany({
      where: { bookingId: booking.id },
      orderBy: { createdAt: "asc" },
    });
    return res.json({ ok: true, data: { checklists } });
  })
);

safetyRouter.put(
  "/safety/bookings/:bookingId/checklists",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = handoverChecklistSchema.parse(req.body);
    const booking = await prisma.booking.findUnique({
      where: { id: paramStr(req.params.bookingId) },
    });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");
    const userId = req.auth!.user.id;
    if (booking.ownerId !== userId && booking.sitterId !== userId) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }

    const checklist = await prisma.handoverChecklist.upsert({
      where: { bookingId_phase: { bookingId: booking.id, phase: input.phase } },
      update: {
        items: input.items,
        notes: input.notes || null,
        completedById: userId,
      },
      create: {
        bookingId: booking.id,
        phase: input.phase,
        items: input.items,
        notes: input.notes || null,
        completedById: userId,
      },
    });
    return res.json({ ok: true, data: { checklist } });
  })
);

// ---------------------------------------------------------------------------
// Personal data consents & privacy requests (O'RQ-547)
// ---------------------------------------------------------------------------

safetyRouter.get(
  "/privacy/compliance-info",
  asyncHandler(async (_req, res) => {
    return res.json({ ok: true, data: { compliance: getStorageComplianceInfo() } });
  })
);

safetyRouter.get(
  "/privacy/consents",
  requireAuth,
  asyncHandler(async (req, res) => {
    const consents = await prisma.userConsent.findMany({
      where: { userId: req.auth!.user.id },
      include: {
        documentVersion: { select: { id: true, versionNumber: true, title: true, status: true } },
      },
      orderBy: { grantedAt: "desc" },
    });
    return res.json({ ok: true, data: { consents } });
  })
);

safetyRouter.post(
  "/privacy/consents",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = consentGrantSchema.parse(req.body);
    const userId = req.auth!.user.id;

    // Look up latest version of personal_data_consent template
    const tpl = await prisma.contractTemplate.findUnique({
      where: { key: "personal_data_consent" },
      include: {
        versions: { orderBy: { versionNumber: "desc" }, take: 1 },
      },
    });
    const latestVer = tpl?.versions[0] || null;

    if (!input.granted) {
      // Withdraw any active consent for this purpose
      await prisma.userConsent.updateMany({
        where: { userId, purpose: input.purpose, withdrawnAt: null },
        data: { withdrawnAt: new Date() },
      });
      return res.json({ ok: true, data: { withdrawn: true, purpose: input.purpose } });
    }

    const consent = await prisma.userConsent.create({
      data: {
        userId,
        purpose: input.purpose,
        documentVersionId: input.documentVersionId || latestVer?.id || null,
        consentTextVersion: latestVer
          ? `v${latestVer.versionNumber}-${latestVer.status.toLowerCase()}`
          : "v1-draft",
        method: "EXPLICIT_CHECKBOX",
        ipAddress: req.ip || null,
      },
    });
    return res.status(201).json({ ok: true, data: { consent } });
  })
);

safetyRouter.post(
  "/privacy/consents/:id/withdraw",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const existing = await prisma.userConsent.findUnique({
      where: { id: paramStr(req.params.id) },
    });
    if (!existing) throw new AppError(404, "NOT_FOUND", "Rozilik yozuvi topilmadi.");
    if (existing.userId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }
    const updated = await prisma.userConsent.update({
      where: { id: existing.id },
      data: { withdrawnAt: new Date() },
    });
    return res.json({ ok: true, data: { consent: updated } });
  })
);

safetyRouter.get(
  "/privacy/requests",
  requireAuth,
  asyncHandler(async (req, res) => {
    const requests = await prisma.privacyRequest.findMany({
      where: { userId: req.auth!.user.id },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ ok: true, data: { requests } });
  })
);

safetyRouter.post(
  "/privacy/requests",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = privacyRequestSchema.parse(req.body);
    const pr = await prisma.privacyRequest.create({
      data: {
        userId: req.auth!.user.id,
        type: input.type,
        details: input.details || null,
        status: "OPEN",
      },
    });
    return res.status(201).json({ ok: true, data: { request: pr } });
  })
);
