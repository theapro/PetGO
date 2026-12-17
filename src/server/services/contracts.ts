import crypto from "crypto";
import type { AccountMode, ContractStatus, Prisma, SignMethod } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { AppError } from "../lib/errors";
import {
  CANCELLATION_POLICY_LABELS,
  HANDOVER_TYPE_LABELS,
  PET_SIZE_LABELS,
  PET_SPECIES_LABELS,
  VERIFICATION_STATUS_LABELS,
} from "../../shared/constants";
import { formatUzs } from "../../shared/format";
import { renderTemplatePlaceholders, sha256Hex } from "./legal-templates";
import { generateAndStoreContractPdf } from "./pdf";
import { getInsuranceNotice } from "./providers";

type TxClient = Prisma.TransactionClient;

export async function appendContractAudit(
  tx: TxClient,
  params: {
    contractId?: string | null;
    bookingId?: string | null;
    actorId?: string | null;
    event: string;
    payload?: Record<string, unknown>;
  }
) {
  const last = await tx.contractAuditLog.findFirst({
    orderBy: { seq: "desc" },
    select: { hash: true },
  });
  const prevHash = last?.hash || "GENESIS";
  const nowIso = new Date().toISOString();
  const payloadObj = params.payload || {};
  const hash = sha256Hex(
    `${prevHash}|${params.event}|${params.contractId || ""}|${params.bookingId || ""}|${params.actorId || ""}|${JSON.stringify(payloadObj)}|${nowIso}`
  );

  return tx.contractAuditLog.create({
    data: {
      contractId: params.contractId || null,
      bookingId: params.bookingId || null,
      actorId: params.actorId || null,
      event: params.event,
      payload: payloadObj as Prisma.InputJsonValue,
      prevHash,
      hash,
    },
  });
}

function generateContractNumber(bookingNumber: string, versionNo: number): string {
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `CTR-${bookingNumber.replace(/^PG-/, "")}-V${versionNo}-${suffix}`;
}

let lastGlobalExpirySweepAt = 0;

/**
 * Marks any overdue pending contracts as EXPIRED and records an append-only audit event.
 * Global sweeps are throttled to once every 15s to keep list endpoints fast; targeted checks always run.
 */
export async function expireOverdueContracts(contractId?: string) {
  const now = new Date();
  if (!contractId) {
    if (now.getTime() - lastGlobalExpirySweepAt < 15_000) return 0;
    lastGlobalExpirySweepAt = now.getTime();
  }
  const overdue = await prisma.bookingContract.findMany({
    where: {
      ...(contractId ? { id: contractId } : {}),
      status: { in: ["SENT", "OWNER_ACCEPTED", "SITTER_ACCEPTED"] },
      expiresAt: { lt: now },
    },
    select: { id: true, bookingId: true, contractNumber: true },
  });

  if (overdue.length === 0) return 0;

  await prisma.$transaction(async (tx) => {
    for (const c of overdue) {
      await tx.bookingContract.update({
        where: { id: c.id },
        data: { status: "EXPIRED" },
      });
      await appendContractAudit(tx, {
        contractId: c.id,
        bookingId: c.bookingId,
        actorId: null,
        event: "CONTRACT_EXPIRED",
        payload: { contractNumber: c.contractNumber, expiredAt: now.toISOString() },
      });
    }
  });

  return overdue.length;
}

/**
 * Generates an immutable booking contract from the current booking snapshot.
 * If an older active contract exists for the booking, supersedes it and increments versionNo.
 */
export async function generateBookingContractTx(
  tx: TxClient,
  params: {
    bookingId: string;
    actorId: string;
    reason?: string;
    expiresInHours?: number;
  }
) {
  const booking = await tx.booking.findUnique({
    where: { id: params.bookingId },
    include: {
      owner: {
        include: {
          ownerProfile: true,
          emergencyContacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
        },
      },
      sitter: {
        include: {
          sitterProfile: true,
        },
      },
      listing: {
        include: { category: true },
      },
      pets: { include: { pet: true } },
      priceBreakdown: true,
      insurancePackage: true,
      contracts: { orderBy: { versionNo: "desc" } },
    },
  });

  if (!booking) {
    throw new AppError(404, "BOOKING_NOT_FOUND", "Bandlov topilmadi.");
  }

  // Pick latest PUBLISHED version of sitter_service_agreement, falling back to latest DRAFT clearly marked
  const template = await tx.contractTemplate.findUnique({
    where: { key: "sitter_service_agreement" },
    include: {
      versions: { orderBy: { versionNumber: "desc" } },
    },
  });
  if (!template || template.versions.length === 0) {
    throw new AppError(500, "CONTRACT_TEMPLATE_MISSING", "Shartnoma shabloni topilmadi.");
  }

  const publishedVersion = template.versions.find((v) => v.status === "PUBLISHED");
  const chosenVersion = publishedVersion || template.versions[0];
  const isDraftTemplate = chosenVersion.status !== "PUBLISHED";

  const prevLatest = booking.contracts[0] || null;
  const versionNo = prevLatest ? prevLatest.versionNo + 1 : 1;
  const contractNumber = generateContractNumber(booking.bookingNumber, versionNo);
  const createdAt = new Date();
  const expiryHours = params.expiresInHours ?? env.contractExpiryHours;
  const expiresAt = new Date(createdAt.getTime() + expiryHours * 3600 * 1000);

  const policyKey = booking.priceBreakdown?.cancellationPolicySnapshot || booking.listing.cancellationPolicy;
  const policyInfo = CANCELLATION_POLICY_LABELS[policyKey] || CANCELLATION_POLICY_LABELS.MODERATE;

  const petsSummary = booking.pets
    .map(({ pet }) => {
      const species = PET_SPECIES_LABELS[pet.species] || pet.species;
      const size = PET_SIZE_LABELS[pet.size] || pet.size;
      return `- ${pet.name} (${species}${pet.breed ? `, ${pet.breed}` : ""}, ${size}${pet.weightKg ? `, ${pet.weightKg} kg` : ""})`;
    })
    .join("\n");

  const petCareNotes = booking.pets
    .map(({ pet }) => {
      const lines = [
        `${pet.name}:`,
        pet.feedingInstructions ? `  Ovqatlantirish: ${pet.feedingInstructions}` : null,
        pet.allergies ? `  Allergiyalar: ${pet.allergies}` : null,
        pet.vaccinations ? `  Emlashlar: ${pet.vaccinations}` : null,
        pet.healthNotes ? `  Salomatlik: ${pet.healthNotes}` : null,
        pet.medicationInstructions ? `  Dori-darmon: ${pet.medicationInstructions}` : null,
        pet.behaviorRisks ? `  Xulq-atvor xatarlari: ${pet.behaviorRisks}` : null,
        pet.emergencyVetName || pet.emergencyVetPhone
          ? `  Veterinar: ${pet.emergencyVetName || ""} ${pet.emergencyVetPhone || ""}`.trim()
          : null,
      ].filter(Boolean);
      return lines.join("\n");
    })
    .join("\n");

  const emergencyContactsList = [
    ...booking.owner.emergencyContacts.map(
      (c) => `${c.name}${c.relation ? ` (${c.relation})` : ""}: ${c.phone}`
    ),
    ...(booking.owner.ownerProfile?.emergencyContactName && booking.owner.ownerProfile?.emergencyContactPhone
      ? [
          `${booking.owner.ownerProfile.emergencyContactName}: ${booking.owner.ownerProfile.emergencyContactPhone}`,
        ]
      : []),
  ];
  const emergencyContactsText =
    emergencyContactsList.length > 0 ? emergencyContactsList.join("; ") : "Ko'rsatilmagan";

  const sitterVerifStatus = booking.sitter.sitterProfile?.verificationStatus || "UNVERIFIED";
  const pb = booking.priceBreakdown;

  const snapshot = {
    contractNumber,
    bookingId: booking.id,
    bookingNumber: booking.bookingNumber,
    versionNo,
    templateKey: template.key,
    templateVersionId: chosenVersion.id,
    templateVersionNumber: chosenVersion.versionNumber,
    templateStatus: chosenVersion.status,
    isDraftTemplate,
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    owner: {
      id: booking.owner.id,
      fullName: booking.owner.fullName,
      city: booking.owner.city,
      district: booking.owner.district,
      contact: booking.owner.phone || booking.owner.email || "—",
    },
    sitter: {
      id: booking.sitter.id,
      fullName: booking.sitter.fullName,
      city: booking.sitter.city,
      district: booking.sitter.district,
      contact: booking.sitter.phone || booking.sitter.email || "—",
      verificationStatus: sitterVerifStatus,
    },
    service: {
      listingId: booking.listing.id,
      category: booking.listing.category.nameUz,
      title: booking.listing.title,
      city: booking.listing.city,
      district: booking.listing.district,
      handoverType: booking.handoverType,
      handoverAddress: booking.handoverAddress,
      startDate: booking.startDate.toISOString().slice(0, 10),
      endDate: booking.endDate.toISOString().slice(0, 10),
      unitsCount: booking.unitsCount,
      specialInstructions: booking.specialInstructions,
    },
    pets: booking.pets.map(({ pet }) => ({
      id: pet.id,
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      size: pet.size,
      weightKg: pet.weightKg,
      allergies: pet.allergies,
      vaccinations: pet.vaccinations,
      healthNotes: pet.healthNotes,
      medicationInstructions: pet.medicationInstructions,
      behaviorRisks: pet.behaviorRisks,
      feedingInstructions: pet.feedingInstructions,
      emergencyVetName: pet.emergencyVetName,
      emergencyVetPhone: pet.emergencyVetPhone,
    })),
    emergencyContacts: emergencyContactsList,
    pricing: pb
      ? {
          currency: pb.currency,
          unitPriceUzs: pb.unitPriceUzs,
          unitsCount: pb.unitsCount,
          subtotalUzs: pb.subtotalUzs,
          addOnsUzs: pb.addOnsUzs,
          ownerServiceFeeUzs: pb.ownerServiceFeeUzs,
          platformCommissionUzs: pb.platformCommissionUzs,
          sitterPayoutUzs: pb.sitterPayoutUzs,
          totalPayableUzs: pb.totalPayableUzs,
          isDemoTransaction: pb.isDemoTransaction,
        }
      : null,
    cancellationPolicy: {
      code: policyKey,
      label: policyInfo.label,
      description: policyInfo.description,
    },
    insuranceNotice: getInsuranceNotice(booking.insuranceSimulated),
  };

  const renderedText = renderTemplatePlaceholders(chosenVersion.body, {
    contractNumber,
    bookingNumber: booking.bookingNumber,
    createdDate: createdAt.toISOString().slice(0, 10),
    templateVersion: String(chosenVersion.versionNumber),
    draftNotice: isDraftTemplate ? "(QORALAMA — HUQUQIY TASDIQLASH KUTILMOQDA)" : "(TASDIQLANGAN SHABLON)",
    ownerFullName: booking.owner.fullName,
    ownerLocation: `${booking.owner.city}${booking.owner.district ? `, ${booking.owner.district}` : ""}`,
    ownerContact: booking.owner.phone || booking.owner.email || "—",
    sitterFullName: booking.sitter.fullName,
    sitterLocation: `${booking.sitter.city}${booking.sitter.district ? `, ${booking.sitter.district}` : ""}`,
    sitterVerificationStatus: VERIFICATION_STATUS_LABELS[sitterVerifStatus] || sitterVerifStatus,
    sitterContact: booking.sitter.phone || booking.sitter.email || "—",
    petsSummary: petsSummary || "—",
    serviceCategory: booking.listing.category.nameUz,
    serviceTitle: booking.listing.title,
    serviceLocation: `${booking.listing.city}, ${booking.listing.district}${booking.handoverAddress ? ` (${booking.handoverAddress})` : ""}`,
    handoverType: HANDOVER_TYPE_LABELS[booking.handoverType] || booking.handoverType,
    startDate: booking.startDate.toISOString().slice(0, 10),
    endDate: booking.endDate.toISOString().slice(0, 10),
    unitsCount: String(booking.unitsCount),
    specialInstructions: booking.specialInstructions || "Alohida ko'rsatma yo'q",
    petCareNotes: petCareNotes || "—",
    emergencyContacts: emergencyContactsText,
    subtotalUzs: pb ? formatUzs(pb.subtotalUzs) : "—",
    addOnsUzs: pb ? formatUzs(pb.addOnsUzs) : "0 so'm",
    ownerServiceFeeUzs: pb ? formatUzs(pb.ownerServiceFeeUzs) : "0 so'm",
    platformCommissionUzs: pb ? formatUzs(pb.platformCommissionUzs) : "0 so'm",
    sitterPayoutUzs: pb ? formatUzs(pb.sitterPayoutUzs) : "—",
    totalPayableUzs: pb ? formatUzs(pb.totalPayableUzs) : "—",
    insuranceNotice: getInsuranceNotice(booking.insuranceSimulated),
    cancellationPolicyLabel: policyInfo.label,
    cancellationPolicyDesc: policyInfo.description,
  });

  const documentHash = sha256Hex(`${renderedText}\n---\n${JSON.stringify(snapshot)}`);

  const created = await tx.bookingContract.create({
    data: {
      contractNumber,
      bookingId: booking.id,
      versionNo,
      templateVersionId: chosenVersion.id,
      status: "SENT",
      isDraftTemplate,
      snapshot: snapshot as Prisma.InputJsonValue,
      renderedText,
      documentHash,
      expiresAt,
      createdById: params.actorId,
    },
  });

  // Supersede previous active/non-terminal contract if present
  if (prevLatest && !["SUPERSEDED", "CANCELLED"].includes(prevLatest.status)) {
    await tx.bookingContract.update({
      where: { id: prevLatest.id },
      data: {
        status: "SUPERSEDED",
        supersededById: created.id,
      },
    });
    await appendContractAudit(tx, {
      contractId: prevLatest.id,
      bookingId: booking.id,
      actorId: params.actorId,
      event: "CONTRACT_SUPERSEDED",
      payload: {
        supersededByContractId: created.id,
        reason: params.reason || "Yangi versiya yaratildi",
      },
    });
  }

  await appendContractAudit(tx, {
    contractId: created.id,
    bookingId: booking.id,
    actorId: params.actorId,
    event: "CONTRACT_GENERATED",
    payload: {
      contractNumber,
      versionNo,
      templateVersionId: chosenVersion.id,
      templateVersionNumber: chosenVersion.versionNumber,
      isDraftTemplate,
      documentHash,
      expiresAt: expiresAt.toISOString(),
    },
  });

  // Generate initial immutable PDF file
  const pdfResult = await generateAndStoreContractPdf({
    contractId: created.id,
    contractNumber: created.contractNumber,
    versionNo: created.versionNo,
    templateVersionNumber: chosenVersion.versionNumber,
    status: created.status,
    isDraftTemplate,
    renderedText: created.renderedText,
    documentHash: created.documentHash,
    createdAt: created.createdAt,
    expiresAt: created.expiresAt,
    acceptances: [],
  });

  const withPdf = await tx.bookingContract.update({
    where: { id: created.id },
    data: {
      pdfStorageKey: pdfResult.storageKey,
      pdfHash: pdfResult.pdfHash,
    },
    include: {
      templateVersion: true,
      acceptances: { include: { user: { select: { id: true, fullName: true } } } },
    },
  });

  // Notify both parties
  await tx.notification.createMany({
    data: [
      {
        userId: booking.ownerId,
        type: "CONTRACT_READY",
        title: `Elektron shartnoma tayyor (${contractNumber})`,
        body: `Bandlov (${booking.bookingNumber}) uchun shartnomani o'qib chiqing va tasdiqlang.`,
        linkUrl: `/contracts/${created.id}`,
      },
      {
        userId: booking.sitterId,
        type: "CONTRACT_READY",
        title: `Elektron shartnoma tayyor (${contractNumber})`,
        body: `Bandlov (${booking.bookingNumber}) uchun shartnomani o'qib chiqing va tasdiqlang.`,
        linkUrl: `/contracts/${created.id}`,
      },
    ],
  });

  return withPdf;
}

export async function recordContractAcceptance(params: {
  contractId: string;
  userId: string;
  method: SignMethod;
  otpReference?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  await expireOverdueContracts(params.contractId);

  return prisma.$transaction(async (tx) => {
    // Lock contract row to prevent race conditions during dual acceptance
    await tx.$queryRaw`SELECT id FROM "BookingContract" WHERE id = ${params.contractId} FOR UPDATE`;

    const contract = await tx.bookingContract.findUnique({
      where: { id: params.contractId },
      include: {
        booking: { include: { listing: true } },
        templateVersion: true,
        acceptances: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });
    if (!contract) throw new AppError(404, "CONTRACT_NOT_FOUND", "Shartnoma topilmadi.");

    const isOwner = contract.booking.ownerId === params.userId;
    const isSitter = contract.booking.sitterId === params.userId;
    if (!isOwner && !isSitter) {
      throw new AppError(403, "FORBIDDEN", "Siz ushbu shartnomaning tomoni emassiz.");
    }

    if (contract.status === "EXPIRED" || contract.expiresAt < new Date()) {
      if (contract.status !== "EXPIRED") {
        await tx.bookingContract.update({
          where: { id: contract.id },
          data: { status: "EXPIRED" },
        });
      }
      throw new AppError(410, "CONTRACT_EXPIRED", "Shartnomaning amal qilish muddati tugagan. Yangi versiya yarating.");
    }

    if (["DECLINED", "SUPERSEDED", "CANCELLED", "FULLY_SIGNED", "DRAFT"].includes(contract.status)) {
      throw new AppError(
        400,
        "CONTRACT_NOT_ACCEPTABLE",
        `Joriy holatdagi (${contract.status}) shartnomani tasdiqlab bo'lmaydi.`
      );
    }

    const already = contract.acceptances.find((a) => a.userId === params.userId);
    if (already) {
      throw new AppError(409, "ALREADY_ACCEPTED", "Siz ushbu shartnomani allaqachon tasdiqlagansiz.");
    }

    const role: AccountMode = isOwner ? "OWNER" : "SITTER";

    const audit = await appendContractAudit(tx, {
      contractId: contract.id,
      bookingId: contract.bookingId,
      actorId: params.userId,
      event: "CONTRACT_ACCEPTED_BY_PARTY",
      payload: {
        role,
        method: params.method,
        otpReference: params.otpReference || null,
        documentHash: contract.documentHash,
        contractVersion: contract.versionNo,
        ipAddress: params.ipAddress || null,
      },
    });

    await tx.contractAcceptance.create({
      data: {
        contractId: contract.id,
        userId: params.userId,
        role,
        decision: "ACCEPTED",
        contractVersion: contract.versionNo,
        documentHash: contract.documentHash,
        method: params.method,
        otpReference: params.otpReference || null,
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent?.slice(0, 300) || null,
        auditEventId: audit.id,
      },
    });

    const allAcceptances = await tx.contractAcceptance.findMany({
      where: { contractId: contract.id, decision: "ACCEPTED" },
      include: { user: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: "asc" },
    });

    const hasOwner = allAcceptances.some((a) => a.role === "OWNER");
    const hasSitter = allAcceptances.some((a) => a.role === "SITTER");

    let nextStatus: ContractStatus = role === "OWNER" ? "OWNER_ACCEPTED" : "SITTER_ACCEPTED";
    let fullySignedAt: Date | null = null;

    if (hasOwner && hasSitter) {
      // Lock listing and verify no overlapping CONFIRMED/IN_PROGRESS bookings violate capacity
      await tx.$queryRaw`SELECT id FROM "ServiceListing" WHERE id = ${contract.booking.listingId} FOR UPDATE`;
      const overlappingConfirmed = await tx.booking.count({
        where: {
          listingId: contract.booking.listingId,
          id: { not: contract.bookingId },
          status: { in: ["CONFIRMED", "IN_PROGRESS"] },
          startDate: { lte: contract.booking.endDate },
          endDate: { gte: contract.booking.startDate },
        },
      });
      if (overlappingConfirmed >= contract.booking.listing.capacity) {
        throw new AppError(
          409,
          "BOOKING_CONFLICT",
          "Ushbu sanalarda sitterning tasdiqlangan bandlovlari to'lib qolgan. Bandlov tasdiqlanmadi."
        );
      }

      nextStatus = "FULLY_SIGNED";
      fullySignedAt = new Date();

      // Advance booking to CONFIRMED now that both parties signed
      if (["ACCEPTED", "CONTRACT_PENDING"].includes(contract.booking.status)) {
        await tx.booking.update({
          where: { id: contract.bookingId },
          data: { status: "CONFIRMED" },
        });
        await tx.bookingStatusHistory.create({
          data: {
            bookingId: contract.bookingId,
            fromStatus: contract.booking.status,
            toStatus: "CONFIRMED",
            changedById: params.userId,
            reason: `Elektron shartnoma (${contract.contractNumber}) ikkala tomon tomonidan tasdiqlandi`,
          },
        });
      }

      await appendContractAudit(tx, {
        contractId: contract.id,
        bookingId: contract.bookingId,
        actorId: params.userId,
        event: "CONTRACT_FULLY_SIGNED",
        payload: {
          contractNumber: contract.contractNumber,
          documentHash: contract.documentHash,
          fullySignedAt: fullySignedAt.toISOString(),
        },
      });
    }

    // Regenerate PDF including updated acceptance evidence
    const pdfResult = await generateAndStoreContractPdf({
      contractId: contract.id,
      contractNumber: contract.contractNumber,
      versionNo: contract.versionNo,
      templateVersionNumber: contract.templateVersion.versionNumber,
      status: nextStatus,
      isDraftTemplate: contract.isDraftTemplate,
      renderedText: contract.renderedText,
      documentHash: contract.documentHash,
      createdAt: contract.createdAt,
      expiresAt: contract.expiresAt,
      fullySignedAt,
      acceptances: allAcceptances.map((a) => ({
        role: a.role,
        userName: a.user.fullName,
        decision: a.decision,
        method: a.method,
        otpReference: a.otpReference,
        ipAddress: a.ipAddress,
        createdAt: a.createdAt,
      })),
    });

    const updated = await tx.bookingContract.update({
      where: { id: contract.id },
      data: {
        status: nextStatus,
        fullySignedAt,
        pdfStorageKey: pdfResult.storageKey,
        pdfHash: pdfResult.pdfHash,
      },
      include: {
        booking: true,
        templateVersion: true,
        acceptances: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });

    const otherUserId = isOwner ? contract.booking.sitterId : contract.booking.ownerId;
    await tx.notification.create({
      data: {
        userId: otherUserId,
        type: nextStatus === "FULLY_SIGNED" ? "CONTRACT_FULLY_SIGNED" : "CONTRACT_PARTIALLY_SIGNED",
        title:
          nextStatus === "FULLY_SIGNED"
            ? `Shartnoma to'liq tasdiqlandi (${contract.contractNumber})`
            : `Ikkinchi tomon shartnomani tasdiqladi (${contract.contractNumber})`,
        body:
          nextStatus === "FULLY_SIGNED"
            ? `Bandlov (${contract.booking.bookingNumber}) endi TASDIQLANGAN maqomida.`
            : "Endi siz ham shartnomani o'qib tasdiqlashingiz kerak.",
        linkUrl: `/contracts/${contract.id}`,
      },
    });

    return updated;
  });
}

export async function declineContract(params: {
  contractId: string;
  userId: string;
  reason: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  await expireOverdueContracts(params.contractId);

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "BookingContract" WHERE id = ${params.contractId} FOR UPDATE`;

    const contract = await tx.bookingContract.findUnique({
      where: { id: params.contractId },
      include: { booking: { include: { payment: true } } },
    });
    if (!contract) throw new AppError(404, "CONTRACT_NOT_FOUND", "Shartnoma topilmadi.");

    const isOwner = contract.booking.ownerId === params.userId;
    const isSitter = contract.booking.sitterId === params.userId;
    if (!isOwner && !isSitter) {
      throw new AppError(403, "FORBIDDEN", "Siz ushbu shartnomaning tomoni emassiz.");
    }
    if (["FULLY_SIGNED", "DECLINED", "EXPIRED", "SUPERSEDED", "CANCELLED"].includes(contract.status)) {
      throw new AppError(400, "CANNOT_DECLINE", "Bu shartnomani rad etib bo'lmaydi.");
    }

    const role: AccountMode = isOwner ? "OWNER" : "SITTER";
    const audit = await appendContractAudit(tx, {
      contractId: contract.id,
      bookingId: contract.bookingId,
      actorId: params.userId,
      event: "CONTRACT_DECLINED",
      payload: { role, reason: params.reason, ipAddress: params.ipAddress || null },
    });

    await tx.contractAcceptance.upsert({
      where: { contractId_userId: { contractId: contract.id, userId: params.userId } },
      update: {
        decision: "DECLINED",
        declineReason: params.reason,
        auditEventId: audit.id,
      },
      create: {
        contractId: contract.id,
        userId: params.userId,
        role,
        decision: "DECLINED",
        contractVersion: contract.versionNo,
        documentHash: contract.documentHash,
        method: "ACCOUNT_ACCEPTANCE",
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent?.slice(0, 300) || null,
        declineReason: params.reason,
        auditEventId: audit.id,
      },
    });

    const updatedContract = await tx.bookingContract.update({
      where: { id: contract.id },
      data: { status: "DECLINED" },
    });

    // Declined contract must NEVER leave booking in confirmed state; cancel pending booking
    if (["REQUESTED", "ACCEPTED", "CONTRACT_PENDING"].includes(contract.booking.status)) {
      await tx.booking.update({
        where: { id: contract.bookingId },
        data: {
          status: "CANCELLED",
          cancelledById: params.userId,
          cancellationReason: `Shartnoma rad etildi: ${params.reason}`,
        },
      });
      await tx.bookingStatusHistory.create({
        data: {
          bookingId: contract.bookingId,
          fromStatus: contract.booking.status,
          toStatus: "CANCELLED",
          changedById: params.userId,
          reason: `Shartnoma (${contract.contractNumber}) rad etildi: ${params.reason}`,
        },
      });
      if (contract.booking.payment) {
        await tx.payment.update({
          where: { id: contract.booking.payment.id },
          data: { status: "REFUNDED_DEMO" },
        });
      }
    }

    const otherUserId = isOwner ? contract.booking.sitterId : contract.booking.ownerId;
    await tx.notification.create({
      data: {
        userId: otherUserId,
        type: "CONTRACT_DECLINED",
        title: `Shartnoma rad etildi (${contract.contractNumber})`,
        body: `Sabab: ${params.reason}`,
        linkUrl: `/contracts/${contract.id}`,
      },
    });

    return updatedContract;
  });
}
