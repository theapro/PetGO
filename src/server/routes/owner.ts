import { Router } from "express";
import type { PetSpecies, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";
import { assertDemoIsolation } from "../lib/security";
import { requireAuth, requireCapability, requireCsrf, sanitizeUser } from "../middleware/auth";
import {
  careRequestInputSchema,
  careResponseInputSchema,
  petInputSchema,
} from "../../shared/validators";

export const ownerRouter = Router();

ownerRouter.get(
  "/me/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.user.id },
      include: {
        ownerProfile: true,
        sitterProfile: {
          include: { verification: true },
        },
      },
    });
    if (!user) throw new AppError(404, "USER_NOT_FOUND", "Foydalanuvchi topilmadi.");
    return res.json({
      ok: true,
      data: {
        user: sanitizeUser(user),
        ownerProfile: user.ownerProfile,
        sitterProfile: user.sitterProfile,
      },
    });
  })
);

ownerRouter.patch(
  "/me/profile",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(100).optional(),
      city: z.string().trim().min(2).max(60).optional(),
      district: z.string().trim().max(60).optional().nullable(),
      avatarUrl: z.string().trim().max(500).optional().nullable(),
      language: z.enum(["uz", "ru", "en"]).optional(),
      bio: z.string().trim().max(1000).optional().nullable(),
      addressDistrict: z.string().trim().max(120).optional().nullable(),
      emergencyContactName: z.string().trim().max(100).optional().nullable(),
      emergencyContactPhone: z.string().trim().max(40).optional().nullable(),
      preferredCareNotes: z.string().trim().max(1000).optional().nullable(),
    });
    const input = schema.parse(req.body);
    const userId = req.auth!.user.id;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.district !== undefined ? { district: input.district } : {}),
        ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
        ...(input.language !== undefined ? { language: input.language } : {}),
      },
    });

    const ownerProfile = await prisma.ownerProfile.upsert({
      where: { userId },
      update: {
        bio: input.bio ?? undefined,
        addressDistrict: input.addressDistrict ?? undefined,
        emergencyContactName: input.emergencyContactName ?? undefined,
        emergencyContactPhone: input.emergencyContactPhone ?? undefined,
        preferredCareNotes: input.preferredCareNotes ?? undefined,
      },
      create: {
        userId,
        bio: input.bio || null,
        addressDistrict: input.addressDistrict || null,
        emergencyContactName: input.emergencyContactName || null,
        emergencyContactPhone: input.emergencyContactPhone || null,
        preferredCareNotes: input.preferredCareNotes || null,
      },
    });

    return res.json({
      ok: true,
      data: {
        user: sanitizeUser(updatedUser),
        ownerProfile,
      },
    });
  })
);

// Pets CRUD
ownerRouter.get(
  "/pets",
  requireAuth,
  asyncHandler(async (req, res) => {
    const includeArchived = req.query.includeArchived === "true";
    const pets = await prisma.pet.findMany({
      where: {
        ownerId: req.auth!.user.id,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ ok: true, data: { pets } });
  })
);

ownerRouter.post(
  "/pets",
  requireAuth,
  requireCsrf,
  requireCapability("OWNER"),
  asyncHandler(async (req, res) => {
    const input = petInputSchema.parse(req.body);
    const pet = await prisma.pet.create({
      data: {
        ownerId: req.auth!.user.id,
        name: input.name,
        species: input.species,
        breed: input.breed || null,
        ageMonths: input.ageMonths ?? null,
        size: input.size,
        weightKg: input.weightKg ?? null,
        photoUrl: input.photoUrl || null,
        temperament: input.temperament || null,
        feedingInstructions: input.feedingInstructions || null,
        healthNotes: input.healthNotes || null,
        medicationInstructions: input.medicationInstructions || null,
        allergies: input.allergies || null,
        vaccinations: input.vaccinations || null,
        behaviorRisks: input.behaviorRisks || null,
        emergencyVetName: input.emergencyVetName || null,
        emergencyVetPhone: input.emergencyVetPhone || null,
      },
    });
    await prisma.userCapability.upsert({
      where: { userId_mode: { userId: req.auth!.user.id, mode: "OWNER" } },
      update: { onboardedAt: new Date() },
      create: { userId: req.auth!.user.id, mode: "OWNER", onboardedAt: new Date() },
    });
    return res.status(201).json({ ok: true, data: { pet } });
  })
);

ownerRouter.patch(
  "/pets/:id",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const existing = await prisma.pet.findUnique({ where: { id: paramStr(req.params.id) } });
    if (!existing) throw new AppError(404, "PET_NOT_FOUND", "Hayvon profili topilmadi.");
    if (existing.ownerId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Boshqa foydalanuvchining hayvonini tahrirlash mumkin emas.");
    }

    const input = petInputSchema.partial().parse(req.body);
    const pet = await prisma.pet.update({
      where: { id: existing.id },
      data: input,
    });
    return res.json({ ok: true, data: { pet } });
  })
);

ownerRouter.delete(
  "/pets/:id",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const existing = await prisma.pet.findUnique({ where: { id: paramStr(req.params.id) } });
    if (!existing) throw new AppError(404, "PET_NOT_FOUND", "Hayvon profili topilmadi.");
    if (existing.ownerId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Boshqa foydalanuvchining hayvonini o'chirish mumkin emas.");
    }

    const pet = await prisma.pet.update({
      where: { id: existing.id },
      data: { isArchived: true },
    });
    return res.json({ ok: true, data: { pet } });
  })
);

// Favorites
ownerRouter.get(
  "/favorites",
  requireAuth,
  asyncHandler(async (req, res) => {
    const favorites = await prisma.favorite.findMany({
      where: { userId: req.auth!.user.id },
      include: {
        sitterProfile: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                district: true,
                isDemo: true,
              },
            },
            listings: {
              where: { status: "PUBLISHED" },
              take: 2,
              include: { category: true, photos: { take: 1 } },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ ok: true, data: { favorites } });
  })
);

ownerRouter.post(
  "/favorites/:sitterProfileId",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const sitterProfile = await prisma.sitterProfile.findUnique({
      where: { id: paramStr(req.params.sitterProfileId) },
      include: { user: { select: { isDemo: true } } },
    });
    if (!sitterProfile) throw new AppError(404, "SITTER_NOT_FOUND", "Sitter topilmadi.");

    assertDemoIsolation(req.auth!.user.isDemo, sitterProfile.user.isDemo, "sitter");

    const favorite = await prisma.favorite.upsert({
      where: {
        userId_sitterProfileId: {
          userId: req.auth!.user.id,
          sitterProfileId: sitterProfile.id,
        },
      },
      update: {},
      create: {
        userId: req.auth!.user.id,
        sitterProfileId: sitterProfile.id,
      },
    });
    return res.status(201).json({ ok: true, data: { favorite } });
  })
);

ownerRouter.delete(
  "/favorites/:sitterProfileId",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    await prisma.favorite.deleteMany({
      where: {
        userId: req.auth!.user.id,
        sitterProfileId: paramStr(req.params.sitterProfileId),
      },
    });
    return res.json({ ok: true, data: { removed: true } });
  })
);

// Owner Care Requests (OLX-like request board)
ownerRouter.get(
  "/care-requests",
  asyncHandler(async (req, res) => {
    const city = typeof req.query.city === "string" ? req.query.city.trim() : "";
    const district = typeof req.query.district === "string" ? req.query.district.trim() : "";
    const species = typeof req.query.species === "string" ? req.query.species.trim() : "";
    const categoryId = typeof req.query.categoryId === "string" ? req.query.categoryId.trim() : "";
    const mine = req.query.mine === "true";

    const where: Prisma.OwnerCareRequestWhereInput = {};
    if (mine) {
      if (!req.auth) throw new AppError(401, "UNAUTHORIZED", "Tizimga kiring.");
      where.ownerId = req.auth.user.id;
    } else {
      where.status = { in: ["OPEN", "IN_DISCUSSION"] };
    }

    if (city) where.city = { contains: city, mode: "insensitive" };
    if (district) where.district = { contains: district, mode: "insensitive" };
    if (categoryId) where.categoryId = categoryId;
    if (species && ["DOG", "CAT", "BIRD", "RABBIT", "OTHER"].includes(species)) {
      where.species = species as PetSpecies;
    }

    const requests = await prisma.ownerCareRequest.findMany({
      where,
      include: {
        category: true,
        owner: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            district: true,
            isDemo: true,
          },
        },
        responses: {
          include: {
            sitter: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                district: true,
                sitterProfile: {
                  select: {
                    id: true,
                    verificationStatus: true,
                    averageRating: true,
                    yearsExperience: true,
                  },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ ok: true, data: { requests } });
  })
);

ownerRouter.get(
  "/care-requests/:id",
  asyncHandler(async (req, res) => {
    const request = await prisma.ownerCareRequest.findUnique({
      where: { id: paramStr(req.params.id) },
      include: {
        category: true,
        owner: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            district: true,
            isDemo: true,
          },
        },
        responses: {
          include: {
            sitter: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                district: true,
                sitterProfile: {
                  select: {
                    id: true,
                    verificationStatus: true,
                    averageRating: true,
                    yearsExperience: true,
                  },
                },
              },
            },
            listing: {
              select: { id: true, title: true, pricePerUnitUzs: true, priceUnit: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    if (!request) throw new AppError(404, "CARE_REQUEST_NOT_FOUND", "So'rov topilmadi.");
    return res.json({ ok: true, data: { request } });
  })
);

ownerRouter.post(
  "/care-requests",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = careRequestInputSchema.parse(req.body);
    if (input.endDate < input.startDate) {
      throw new AppError(400, "INVALID_DATE_RANGE", "Tugash sanasi boshlanish sanasidan oldin bo'lishi mumkin emas.");
    }

    const ownedPets = await prisma.pet.findMany({
      where: { id: { in: input.petIds }, ownerId: req.auth!.user.id, isArchived: false },
    });
    if (ownedPets.length !== input.petIds.length) {
      throw new AppError(403, "INVALID_PETS", "Faqat o'zingizning faol uy hayvonlaringizni tanlashingiz mumkin.");
    }

    const created = await prisma.ownerCareRequest.create({
      data: {
        ownerId: req.auth!.user.id,
        categoryId: input.categoryId,
        title: input.title,
        description: input.description,
        petIds: input.petIds,
        species: input.species,
        city: input.city,
        district: input.district,
        startDate: new Date(`${input.startDate}T00:00:00.000Z`),
        endDate: new Date(`${input.endDate}T00:00:00.000Z`),
        budgetUzs: input.budgetUzs ?? null,
        status: "OPEN",
        isDemo: req.auth!.user.isDemo,
      },
      include: {
        category: true,
        owner: {
          select: { id: true, fullName: true, avatarUrl: true, city: true, district: true, isDemo: true },
        },
      },
    });

    return res.status(201).json({ ok: true, data: { request: created } });
  })
);

ownerRouter.patch(
  "/care-requests/:id",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const existing = await prisma.ownerCareRequest.findUnique({ where: { id: paramStr(req.params.id) } });
    if (!existing) throw new AppError(404, "CARE_REQUEST_NOT_FOUND", "So'rov topilmadi.");
    if (existing.ownerId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Faqat so'rov egasi o'zgartira oladi.");
    }

    const schema = z.object({
      status: z.enum(["OPEN", "IN_DISCUSSION", "FILLED", "CANCELLED"]).optional(),
      title: z.string().trim().min(5).max(140).optional(),
      description: z.string().trim().min(15).max(2500).optional(),
      budgetUzs: z.coerce.number().int().min(10000).max(50000000).optional().nullable(),
    });
    const input = schema.parse(req.body);
    const updated = await prisma.ownerCareRequest.update({
      where: { id: existing.id },
      data: input,
    });
    return res.json({ ok: true, data: { request: updated } });
  })
);

ownerRouter.post(
  "/care-requests/:id/responses",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const request = await prisma.ownerCareRequest.findUnique({
      where: { id: paramStr(req.params.id) },
    });
    if (!request) throw new AppError(404, "CARE_REQUEST_NOT_FOUND", "So'rov topilmadi.");
    if (request.ownerId === req.auth!.user.id) {
      throw new AppError(400, "SELF_RESPONSE", "O'zingizning so'rovingizga taklif yubora olmaysiz.");
    }
    if (!["OPEN", "IN_DISCUSSION"].includes(request.status)) {
      throw new AppError(400, "REQUEST_CLOSED", "Bu so'rovga taklif qabul qilish yopilgan.");
    }

    assertDemoIsolation(req.auth!.user.isDemo, request.isDemo, "parvarish so'rovi");

    const sitterProfile = await prisma.sitterProfile.findUnique({
      where: { userId: req.auth!.user.id },
    });
    if (!sitterProfile || !sitterProfile.headline || !sitterProfile.bio) {
      throw new AppError(
        400,
        "SITTER_PROFILE_REQUIRED",
        "So'rovga javob berish uchun avval sitter profilingizni to'ldiring."
      );
    }

    const input = careResponseInputSchema.parse(req.body);

    const response = await prisma.$transaction(async (tx) => {
      const resp = await tx.careRequestResponse.upsert({
        where: {
          requestId_sitterId: {
            requestId: request.id,
            sitterId: req.auth!.user.id,
          },
        },
        update: {
          listingId: input.listingId || null,
          proposedPriceUzs: input.proposedPriceUzs,
          message: input.message,
        },
        create: {
          requestId: request.id,
          sitterId: req.auth!.user.id,
          listingId: input.listingId || null,
          proposedPriceUzs: input.proposedPriceUzs,
          message: input.message,
        },
      });

      if (request.status === "OPEN") {
        await tx.ownerCareRequest.update({
          where: { id: request.id },
          data: { status: "IN_DISCUSSION" },
        });
      }

      // Create or reuse in-app conversation so private contact info stays inside PetGO
      let convo = await tx.conversation.findFirst({
        where: {
          careRequestId: request.id,
          participants: { some: { userId: req.auth!.user.id } },
        },
      });
      if (!convo) {
        convo = await tx.conversation.create({
          data: {
            careRequestId: request.id,
            subject: `So'rov: ${request.title}`,
            isDemo: request.isDemo,
            participants: {
              create: [{ userId: request.ownerId }, { userId: req.auth!.user.id }],
            },
          },
        });
      }

      await tx.message.create({
        data: {
          conversationId: convo.id,
          senderId: req.auth!.user.id,
          body: `Taklif (${input.proposedPriceUzs.toLocaleString("ru-RU")} so'm): ${input.message}`,
        },
      });

      await tx.notification.create({
        data: {
          userId: request.ownerId,
          type: "CARE_REQUEST_RESPONSE",
          title: "Parvarish so'rovingizga yangi taklif",
          body: `${req.auth!.user.fullName} "${request.title}" so'roviga javob qoldirdi.`,
          linkUrl: "/requests",
        },
      });

      return resp;
    });

    return res.status(201).json({ ok: true, data: { response } });
  })
);

ownerRouter.patch(
  "/care-requests/:id/responses/:responseId",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const request = await prisma.ownerCareRequest.findUnique({ where: { id: paramStr(req.params.id) } });
    if (!request) throw new AppError(404, "CARE_REQUEST_NOT_FOUND", "So'rov topilmadi.");
    if (request.ownerId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Faqat so'rov egasi taklif holatini o'zgartira oladi.");
    }

    const schema = z.object({
      status: z.enum(["SHORTLISTED", "DECLINED", "ACCEPTED"]),
    });
    const { status } = schema.parse(req.body);

    const updated = await prisma.careRequestResponse.update({
      where: { id: paramStr(req.params.responseId) },
      data: { status },
    });

    if (status === "ACCEPTED") {
      await prisma.ownerCareRequest.update({
        where: { id: request.id },
        data: { status: "FILLED" },
      });
    }

    await prisma.notification.create({
      data: {
        userId: updated.sitterId,
        type: "CARE_RESPONSE_UPDATED",
        title: "Taklifingiz holati yangilandi",
        body: `"${request.title}" so'rovidagi taklifingiz holati: ${status}.`,
        linkUrl: "/requests",
      },
    });

    return res.json({ ok: true, data: { response: updated } });
  })
);


// My reviews (authored as owner + received as sitter)
ownerRouter.get(
  "/me/reviews",
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.auth!.user.id;
    const [authored, received] = await Promise.all([
      prisma.review.findMany({
        where: { authorId: userId },
        include: {
          targetSitter: { select: { id: true, fullName: true, avatarUrl: true } },
          booking: { select: { id: true, bookingNumber: true, listing: { select: { title: true } } } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.review.findMany({
        where: { targetSitterId: userId, status: "VISIBLE" },
        include: {
          author: { select: { id: true, fullName: true, avatarUrl: true } },
          booking: { select: { id: true, bookingNumber: true, listing: { select: { title: true } } } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return res.json({ ok: true, data: { authored, received } });
  })
);

// Active sessions management
ownerRouter.get(
  "/me/sessions",
  requireAuth,
  asyncHandler(async (req, res) => {
    const sessions = await prisma.session.findMany({
      where: {
        userId: req.auth!.user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json({
      ok: true,
      data: {
        currentSessionId: req.auth!.session.id,
        sessions,
      },
    });
  })
);

ownerRouter.delete(
  "/me/sessions/:id",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const targetId = paramStr(req.params.id);
    if (targetId === req.auth!.session.id) {
      throw new AppError(400, "CURRENT_SESSION", "Joriy sessiyani tugatish uchun 'Chiqish' tugmasidan foydalaning.");
    }
    const existing = await prisma.session.findUnique({ where: { id: targetId } });
    if (!existing || existing.userId !== req.auth!.user.id) {
      throw new AppError(404, "SESSION_NOT_FOUND", "Sessiya topilmadi.");
    }
    await prisma.session.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
    return res.json({ ok: true, data: { revoked: true } });
  })
);
