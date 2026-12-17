import crypto from "crypto";
import fs from "fs/promises";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";
import { requireAuth, requireCsrf } from "../middleware/auth";
import {
  appendContractAudit,
  declineContract,
  expireOverdueContracts,
  generateBookingContractTx,
  recordContractAcceptance,
} from "../services/contracts";
import { sha256Hex } from "../services/legal-templates";
import { generateAndStoreContractPdf } from "../services/pdf";
import {
  dispatchContractOtp,
  getQualifiedSignatureAdapter,
  resolveContractPdfPath,
} from "../services/providers";

export const contractsRouter = Router();

// ---------------------------------------------------------------------------
// Public & user-facing legal documents (loaded from DB, never hardcoded in UI)
// ---------------------------------------------------------------------------

contractsRouter.get(
  "/legal/documents",
  asyncHandler(async (_req, res) => {
    const templates = await prisma.contractTemplate.findMany({
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
        },
      },
      orderBy: { key: "asc" },
    });

    const documents = templates.map((t) => {
      const published = t.versions.find((v) => v.status === "PUBLISHED") || null;
      const latestNonArchived = t.versions.find((v) => v.status !== "ARCHIVED") || t.versions[0] || null;
      const active = published || latestNonArchived;
      return {
        id: t.id,
        key: t.key,
        titleUz: t.titleUz,
        description: t.description,
        activeVersion: active
          ? {
              id: active.id,
              versionNumber: active.versionNumber,
              title: active.title,
              status: active.status,
              isDraft: active.status !== "PUBLISHED",
              publishedAt: active.publishedAt,
              updatedAt: active.updatedAt,
              contentHash: active.contentHash,
            }
          : null,
        totalVersions: t.versions.length,
      };
    });

    return res.json({ ok: true, data: { documents } });
  })
);

contractsRouter.get(
  "/legal/documents/:key",
  asyncHandler(async (req, res) => {
    const template = await prisma.contractTemplate.findUnique({
      where: { key: paramStr(req.params.key) },
      include: {
        versions: { orderBy: { versionNumber: "desc" } },
      },
    });
    if (!template) throw new AppError(404, "DOCUMENT_NOT_FOUND", "Huquqiy hujjat topilmadi.");

    const published = template.versions.find((v) => v.status === "PUBLISHED") || null;
    const active = published || template.versions.find((v) => v.status !== "ARCHIVED") || template.versions[0] || null;
    if (!active) throw new AppError(404, "VERSION_NOT_FOUND", "Hujjat versiyasi topilmadi.");

    return res.json({
      ok: true,
      data: {
        template: {
          id: template.id,
          key: template.key,
          titleUz: template.titleUz,
          description: template.description,
        },
        version: {
          id: active.id,
          versionNumber: active.versionNumber,
          title: active.title,
          body: active.body,
          status: active.status,
          isDraft: active.status !== "PUBLISHED",
          contentHash: active.contentHash,
          publishedAt: active.publishedAt,
          updatedAt: active.updatedAt,
        },
      },
    });
  })
);

// ---------------------------------------------------------------------------
// Booking electronic contracts
// ---------------------------------------------------------------------------

contractsRouter.get(
  "/contracts",
  requireAuth,
  asyncHandler(async (req, res) => {
    await expireOverdueContracts();
    const userId = req.auth!.user.id;
    const roleFilter = typeof req.query.role === "string" ? req.query.role : "all";

    const bookingFilter =
      roleFilter === "owner"
        ? { ownerId: userId }
        : roleFilter === "sitter"
        ? { sitterId: userId }
        : { OR: [{ ownerId: userId }, { sitterId: userId }] };

    const contracts = await prisma.bookingContract.findMany({
      where: { booking: bookingFilter },
      include: {
        booking: {
          select: {
            id: true,
            bookingNumber: true,
            status: true,
            startDate: true,
            endDate: true,
            ownerId: true,
            sitterId: true,
            owner: { select: { id: true, fullName: true } },
            sitter: { select: { id: true, fullName: true } },
            listing: { select: { id: true, title: true } },
          },
        },
        templateVersion: {
          select: { id: true, versionNumber: true, status: true, title: true },
        },
        acceptances: {
          include: { user: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ ok: true, data: { contracts } });
  })
);

contractsRouter.get(
  "/contracts/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = paramStr(req.params.id);
    await expireOverdueContracts(id);

    const contract = await prisma.bookingContract.findUnique({
      where: { id },
      include: {
        booking: {
          include: {
            owner: { select: { id: true, fullName: true, avatarUrl: true, phone: true, city: true, district: true } },
            sitter: { select: { id: true, fullName: true, avatarUrl: true, phone: true, city: true, district: true } },
            listing: { include: { category: true } },
            pets: { include: { pet: true } },
            priceBreakdown: true,
          },
        },
        templateVersion: { select: { id: true, versionNumber: true, status: true, title: true } },
        acceptances: {
          include: { user: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!contract) throw new AppError(404, "CONTRACT_NOT_FOUND", "Shartnoma topilmadi.");

    const userId = req.auth!.user.id;
    const isAdmin = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth!.user.role);
    if (contract.booking.ownerId !== userId && contract.booking.sitterId !== userId && !isAdmin) {
      throw new AppError(403, "FORBIDDEN", "Sizda ushbu shartnomani ko'rish huquqi yo'q.");
    }

    const auditLogs = await prisma.contractAuditLog.findMany({
      where: { contractId: contract.id },
      orderBy: { seq: "asc" },
    });

    const esignAdapter = getQualifiedSignatureAdapter();

    return res.json({
      ok: true,
      data: {
        contract,
        auditLogs,
        signatureOptions: {
          accountAcceptance: {
            enabled: true,
            legalNoticeUz:
              "Akkaunt orqali aniq elektron rozilik (O'RQ-792 bo'yicha elektron rozilik; malakali E-IMZO o'rnini avtomatik bosmaydi).",
          },
          phoneOtp: {
            enabled: true,
            provider: env.otpProvider,
            simulated: env.demoMode || env.otpProvider === "demo_mock",
          },
          qualifiedEsignature: {
            enabled: esignAdapter.isConfigured,
            providerName: esignAdapter.providerName,
            legalNoticeUz: esignAdapter.legalNoticeUz,
          },
        },
      },
    });
  })
);

contractsRouter.post(
  "/contracts/booking/:bookingId/regenerate",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const bookingId = paramStr(req.params.bookingId);
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 400) : undefined;

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");

    const userId = req.auth!.user.id;
    const isAdmin = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth!.user.role);
    if (booking.ownerId !== userId && booking.sitterId !== userId && !isAdmin) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }
    if (["DECLINED", "CANCELLED", "COMPLETED"].includes(booking.status)) {
      throw new AppError(400, "BOOKING_CLOSED", "Yakunlangan yoki bekor qilingan bandlov uchun yangi shartnoma yaratib bo'lmaydi.");
    }

    const newContract = await prisma.$transaction(async (tx) => {
      const generated = await generateBookingContractTx(tx, {
        bookingId: booking.id,
        actorId: userId,
        reason: reason || "Shartnoma yangi versiyasi yaratildi",
      });
      // If booking was CONFIRMED and terms materially changed, move back to CONTRACT_PENDING until re-signed
      if (booking.status === "CONFIRMED" || booking.status === "ACCEPTED") {
        await tx.booking.update({
          where: { id: booking.id },
          data: { status: "CONTRACT_PENDING" },
        });
        await tx.bookingStatusHistory.create({
          data: {
            bookingId: booking.id,
            fromStatus: booking.status,
            toStatus: "CONTRACT_PENDING",
            changedById: userId,
            reason: `Yangi shartnoma versiyasi (v${generated.versionNo}) tasdiqlashni talab qiladi`,
          },
        });
      }
      return generated;
    });

    return res.status(201).json({ ok: true, data: { contract: newContract } });
  })
);

contractsRouter.post(
  "/contracts/:id/otp/request",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const id = paramStr(req.params.id);
    await expireOverdueContracts(id);

    const contract = await prisma.bookingContract.findUnique({
      where: { id },
      include: { booking: true },
    });
    if (!contract) throw new AppError(404, "CONTRACT_NOT_FOUND", "Shartnoma topilmadi.");
    const userId = req.auth!.user.id;
    if (contract.booking.ownerId !== userId && contract.booking.sitterId !== userId) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }

    const phone = req.auth!.user.phone || "+998900000000";
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = sha256Hex(`${contract.id}:${userId}:${code}`);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.contractOtp.create({
      data: {
        userId,
        contractId: contract.id,
        codeHash,
        phone,
        expiresAt,
      },
    });

    const dispatch = await dispatchContractOtp({
      phone,
      code,
      contractNumber: contract.contractNumber,
      isDemo: req.auth!.user.isDemo,
    });

    return res.json({
      ok: true,
      data: {
        reference: dispatch.reference,
        provider: dispatch.provider,
        simulated: dispatch.simulated,
        expiresAt,
        ...(dispatch.simulated ? { demoCode: code } : {}),
      },
    });
  })
);

contractsRouter.post(
  "/contracts/:id/accept",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      confirmedRead: z.literal(true, {
        errorMap: () => ({
          message: "Davom etish uchun shartnomani o'qib chiqqaningizni va roziligingizni belgilang.",
        }),
      }),
      method: z.enum(["ACCOUNT_ACCEPTANCE", "PHONE_OTP", "QUALIFIED_ESIGNATURE"]).default("ACCOUNT_ACCEPTANCE"),
      otpCode: z.string().trim().max(12).optional(),
      pkcs7Payload: z.string().max(100000).optional(),
    });
    const input = schema.parse(req.body);
    const contractId = paramStr(req.params.id);
    const userId = req.auth!.user.id;

    let otpReference: string | null = null;

    if (input.method === "PHONE_OTP") {
      if (!input.otpCode) {
        throw new AppError(400, "OTP_REQUIRED", "Tasdiqlash uchun telefon OTP kodini kiriting.");
      }
      const latestOtp = await prisma.contractOtp.findFirst({
        where: { userId, contractId, consumedAt: null },
        orderBy: { createdAt: "desc" },
      });
      if (!latestOtp || latestOtp.expiresAt < new Date()) {
        throw new AppError(400, "OTP_EXPIRED", "OTP kodi muddati tugagan. Qayta yuboring.");
      }
      if (latestOtp.attempts >= 5) {
        throw new AppError(429, "OTP_LOCKED", "Juda ko'p noto'g'ri urinish. Yangi OTP so'rang.");
      }
      const expectedHash = sha256Hex(`${contractId}:${userId}:${input.otpCode}`);
      if (expectedHash !== latestOtp.codeHash) {
        await prisma.contractOtp.update({
          where: { id: latestOtp.id },
          data: { attempts: { increment: 1 } },
        });
        throw new AppError(400, "OTP_INVALID", "OTP kodi noto'g'ri.");
      }
      await prisma.contractOtp.update({
        where: { id: latestOtp.id },
        data: { consumedAt: new Date() },
      });
      otpReference = `OTP-${latestOtp.id.slice(-8).toUpperCase()}`;
    }

    if (input.method === "QUALIFIED_ESIGNATURE") {
      const adapter = getQualifiedSignatureAdapter();
      const contract = await prisma.bookingContract.findUnique({ where: { id: contractId } });
      if (!contract) throw new AppError(404, "CONTRACT_NOT_FOUND", "Shartnoma topilmadi.");
      const check = await adapter.verifySignature({
        documentHash: contract.documentHash,
        pkcs7Payload: input.pkcs7Payload || "",
      });
      if (!check.valid) {
        throw new AppError(400, "ESIGN_NOT_AVAILABLE", check.error || "E-IMZO tasdiqlanmadi.");
      }
    }

    const updated = await recordContractAcceptance({
      contractId,
      userId,
      method: input.method,
      otpReference,
      ipAddress: req.ip || null,
      userAgent: req.get("user-agent") || null,
    });

    return res.json({ ok: true, data: { contract: updated } });
  })
);

contractsRouter.post(
  "/contracts/:id/decline",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      reason: z.string().trim().min(3, "Rad etish sababini kiriting").max(500),
    });
    const { reason } = schema.parse(req.body);

    const updated = await declineContract({
      contractId: paramStr(req.params.id),
      userId: req.auth!.user.id,
      reason,
      ipAddress: req.ip || null,
      userAgent: req.get("user-agent") || null,
    });

    return res.json({ ok: true, data: { contract: updated } });
  })
);

contractsRouter.get(
  "/contracts/:id/pdf",
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = paramStr(req.params.id);
    const contract = await prisma.bookingContract.findUnique({
      where: { id },
      include: {
        booking: true,
        templateVersion: true,
        acceptances: {
          include: { user: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!contract) throw new AppError(404, "CONTRACT_NOT_FOUND", "Shartnoma topilmadi.");

    const userId = req.auth!.user.id;
    const isAdmin = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth!.user.role);
    if (contract.booking.ownerId !== userId && contract.booking.sitterId !== userId && !isAdmin) {
      throw new AppError(403, "FORBIDDEN", "Sizda ushbu shartnoma PDF faylini yuklab olish huquqi yo'q.");
    }

    let pdfBuffer: Buffer | null = null;
    if (contract.pdfStorageKey) {
      try {
        pdfBuffer = await fs.readFile(resolveContractPdfPath(contract.pdfStorageKey));
      } catch {
        pdfBuffer = null;
      }
    }

    if (!pdfBuffer) {
      const regenerated = await generateAndStoreContractPdf({
        contractId: contract.id,
        contractNumber: contract.contractNumber,
        versionNo: contract.versionNo,
        templateVersionNumber: contract.templateVersion.versionNumber,
        status: contract.status,
        isDraftTemplate: contract.isDraftTemplate,
        renderedText: contract.renderedText,
        documentHash: contract.documentHash,
        createdAt: contract.createdAt,
        expiresAt: contract.expiresAt,
        fullySignedAt: contract.fullySignedAt,
        acceptances: contract.acceptances.map((a) => ({
          role: a.role,
          userName: a.user.fullName,
          decision: a.decision,
          method: a.method,
          otpReference: a.otpReference,
          ipAddress: a.ipAddress,
          createdAt: a.createdAt,
        })),
      });
      await prisma.bookingContract.update({
        where: { id: contract.id },
        data: { pdfStorageKey: regenerated.storageKey, pdfHash: regenerated.pdfHash },
      });
      pdfBuffer = regenerated.buffer;
    }

    await prisma.$transaction(async (tx) => {
      await appendContractAudit(tx, {
        contractId: contract.id,
        bookingId: contract.bookingId,
        actorId: userId,
        event: "CONTRACT_PDF_DOWNLOADED",
        payload: { isAdmin, contractNumber: contract.contractNumber },
      });
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${contract.contractNumber}.pdf"`
    );
    res.setHeader("Cache-Control", "no-store");
    return res.send(pdfBuffer);
  })
);
