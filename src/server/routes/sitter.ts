import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";
import { requireAuth, requireCapability, requireCsrf } from "../middleware/auth";
import { ensureStorageDirs, resolvePrivateStoragePath } from "../services/providers";
import { listingInputSchema, sitterProfileInputSchema } from "../../shared/validators";

export const sitterRouter = Router();

const uploadPrivate = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function detectFileSignature(buf: Buffer): "image/jpeg" | "image/png" | "application/pdf" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString("ascii") === "%PDF") {
    return "application/pdf";
  }
  return null;
}

sitterRouter.get(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const profile = await prisma.sitterProfile.findUnique({
      where: { userId: req.auth!.user.id },
      include: {
        verification: {
          include: { documents: true },
        },
      },
    });
    return res.json({ ok: true, data: { sitterProfile: profile } });
  })
);

sitterRouter.put(
  "/profile",
  requireAuth,
  requireCsrf,
  requireCapability("SITTER"),
  asyncHandler(async (req, res) => {
    const input = sitterProfileInputSchema.parse(req.body);
    const userId = req.auth!.user.id;

    const profile = await prisma.sitterProfile.upsert({
      where: { userId },
      update: {
        headline: input.headline,
        bio: input.bio,
        yearsExperience: input.yearsExperience,
        city: input.city,
        district: input.district,
        serviceRadiusKm: input.serviceRadiusKm,
        homeType: input.homeType,
        hasYard: input.hasYard,
        hasOwnPets: input.hasOwnPets,
        acceptsPetTypes: input.acceptsPetTypes,
        acceptsPetSizes: input.acceptsPetSizes,
        houseRules: input.houseRules || null,
        referencesText: input.referencesText || null,
      },
      create: {
        userId,
        headline: input.headline,
        bio: input.bio,
        yearsExperience: input.yearsExperience,
        city: input.city,
        district: input.district,
        serviceRadiusKm: input.serviceRadiusKm,
        homeType: input.homeType,
        hasYard: input.hasYard,
        hasOwnPets: input.hasOwnPets,
        acceptsPetTypes: input.acceptsPetTypes,
        acceptsPetSizes: input.acceptsPetSizes,
        houseRules: input.houseRules || null,
        referencesText: input.referencesText || null,
      },
      include: { verification: true },
    });

    await prisma.userCapability.upsert({
      where: { userId_mode: { userId, mode: "SITTER" } },
      update: { onboardedAt: new Date() },
      create: { userId, mode: "SITTER", onboardedAt: new Date() },
    });

    return res.json({ ok: true, data: { sitterProfile: profile } });
  })
);

sitterRouter.get(
  "/verification",
  requireAuth,
  asyncHandler(async (req, res) => {
    const profile = await prisma.sitterProfile.findUnique({
      where: { userId: req.auth!.user.id },
      include: {
        verification: {
          include: { documents: true },
        },
      },
    });
    return res.json({ ok: true, data: { verification: profile?.verification || null } });
  })
);

sitterRouter.post(
  "/verification",
  requireAuth,
  requireCsrf,
  requireCapability("SITTER"),
  uploadPrivate.single("document"),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      legalFullName: z.string().trim().min(3).max(120),
      documentType: z.string().trim().min(2).max(60),
      documentNumberLast4: z.string().trim().min(4).max(12),
      documentKind: z.enum(["ID_FRONT", "ID_BACK", "SELFIE", "CERTIFICATE"]).optional().default("ID_FRONT"),
      selfieSubmitted: z.union([z.boolean(), z.string()]).transform((v) => v === true || v === "true"),
      addressConfirmed: z.union([z.boolean(), z.string()]).transform((v) => v === true || v === "true"),
    });

    const input = schema.parse(req.body);
    const profile = await prisma.sitterProfile.findUnique({
      where: { userId: req.auth!.user.id },
    });
    if (!profile) {
      throw new AppError(400, "SITTER_PROFILE_REQUIRED", "Avval sitter profilingizni yarating.");
    }

    let docMeta: {
      storageKey: string;
      originalFilename: string;
      mimeType: string;
      sizeBytes: number;
    } | null = null;

    if (req.file) {
      const detected = detectFileSignature(req.file.buffer);
      if (!detected) {
        throw new AppError(
          400,
          "INVALID_FILE_TYPE",
          "Faqat haqiqiy JPG, PNG yoki PDF hujjat yuklash mumkin."
        );
      }
      await ensureStorageDirs();
      const ext = detected === "image/png" ? "png" : detected === "application/pdf" ? "pdf" : "jpg";
      const storageKey = `verif_${profile.id}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;
      await fs.writeFile(resolvePrivateStoragePath(storageKey), req.file.buffer);
      docMeta = {
        storageKey,
        originalFilename: path.basename(req.file.originalname).slice(0, 120),
        mimeType: detected,
        sizeBytes: req.file.size,
      };
    }

    const masked = `***${input.documentNumberLast4.slice(-4)}`;
    const verification = await prisma.$transaction(async (tx) => {
      const verif = await tx.sitterVerification.upsert({
        where: { sitterProfileId: profile.id },
        update: {
          status: "PENDING",
          legalFullName: input.legalFullName,
          documentType: input.documentType,
          documentNumberMasked: masked,
          selfieSubmitted: input.selfieSubmitted,
          addressConfirmed: input.addressConfirmed,
          submittedAt: new Date(),
        },
        create: {
          sitterProfileId: profile.id,
          status: "PENDING",
          legalFullName: input.legalFullName,
          documentType: input.documentType,
          documentNumberMasked: masked,
          selfieSubmitted: input.selfieSubmitted,
          addressConfirmed: input.addressConfirmed,
          submittedAt: new Date(),
        },
      });

      if (docMeta) {
        await tx.verificationDocument.create({
          data: {
            verificationId: verif.id,
            kind: input.documentKind,
            storageKey: docMeta.storageKey,
            originalFilename: docMeta.originalFilename,
            mimeType: docMeta.mimeType,
            sizeBytes: docMeta.sizeBytes,
            uploadedById: req.auth!.user.id,
          },
        });
      }

      await tx.sitterProfile.update({
        where: { id: profile.id },
        data: { verificationStatus: "PENDING" },
      });

      return tx.sitterVerification.findUnique({
        where: { id: verif.id },
        include: { documents: true },
      });
    });

    return res.status(201).json({ ok: true, data: { verification } });
  })
);

// Listings management
sitterRouter.get(
  "/listings",
  requireAuth,
  asyncHandler(async (req, res) => {
    const profile = await prisma.sitterProfile.findUnique({
      where: { userId: req.auth!.user.id },
    });
    if (!profile) {
      return res.json({ ok: true, data: { listings: [] } });
    }

    const listings = await prisma.serviceListing.findMany({
      where: { sitterProfileId: profile.id, status: { not: "ARCHIVED" } },
      include: {
        category: true,
        photos: { orderBy: { sortOrder: "asc" } },
        availability: {
          where: { date: { gte: new Date(new Date().toISOString().slice(0, 10)) } },
          orderBy: { date: "asc" },
          take: 30,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ ok: true, data: { listings } });
  })
);

sitterRouter.post(
  "/listings",
  requireAuth,
  requireCsrf,
  requireCapability("SITTER"),
  asyncHandler(async (req, res) => {
    const profile = await prisma.sitterProfile.findUnique({
      where: { userId: req.auth!.user.id },
    });
    if (
      !profile ||
      !profile.headline ||
      !profile.bio ||
      !profile.district ||
      profile.acceptsPetTypes.length === 0
    ) {
      throw new AppError(
        400,
        "INCOMPLETE_SITTER_PROFILE",
        "E'lon joylashdan oldin sitter profilingizdagi barcha majburiy maydonlarni to'ldiring."
      );
    }

    const input = listingInputSchema.parse(req.body);
    const targetStatus = input.publishNow
      ? profile.verificationStatus === "VERIFIED"
        ? "PUBLISHED"
        : "PENDING_REVIEW"
      : "DRAFT";

    const defaultPhotoByCategory =
      input.categoryId === "cat_walking"
        ? "/images/listing-walking.jpg"
        : input.categoryId === "cat_daycare"
          ? "/images/listing-daycare.jpg"
          : input.categoryId === "cat_home_visit"
            ? "/images/listing-cats.jpg"
            : "/images/listing-boarding.jpg";

    const photoUrls =
      input.photoUrls && input.photoUrls.length > 0
        ? input.photoUrls
        : [defaultPhotoByCategory];

    const listing = await prisma.serviceListing.create({
      data: {
        sitterProfileId: profile.id,
        categoryId: input.categoryId,
        title: input.title,
        description: input.description,
        city: input.city,
        district: input.district,
        pricePerUnitUzs: input.pricePerUnitUzs,
        priceUnit: input.priceUnit,
        capacity: input.capacity,
        acceptedSpecies: input.acceptedSpecies,
        acceptedSizes: input.acceptedSizes,
        cancellationPolicy: input.cancellationPolicy,
        terms: input.terms || null,
        status: targetStatus,
        isDemo: req.auth!.user.isDemo,
        photos: {
          create: photoUrls.map((url, idx) => ({
            url,
            sortOrder: idx,
          })),
        },
      },
      include: { category: true, photos: true },
    });

    return res.status(201).json({ ok: true, data: { listing } });
  })
);

sitterRouter.patch(
  "/listings/:id",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const existing = await prisma.serviceListing.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { sitterProfile: true },
    });
    if (!existing) throw new AppError(404, "LISTING_NOT_FOUND", "E'lon topilmadi.");
    if (existing.sitterProfile.userId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Faqat o'zingizning e'loningizni tahrirlay olasiz.");
    }

    const statusSchema = z.enum(["DRAFT", "PUBLISHED", "PAUSED", "ARCHIVED", "PENDING_REVIEW"]).optional();
    const bodySchema = listingInputSchema.partial().extend({ status: statusSchema });
    const input = bodySchema.parse(req.body);

    let nextStatus = input.status;
    if (nextStatus === "PUBLISHED" && existing.sitterProfile.verificationStatus !== "VERIFIED") {
      nextStatus = "PENDING_REVIEW";
    }
    if (existing.status === "REJECTED" && nextStatus === "PUBLISHED") {
      nextStatus = "PENDING_REVIEW";
    }

    const updated = await prisma.serviceListing.update({
      where: { id: existing.id },
      data: {
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.district !== undefined ? { district: input.district } : {}),
        ...(input.pricePerUnitUzs !== undefined ? { pricePerUnitUzs: input.pricePerUnitUzs } : {}),
        ...(input.priceUnit !== undefined ? { priceUnit: input.priceUnit } : {}),
        ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
        ...(input.acceptedSpecies !== undefined ? { acceptedSpecies: input.acceptedSpecies } : {}),
        ...(input.acceptedSizes !== undefined ? { acceptedSizes: input.acceptedSizes } : {}),
        ...(input.cancellationPolicy !== undefined ? { cancellationPolicy: input.cancellationPolicy } : {}),
        ...(input.terms !== undefined ? { terms: input.terms } : {}),
        ...(nextStatus !== undefined ? { status: nextStatus } : {}),
      },
      include: { category: true, photos: true },
    });

    return res.json({ ok: true, data: { listing: updated } });
  })
);

sitterRouter.delete(
  "/listings/:id",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const existing = await prisma.serviceListing.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { sitterProfile: true },
    });
    if (!existing) throw new AppError(404, "LISTING_NOT_FOUND", "E'lon topilmadi.");
    if (existing.sitterProfile.userId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Faqat o'zingizning e'loningizni o'chira olasiz.");
    }

    const updated = await prisma.serviceListing.update({
      where: { id: existing.id },
      data: { status: "ARCHIVED" },
    });
    return res.json({ ok: true, data: { listing: updated } });
  })
);

sitterRouter.get(
  "/listings/:id/availability",
  requireAuth,
  asyncHandler(async (req, res) => {
    const listing = await prisma.serviceListing.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { sitterProfile: true },
    });
    if (!listing) throw new AppError(404, "LISTING_NOT_FOUND", "E'lon topilmadi.");
    if (listing.sitterProfile.userId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }

    const slots = await prisma.listingAvailability.findMany({
      where: { listingId: listing.id },
      orderBy: { date: "asc" },
    });
    return res.json({ ok: true, data: { availability: slots } });
  })
);

sitterRouter.put(
  "/listings/:id/availability",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const listing = await prisma.serviceListing.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { sitterProfile: true },
    });
    if (!listing) throw new AppError(404, "LISTING_NOT_FOUND", "E'lon topilmadi.");
    if (listing.sitterProfile.userId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }

    const schema = z.object({
      dates: z
        .array(
          z.object({
            date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            isAvailable: z.boolean(),
            note: z.string().max(160).optional().nullable(),
          })
        )
        .min(1)
        .max(60),
    });

    const { dates } = schema.parse(req.body);
    await prisma.$transaction(
      dates.map((d) => {
        const dt = new Date(`${d.date}T00:00:00.000Z`);
        return prisma.listingAvailability.upsert({
          where: { listingId_date: { listingId: listing.id, date: dt } },
          update: { isAvailable: d.isAvailable, note: d.note || null },
          create: { listingId: listing.id, date: dt, isAvailable: d.isAvailable, note: d.note || null },
        });
      })
    );

    const updated = await prisma.listingAvailability.findMany({
      where: { listingId: listing.id },
      orderBy: { date: "asc" },
    });

    return res.json({ ok: true, data: { availability: updated } });
  })
);

sitterRouter.get(
  "/earnings",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookings = await prisma.booking.findMany({
      where: { sitterId: req.auth!.user.id },
      include: {
        priceBreakdown: true,
        payment: true,
        listing: { select: { title: true } },
        owner: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    let completedNetUzs = 0;
    let pendingNetUzs = 0;
    let commissionPaidUzs = 0;

    for (const b of bookings) {
      if (!b.priceBreakdown) continue;
      if (b.status === "COMPLETED") {
        completedNetUzs += b.priceBreakdown.sitterPayoutUzs;
        commissionPaidUzs += b.priceBreakdown.platformCommissionUzs;
      } else if (["REQUESTED", "ACCEPTED", "IN_PROGRESS"].includes(b.status)) {
        pendingNetUzs += b.priceBreakdown.sitterPayoutUzs;
      }
    }

    return res.json({
      ok: true,
      data: {
        summary: {
          completedNetUzs,
          pendingNetUzs,
          commissionPaidUzs,
          isDemo: req.auth!.user.isDemo,
          currency: "UZS",
        },
        bookings,
      },
    });
  })
);
