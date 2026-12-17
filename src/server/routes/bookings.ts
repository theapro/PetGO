import { Router } from "express";
import type { BookingStatus } from "@prisma/client";
import { z } from "zod";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";
import { assertDemoIsolation } from "../lib/security";
import { requireAuth, requireCapability, requireCsrf } from "../middleware/auth";
import { appendContractAudit, expireOverdueContracts, generateBookingContractTx } from "../services/contracts";
import { getPaymentProvider } from "../services/providers";
import { ADDON_CATALOG, BOOKING_TRANSITIONS } from "../../shared/constants";
import { diffDaysInclusive } from "../../shared/format";
import { bookingCreateSchema, reviewCreateSchema } from "../../shared/validators";

export const bookingsRouter = Router();

function generateBookingNumber(): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ts = Date.now().toString().slice(-4);
  return `PG-${new Date().getUTCFullYear()}-${ts}${rand}`;
}

bookingsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const roleFilter = typeof req.query.role === "string" ? req.query.role : "all";
    const statusFilter = typeof req.query.status === "string" ? req.query.status : "";
    const userId = req.auth!.user.id;

    const where =
      roleFilter === "owner"
        ? { ownerId: userId }
        : roleFilter === "sitter"
        ? { sitterId: userId }
        : { OR: [{ ownerId: userId }, { sitterId: userId }] };

    const bookings = await prisma.booking.findMany({
      where: {
        ...where,
        ...(statusFilter ? { status: statusFilter as BookingStatus } : {}),
      },
      include: {
        listing: {
          include: {
            category: true,
            photos: { take: 1, orderBy: { sortOrder: "asc" } },
          },
        },
        owner: { select: { id: true, fullName: true, avatarUrl: true, city: true, district: true } },
        sitter: { select: { id: true, fullName: true, avatarUrl: true, city: true, district: true } },
        pets: { include: { pet: true } },
        priceBreakdown: true,
        payment: true,
        review: true,
        insurancePackage: true,
        contracts: {
          orderBy: { versionNo: "desc" },
          take: 1,
          select: {
            id: true,
            contractNumber: true,
            versionNo: true,
            status: true,
            isDraftTemplate: true,
            expiresAt: true,
            fullySignedAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ ok: true, data: { bookings } });
  })
);

bookingsRouter.get(
  "/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookingId = paramStr(req.params.id);
    await expireOverdueContracts();

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        listing: {
          include: {
            category: true,
            photos: { orderBy: { sortOrder: "asc" } },
          },
        },
        owner: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            district: true,
            phone: true,
            emergencyContacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
          },
        },
        sitter: {
          select: { id: true, fullName: true, avatarUrl: true, city: true, district: true, phone: true },
        },
        pets: { include: { pet: true } },
        priceBreakdown: true,
        statusHistory: {
          include: { changedBy: { select: { id: true, fullName: true, role: true } } },
          orderBy: { createdAt: "asc" },
        },
        payment: { include: { events: { orderBy: { createdAt: "desc" } } } },
        review: true,
        insurancePackage: true,
        conversations: { select: { id: true } },
        contracts: {
          orderBy: { versionNo: "desc" },
          include: {
            templateVersion: { select: { id: true, versionNumber: true, status: true, title: true } },
            acceptances: {
              include: { user: { select: { id: true, fullName: true } } },
              orderBy: { createdAt: "asc" },
            },
          },
        },
        incidents: {
          include: { reporter: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "desc" },
        },
        checklists: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");

    const userId = req.auth!.user.id;
    const isAdmin = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth!.user.role);
    if (booking.ownerId !== userId && booking.sitterId !== userId && !isAdmin) {
      throw new AppError(403, "FORBIDDEN", "Sizda bu bandlovni ko'rish huquqi yo'q.");
    }

    // Time-limited & need-to-know sensitive disclosure for sitter
    let sensitiveAccessRestricted = false;
    if (booking.sitterId === userId && !isAdmin) {
      const completedAgeDays =
        booking.status === "COMPLETED"
          ? (Date.now() - booking.updatedAt.getTime()) / (86400 * 1000)
          : 0;
      const shouldMask =
        booking.status === "DECLINED" ||
        booking.status === "CANCELLED" ||
        (booking.status === "COMPLETED" && completedAgeDays > 14);

      if (shouldMask) {
        sensitiveAccessRestricted = true;
        booking.owner.phone = null;
        booking.owner.emergencyContacts = [];
        for (const bp of booking.pets) {
          bp.pet.healthNotes = null;
          bp.pet.medicationInstructions = null;
          bp.pet.allergies = null;
          bp.pet.emergencyVetPhone = null;
        }
      } else {
        await prisma.sensitiveAccessLog.create({
          data: {
            userId,
            bookingId: booking.id,
            scope: "BOOKING_PET_MEDICAL_AND_CONTACTS",
          },
        });
      }
    }

    return res.json({ ok: true, data: { booking, sensitiveAccessRestricted } });
  })
);

bookingsRouter.post(
  "/",
  requireAuth,
  requireCsrf,
  requireCapability("OWNER"),
  asyncHandler(async (req, res) => {
    const input = bookingCreateSchema.parse(req.body);
    if (input.endDate < input.startDate) {
      throw new AppError(400, "INVALID_DATE_RANGE", "Tugash sanasi boshlanish sanasidan oldin bo'lishi mumkin emas.");
    }

    const startDate = new Date(`${input.startDate}T00:00:00.000Z`);
    const endDate = new Date(`${input.endDate}T00:00:00.000Z`);
    const todayIso = new Date().toISOString().slice(0, 10);
    if (input.startDate < todayIso) {
      throw new AppError(400, "PAST_DATE", "O'tgan sanaga bandlov yaratib bo'lmaydi.");
    }

    const ownerId = req.auth!.user.id;
    const paymentProvider = getPaymentProvider();

    const createdBooking = await prisma.$transaction(async (tx) => {
      // Lock the listing row to eliminate overlapping booking race conditions
      await tx.$queryRaw`SELECT id FROM "ServiceListing" WHERE id = ${input.listingId} FOR UPDATE`;

      const listing = await tx.serviceListing.findUnique({
        where: { id: input.listingId },
        include: {
          sitterProfile: {
            include: { user: true },
          },
        },
      });

      if (!listing || listing.status !== "PUBLISHED") {
        throw new AppError(404, "LISTING_UNAVAILABLE", "Xizmat e'loni bandlov uchun mavjud emas.");
      }

      if (listing.sitterProfile.userId === ownerId) {
        throw new AppError(400, "SELF_BOOKING", "O'zingizning e'loningizni band qila olmaysiz.");
      }

      assertDemoIsolation(req.auth!.user.isDemo, listing.isDemo, "xizmat e'loni");

      const blocked = await tx.userBlock.findFirst({
        where: {
          OR: [
            { blockerId: ownerId, blockedId: listing.sitterProfile.userId },
            { blockerId: listing.sitterProfile.userId, blockedId: ownerId },
          ],
        },
      });
      if (blocked) {
        throw new AppError(403, "USER_BLOCKED", "Ushbu sitter bilan bandlov yaratib bo'lmaydi (bloklangan).");
      }

      const pets = await tx.pet.findMany({
        where: {
          id: { in: input.petIds },
          ownerId,
          isArchived: false,
        },
      });
      if (pets.length !== input.petIds.length) {
        throw new AppError(403, "INVALID_PETS", "Tanlangan hayvonlar sizga tegishli emas yoki arxivlangan.");
      }

      for (const pet of pets) {
        if (!listing.acceptedSpecies.includes(pet.species)) {
          throw new AppError(
            400,
            "SPECIES_NOT_ACCEPTED",
            `${pet.name} (${pet.species}) ushbu sitter xizmati uchun mos kelmaydi.`
          );
        }
        if (!listing.acceptedSizes.includes(pet.size)) {
          throw new AppError(
            400,
            "SIZE_NOT_ACCEPTED",
            `${pet.name} (${pet.size}) o'lchami ushbu e'lon tomonidan qabul qilinmaydi.`
          );
        }
      }

      const blockedDays = await tx.listingAvailability.findMany({
        where: {
          listingId: listing.id,
          date: { gte: startDate, lte: endDate },
          isAvailable: false,
        },
      });
      if (blockedDays.length > 0) {
        throw new AppError(
          409,
          "DATE_BLOCKED",
          `Tanlangan sanalardan biri (${blockedDays[0].date.toISOString().slice(0, 10)}) sitter tomonidan band qilingan.`
        );
      }

      const overlappingBookings = await tx.booking.count({
        where: {
          listingId: listing.id,
          status: { in: ["REQUESTED", "ACCEPTED", "CONTRACT_PENDING", "CONFIRMED", "IN_PROGRESS"] },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
      });
      if (overlappingBookings >= listing.capacity) {
        throw new AppError(
          409,
          "BOOKING_CONFLICT",
          "Ushbu sanalarda sitterning bo'sh o'rinlari band. Boshqa sana yoki sitterni tanlang."
        );
      }

      // Server-side price & commission calculation (never trust client totals)
      const unitsCount = diffDaysInclusive(input.startDate, input.endDate);
      const petMultiplier = Math.max(1, pets.length);
      const subtotalUzs = listing.pricePerUnitUzs * unitsCount * petMultiplier;

      const selectedAddOns = ADDON_CATALOG.filter((a) => input.selectedAddOnIds.includes(a.id));
      const addOnsUzs = selectedAddOns.reduce((sum, a) => sum + a.priceUzs, 0);

      let insurancePkg = null;
      let insuranceUzs = 0;
      if (input.insurancePackageId) {
        insurancePkg = await tx.insurancePackage.findUnique({
          where: { id: input.insurancePackageId },
        });
        if (!insurancePkg || !insurancePkg.isActive) {
          throw new AppError(400, "INVALID_INSURANCE", "Tanlangan sug'urta paketi topilmadi.");
        }
        insuranceUzs = insurancePkg.priceUzs;
      }

      const commission = await tx.commissionSetting.findFirst({
        where: { isActive: true },
        orderBy: { effectiveFrom: "desc" },
      });
      const ownerFeeRateBps = commission?.ownerFeeBps ?? 500;
      const sitterCommissionRateBps = commission?.sitterCommissionBps ?? 1200;

      const serviceBase = subtotalUzs + addOnsUzs;
      const ownerServiceFeeUzs = Math.round((serviceBase * ownerFeeRateBps) / 10000);
      const platformCommissionUzs = Math.round((serviceBase * sitterCommissionRateBps) / 10000);
      const sitterPayoutUzs = serviceBase - platformCommissionUzs;
      const totalPayableUzs = serviceBase + insuranceUzs + ownerServiceFeeUzs;

      const bookingNumber = generateBookingNumber();
      const isDemo = req.auth!.user.isDemo || listing.isDemo;

      const booking = await tx.booking.create({
        data: {
          bookingNumber,
          ownerId,
          sitterId: listing.sitterProfile.userId,
          listingId: listing.id,
          careRequestId: input.careRequestId || null,
          startDate,
          endDate,
          unitsCount,
          handoverType: input.handoverType,
          handoverAddress: input.handoverAddress || null,
          specialInstructions: input.specialInstructions || null,
          selectedAddOns: selectedAddOns.map((a) => ({ id: a.id, label: a.label, priceUzs: a.priceUzs })),
          status: "REQUESTED",
          insurancePackageId: insurancePkg?.id || null,
          insuranceSimulated: true,
          isDemo,
          pets: {
            create: pets.map((p) => ({ petId: p.id })),
          },
          priceBreakdown: {
            create: {
              currency: "UZS",
              unitPriceUzs: listing.pricePerUnitUzs,
              unitsCount: unitsCount * petMultiplier,
              subtotalUzs,
              addOnsUzs,
              insuranceUzs,
              ownerFeeRateBps,
              sitterCommissionRateBps,
              ownerServiceFeeUzs,
              platformCommissionUzs,
              sitterPayoutUzs,
              totalPayableUzs,
              cancellationPolicySnapshot: listing.cancellationPolicy,
              isDemoTransaction: isDemo || env.demoMode,
            },
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "REQUESTED",
              changedById: ownerId,
              reason: "Bandlov so'rovi yaratildi",
            },
          },
        },
        include: {
          priceBreakdown: true,
          pets: { include: { pet: true } },
          listing: { include: { category: true } },
        },
      });

      const payResult = await paymentProvider.authorizeOrPayDemo({
        bookingNumber,
        amountUzs: totalPayableUzs,
        isDemo,
      });

      const payment = await tx.payment.create({
        data: {
          bookingId: booking.id,
          userId: ownerId,
          provider: payResult.provider,
          status: "AUTHORIZED",
          amountUzs: totalPayableUzs,
          currency: "UZS",
          externalReference: payResult.externalReference,
          isDemo: payResult.isDemo,
        },
      });

      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id,
          eventType: "AUTHORIZED_DEMO",
          payload: {
            notice: payResult.noticeUz,
            amountUzs: totalPayableUzs,
          },
        },
      });

      const convo = await tx.conversation.create({
        data: {
          bookingId: booking.id,
          subject: `${bookingNumber} — ${listing.title}`,
          isDemo,
          participants: {
            create: [{ userId: ownerId }, { userId: listing.sitterProfile.userId }],
          },
        },
      });

      await tx.message.create({
        data: {
          conversationId: convo.id,
          senderId: ownerId,
          isSystem: true,
          body: `Yangi bandlov so'rovi (${bookingNumber}) yaratildi: ${input.startDate} — ${input.endDate}.`,
        },
      });

      await tx.notification.create({
        data: {
          userId: listing.sitterProfile.userId,
          type: "BOOKING_REQUESTED",
          title: `Yangi bandlov so'rovi (${bookingNumber})`,
          body: `${req.auth!.user.fullName} ${pets.map((p) => p.name).join(", ")} uchun bandlov yubordi.`,
          linkUrl: `/bookings/${booking.id}`,
        },
      });

      return booking;
    });

    return res.status(201).json({ ok: true, data: { booking: createdBooking } });
  })
);

bookingsRouter.post(
  "/:id/transition",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const schema = z.object({
      toStatus: z.enum([
        "ACCEPTED",
        "CONTRACT_PENDING",
        "CONFIRMED",
        "DECLINED",
        "CANCELLED",
        "IN_PROGRESS",
        "COMPLETED",
        "DISPUTED",
      ]),
      reason: z.string().trim().max(500).optional(),
    });
    const { toStatus, reason } = schema.parse(req.body);

    const booking = await prisma.booking.findUnique({
      where: { id: paramStr(req.params.id) },
      include: {
        payment: true,
        listing: true,
        contracts: { orderBy: { versionNo: "desc" } },
      },
    });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");

    // Direct transition to CONFIRMED is prohibited — both parties must sign the electronic contract
    if (toStatus === "CONFIRMED") {
      throw new AppError(
        400,
        "CONTRACT_SIGNATURE_REQUIRED",
        "Bandlov faqat ikkala tomon elektron shartnomani tasdiqlagandan so'ng CONFIRMED holatiga o'tadi."
      );
    }

    const userId = req.auth!.user.id;
    const isAdmin = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth!.user.role);
    let actorRole: "OWNER" | "SITTER" | "ADMIN" | null = null;
    if (isAdmin) actorRole = "ADMIN";
    else if (booking.ownerId === userId) actorRole = "OWNER";
    else if (booking.sitterId === userId) actorRole = "SITTER";

    if (!actorRole) {
      throw new AppError(403, "FORBIDDEN", "Sizda bu bandlov holatini o'zgartirish ruxsati yo'q.");
    }

    // If sitter is accepting a REQUESTED booking, normalize to CONTRACT_PENDING and generate contract
    const effectiveTarget: BookingStatus =
      booking.status === "REQUESTED" && toStatus === "ACCEPTED" ? "CONTRACT_PENDING" : toStatus;

    const allowed = BOOKING_TRANSITIONS[booking.status] || [];
    const match = allowed.find((t) => t.to === effectiveTarget && t.actor === actorRole);
    if (!match) {
      throw new AppError(
        400,
        "INVALID_TRANSITION",
        `Bandlov holatini "${booking.status}" dan "${effectiveTarget}" ga o'tkazish mumkin emas.`
      );
    }

    // Enforce signed contract before starting care
    if (effectiveTarget === "IN_PROGRESS") {
      const hasSignedContract = booking.contracts.some((c) => c.status === "FULLY_SIGNED");
      if (!hasSignedContract) {
        throw new AppError(
          400,
          "CONTRACT_NOT_SIGNED",
          "Xizmatni boshlashdan oldin elektron shartnoma ikkala tomon tomonidan tasdiqlangan bo'lishi shart."
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      let generatedContract = null;

      // Sitter accepting: verify sitter capability, availability, and no overlapping confirmed bookings
      if (booking.status === "REQUESTED" && effectiveTarget === "CONTRACT_PENDING") {
        const sitterCap = await tx.userCapability.findUnique({
          where: { userId_mode: { userId: booking.sitterId, mode: "SITTER" } },
        });
        if (sitterCap && sitterCap.disabledAt !== null) {
          throw new AppError(403, "CAPABILITY_DISABLED", "Pet-sitter imkoniyati cheklangan.");
        }

        await tx.$queryRaw`SELECT id FROM "ServiceListing" WHERE id = ${booking.listingId} FOR UPDATE`;

        const blockedDays = await tx.listingAvailability.findMany({
          where: {
            listingId: booking.listingId,
            date: { gte: booking.startDate, lte: booking.endDate },
            isAvailable: false,
          },
        });
        if (blockedDays.length > 0) {
          throw new AppError(
            409,
            "DATE_BLOCKED",
            `Tanlangan sana (${blockedDays[0].date.toISOString().slice(0, 10)}) taqvimingizda band deb belgilangan.`
          );
        }

        const overlappingConfirmed = await tx.booking.count({
          where: {
            listingId: booking.listingId,
            id: { not: booking.id },
            status: { in: ["CONFIRMED", "IN_PROGRESS"] },
            startDate: { lte: booking.endDate },
            endDate: { gte: booking.startDate },
          },
        });
        if (overlappingConfirmed >= booking.listing.capacity) {
          throw new AppError(
            409,
            "BOOKING_CONFLICT",
            "Ushbu sanalarda allaqachon tasdiqlangan bandlovingiz mavjud (sig'im to'lgan)."
          );
        }
      }

      const next = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: effectiveTarget,
          ...(effectiveTarget === "CANCELLED"
            ? { cancelledById: userId, cancellationReason: reason || "Bekor qilindi" }
            : {}),
        },
      });

      await tx.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: effectiveTarget,
          changedById: userId,
          reason:
            reason ||
            (effectiveTarget === "CONTRACT_PENDING"
              ? "Sitter qabul qildi — elektron shartnoma yuborildi"
              : null),
        },
      });

      if (booking.status === "REQUESTED" && effectiveTarget === "CONTRACT_PENDING") {
        generatedContract = await generateBookingContractTx(tx, {
          bookingId: booking.id,
          actorId: userId,
          reason: "Sitter bandlov so'rovini qabul qildi",
        });
      }

      // Cancel any pending contracts if booking is cancelled
      if (effectiveTarget === "CANCELLED" || effectiveTarget === "DECLINED") {
        const pendingContracts = await tx.bookingContract.findMany({
          where: {
            bookingId: booking.id,
            status: { in: ["DRAFT", "SENT", "OWNER_ACCEPTED", "SITTER_ACCEPTED"] },
          },
        });
        for (const pc of pendingContracts) {
          await tx.bookingContract.update({
            where: { id: pc.id },
            data: { status: "CANCELLED" },
          });
          await appendContractAudit(tx, {
            contractId: pc.id,
            bookingId: booking.id,
            actorId: userId,
            event: "CONTRACT_CANCELLED",
            payload: { reason: reason || effectiveTarget },
          });
        }
      }

      if (booking.payment) {
        if (effectiveTarget === "COMPLETED") {
          await tx.payment.update({
            where: { id: booking.payment.id },
            data: { status: booking.isDemo ? "PAID_DEMO" : "PAID" },
          });
          await tx.paymentEvent.create({
            data: {
              paymentId: booking.payment.id,
              eventType: "SETTLED_DEMO",
              payload: { reason: "Bandlov yakunlandi" },
            },
          });
        } else if (effectiveTarget === "CANCELLED" || effectiveTarget === "DECLINED") {
          await tx.payment.update({
            where: { id: booking.payment.id },
            data: { status: "REFUNDED_DEMO" },
          });
          await tx.paymentEvent.create({
            data: {
              paymentId: booking.payment.id,
              eventType: "REFUNDED_DEMO",
              payload: { reason: reason || effectiveTarget },
            },
          });
        }
      }

      const recipientId = userId === booking.ownerId ? booking.sitterId : booking.ownerId;
      await tx.notification.create({
        data: {
          userId: recipientId,
          type: `BOOKING_${effectiveTarget}`,
          title: `Bandlov holati yangilandi (${booking.bookingNumber})`,
          body: `Bandlov holati endi: ${effectiveTarget}.`,
          linkUrl: `/bookings/${booking.id}`,
        },
      });

      return { booking: next, contract: generatedContract };
    });

    return res.json({ ok: true, data: result });
  })
);

// Controlled demo workflow endpoint so Owner demo can advance & complete a demo booking to test Review flow
bookingsRouter.post(
  "/:id/demo-advance",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    if (!env.demoMode) {
      throw new AppError(403, "DEMO_MODE_DISABLED", "Demo amaliyot o'chirilgan.");
    }

    const booking = await prisma.booking.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { payment: true },
    });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");
    if (!booking.isDemo || !req.auth!.user.isDemo) {
      throw new AppError(403, "DEMO_ONLY", "Bu tezkor sinov amaliyoti faqat demo bandlovlar uchun.");
    }
    if (booking.ownerId !== req.auth!.user.id && booking.sitterId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Ruxsat yo'q.");
    }

    const requestedTarget =
      typeof req.body?.target === "string" ? req.body.target : undefined;

    if (requestedTarget === "CONTRACT_PENDING" && booking.status === "REQUESTED") {
      const prepared = await prisma.$transaction(async (tx) => {
        const c = await generateBookingContractTx(tx, {
          bookingId: booking.id,
          actorId: req.auth!.user.id,
          reason: "Bandlov uchun elektron shartnoma tayyorlandi",
        });
        const b = await tx.booking.update({
          where: { id: booking.id },
          data: { status: "CONTRACT_PENDING" },
        });
        await tx.bookingStatusHistory.create({
          data: {
            bookingId: booking.id,
            fromStatus: booking.status,
            toStatus: "CONTRACT_PENDING",
            changedById: req.auth!.user.id,
            reason: "Shartnoma tuzildi",
          },
        });
        return { booking: b, contractId: c.id };
      });
      return res.json({ ok: true, data: prepared });
    }

    const nextMap: Record<string, BookingStatus | undefined> = {
      REQUESTED: "CONFIRMED",
      ACCEPTED: "IN_PROGRESS",
      CONTRACT_PENDING: "IN_PROGRESS",
      CONFIRMED: "IN_PROGRESS",
      IN_PROGRESS: "COMPLETED",
    };
    const nextStatus = nextMap[booking.status];
    if (!nextStatus) {
      throw new AppError(400, "CANNOT_ADVANCE", "Bandlovni keyingi bosqichga o'tkazib bo'lmaydi.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (booking.status === "REQUESTED") {
        const c = await generateBookingContractTx(tx, {
          bookingId: booking.id,
          actorId: req.auth!.user.id,
          reason: "Demo sinov shartnomasi",
        });
        await tx.contractAcceptance.createMany({
          data: [
            {
              contractId: c.id,
              userId: booking.ownerId,
              role: "OWNER",
              decision: "ACCEPTED",
              contractVersion: c.versionNo,
              documentHash: c.documentHash,
              method: "ACCOUNT_ACCEPTANCE",
            },
            {
              contractId: c.id,
              userId: booking.sitterId,
              role: "SITTER",
              decision: "ACCEPTED",
              contractVersion: c.versionNo,
              documentHash: c.documentHash,
              method: "ACCOUNT_ACCEPTANCE",
            },
          ],
          skipDuplicates: true,
        });
        await tx.bookingContract.update({
          where: { id: c.id },
          data: { status: "FULLY_SIGNED", fullySignedAt: new Date() },
        });
      }

      const b = await tx.booking.update({
        where: { id: booking.id },
        data: { status: nextStatus },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: booking.id,
          fromStatus: booking.status,
          toStatus: nextStatus,
          changedById: req.auth!.user.id,
          reason: "Demo sinov jarayoni orqali o'tkazildi",
        },
      });
      if (nextStatus === "COMPLETED" && booking.payment) {
        await tx.payment.update({
          where: { id: booking.payment.id },
          data: { status: "PAID_DEMO" },
        });
      }
      return b;
    });

    return res.json({ ok: true, data: { booking: updated } });
  })
);

bookingsRouter.post(
  "/:id/review",
  requireAuth,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const input = reviewCreateSchema.parse(req.body);
    const booking = await prisma.booking.findUnique({
      where: { id: paramStr(req.params.id) },
      include: { review: true },
    });
    if (!booking) throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");
    if (booking.ownerId !== req.auth!.user.id) {
      throw new AppError(403, "FORBIDDEN", "Faqat bandlov egasi baho qoldira oladi.");
    }
    if (booking.status !== "COMPLETED") {
      throw new AppError(400, "BOOKING_NOT_COMPLETED", "Faqat yakunlangan bandlov uchun sharh qoldirish mumkin.");
    }
    if (booking.review) {
      throw new AppError(409, "REVIEW_EXISTS", "Bu bandlov uchun sharh allaqachon qoldirilgan.");
    }

    const review = await prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          bookingId: booking.id,
          authorId: req.auth!.user.id,
          targetSitterId: booking.sitterId,
          rating: input.rating,
          comment: input.comment,
          status: "VISIBLE",
        },
      });

      const stats = await tx.review.aggregate({
        where: { targetSitterId: booking.sitterId, status: "VISIBLE" },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await tx.sitterProfile.updateMany({
        where: { userId: booking.sitterId },
        data: {
          averageRating: Number((stats._avg.rating || 0).toFixed(2)),
          reviewCount: stats._count.rating,
        },
      });

      await tx.notification.create({
        data: {
          userId: booking.sitterId,
          type: "NEW_REVIEW",
          title: "Sizga yangi baho qoldirildi",
          body: `${req.auth!.user.fullName} ${input.rating} yulduzli sharh qoldirdi.`,
          linkUrl: `/bookings/${booking.id}`,
        },
      });

      return created;
    });

    return res.status(201).json({ ok: true, data: { review } });
  })
);
