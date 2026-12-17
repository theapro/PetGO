import crypto from "crypto";
import fs from "fs/promises";
import { Router } from "express";
import multer from "multer";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";
import { requireAuth, requireCsrf } from "../middleware/auth";
import {
  ensureStorageDirs,
  resolvePrivateStoragePath,
  resolvePublicUploadPath,
} from "../services/providers";

export const uploadsRouter = Router();

const uploadPublic = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function detectImageType(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

uploadsRouter.post(
  "/uploads/public",
  requireAuth,
  requireCsrf,
  uploadPublic.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError(400, "FILE_REQUIRED", "Rasm faylini tanlang.");
    }
    const detected = detectImageType(req.file.buffer);
    if (!detected) {
      throw new AppError(400, "INVALID_IMAGE", "Faqat haqiqiy JPG, PNG yoki WEBP rasm yuklash mumkin.");
    }

    await ensureStorageDirs();
    const filename = `petgo_${req.auth!.user.id.slice(-6)}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${detected.ext}`;
    await fs.writeFile(resolvePublicUploadPath(filename), req.file.buffer);

    return res.status(201).json({
      ok: true,
      data: {
        url: `/uploads/${filename}`,
        mimeType: detected.mime,
        sizeBytes: req.file.size,
      },
    });
  })
);

uploadsRouter.get(
  "/private-docs/:docId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const doc = await prisma.verificationDocument.findUnique({
      where: { id: paramStr(req.params.docId) },
    });
    if (!doc) throw new AppError(404, "DOCUMENT_NOT_FOUND", "Hujjat topilmadi.");

    const isAdmin = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth!.user.role);
    if (doc.uploadedById !== req.auth!.user.id && !isAdmin) {
      throw new AppError(403, "FORBIDDEN", "Shaxsiy hujjatni ko'rishga ruxsat yo'q.");
    }

    // Record restricted document access in audit log
    if (isAdmin) {
      await prisma.adminAuditLog.create({
        data: {
          actorId: req.auth!.user.id,
          actorRole: req.auth!.user.role,
          action: "PRIVATE_VERIFICATION_DOC_VIEWED",
          entityType: "VerificationDocument",
          entityId: doc.id,
          metadata: { verificationId: doc.verificationId, kind: doc.kind },
          ipAddress: req.ip || null,
        },
      });
    }

    const filePath = resolvePrivateStoragePath(doc.storageKey);
    res.setHeader("Content-Type", doc.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${doc.originalFilename}"`);
    res.setHeader("Cache-Control", "no-store");
    return res.sendFile(filePath);
  })
);
