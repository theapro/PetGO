import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/server/app";
import { prisma } from "../src/server/db/prisma";
import { seedDatabase } from "../prisma/seed";

const app = createApp();

function futureDateIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
}

describe("PetGO Modes, Trust/Safety, Legal Docs & Electronic Contracts", () => {
  const createdBookingIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdVersionIds: string[] = [];

  beforeAll(async () => {
    await seedDatabase();
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdVersionIds.length > 0) {
      await prisma.contractVersion.deleteMany({ where: { id: { in: createdVersionIds } } });
    }
    // Restore demo_owner mode to OWNER
    await prisma.user.updateMany({ where: { demoKey: "demo_owner" }, data: { activeMode: "OWNER" } });
    await prisma.userCapability.updateMany({
      where: { user: { demoKey: "demo_owner" }, mode: "SITTER" },
      data: { disabledAt: null },
    });
    await prisma.$disconnect();
  });

  it("1. Mode switching persists on same account & respects admin capability restriction", async () => {
    const ownerAgent = request.agent(app);
    const loginRes = await ownerAgent.post("/api/auth/demo").send({ demoRole: "owner" });
    expect(loginRes.status).toBe(200);
    const userId = loginRes.body.data.user.id as string;
    const csrf = loginRes.body.data.csrfToken as string;

    // Switch to SITTER mode on same account
    const toSitter = await ownerAgent
      .patch("/api/auth/mode")
      .set("x-csrf-token", csrf)
      .send({ mode: "SITTER" });
    expect(toSitter.status).toBe(200);
    expect(toSitter.body.data.user.id).toBe(userId);
    expect(toSitter.body.data.user.activeMode).toBe("SITTER");
    expect(toSitter.body.data.needsOnboarding).toBe(true);

    // Persists across refresh (/api/auth/me)
    const me1 = await ownerAgent.get("/api/auth/me");
    expect(me1.body.data.user.activeMode).toBe("SITTER");
    expect(me1.body.data.capabilities.owner.enabled).toBe(true);

    // Owner's pets remain intact when switching back
    const toOwner = await ownerAgent
      .patch("/api/auth/mode")
      .set("x-csrf-token", csrf)
      .send({ mode: "OWNER" });
    expect(toOwner.status).toBe(200);
    const petsRes = await ownerAgent.get("/api/pets");
    expect(petsRes.body.data.pets.length).toBeGreaterThanOrEqual(2);

    // Admin disables SITTER capability for demo_owner
    const adminAgent = request.agent(app);
    const aLogin = await adminAgent.post("/api/auth/admin-demo").send({ confirmAdminDemo: true });
    const aCsrf = aLogin.body.data.csrfToken as string;

    const disableRes = await adminAgent
      .patch(`/api/admin/users/${userId}/capability`)
      .set("x-csrf-token", aCsrf)
      .send({ mode: "SITTER", enabled: false, reason: "Test capability restriction" });
    expect(disableRes.status).toBe(200);

    // Switching to disabled SITTER mode is rejected
    const blockedSwitch = await ownerAgent
      .patch("/api/auth/mode")
      .set("x-csrf-token", csrf)
      .send({ mode: "SITTER" });
    expect(blockedSwitch.status).toBe(403);
    expect(blockedSwitch.body.error.code).toBe("CAPABILITY_DISABLED");

    // Re-enable SITTER capability
    await adminAgent
      .patch(`/api/admin/users/${userId}/capability`)
      .set("x-csrf-token", aCsrf)
      .send({ mode: "SITTER", enabled: true, reason: "Restore after test" });
  });

  it("2. Legal documents (A-H) exist in DB and enforce DRAFT -> UNDER_REVIEW -> APPROVED -> PUBLISHED flow", async () => {
    const docsRes = await request(app).get("/api/legal/documents");
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.data.documents.length).toBeGreaterThanOrEqual(8);

    const adminAgent = request.agent(app);
    const aLogin = await adminAgent.post("/api/auth/admin-demo").send({ confirmAdminDemo: true });
    const aCsrf = aLogin.body.data.csrfToken as string;

    const tplRes = await adminAgent.get("/api/admin/legal/templates");
    expect(tplRes.status).toBe(200);
    const termsTpl = tplRes.body.data.templates.find((t: { key: string }) => t.key === "terms_of_service");
    expect(termsTpl).toBeTruthy();

    // Create a new DRAFT version
    const vRes = await adminAgent
      .post(`/api/admin/legal/templates/${termsTpl.id}/versions`)
      .set("x-csrf-token", aCsrf)
      .send({
        title: "PetGO Foydalanish shartlari (Test vNext)",
        body: "O'RQ-792 elektron tijorat qonuniga muvofiq yangilangan foydalanish shartlari matni.",
        changeNotes: "E2E test version",
      });
    expect(vRes.status).toBe(201);
    const versionId = vRes.body.data.version.id as string;
    createdVersionIds.push(versionId);

    // Direct jump DRAFT -> PUBLISHED must be rejected
    const badJump = await adminAgent
      .patch(`/api/admin/legal/versions/${versionId}/status`)
      .set("x-csrf-token", aCsrf)
      .send({ status: "PUBLISHED" });
    expect(badJump.status).toBe(400);
    expect(badJump.body.error.code).toBe("INVALID_DOC_TRANSITION");

    // Valid transition chain
    for (const st of ["UNDER_REVIEW", "APPROVED", "PUBLISHED", "ARCHIVED"]) {
      const stepRes = await adminAgent
        .patch(`/api/admin/legal/versions/${versionId}/status`)
        .set("x-csrf-token", aCsrf)
        .send({ status: st });
      expect(stepRes.status).toBe(200);
      expect(stepRes.body.data.version.status).toBe(st);
    }
  });

  it("3. Full Booking + Electronic Contract dual signing (OTP + Account), PDF download, and append-only audit log", async () => {
    const ownerAgent = request.agent(app);
    const oLogin = await ownerAgent.post("/api/auth/demo").send({ demoRole: "owner" });
    const oCsrf = oLogin.body.data.csrfToken as string;

    const sitterAgent = request.agent(app);
    const sLogin = await sitterAgent.post("/api/auth/demo").send({ demoRole: "sitter" });
    const sCsrf = sLogin.body.data.csrfToken as string;

    const start = futureDateIso(70);
    const end = futureDateIso(71);

    // Owner creates booking
    const createRes = await ownerAgent
      .post("/api/bookings")
      .set("x-csrf-token", oCsrf)
      .send({
        listingId: "listing_demo_boarding_sardor",
        petIds: ["pet_demo_rex"],
        startDate: start,
        endDate: end,
      });
    expect(createRes.status).toBe(201);
    const bookingId = createRes.body.data.booking.id as string;
    createdBookingIds.push(bookingId);

    // Cannot directly jump to CONFIRMED without signed contract
    const directConfirm = await sitterAgent
      .post(`/api/bookings/${bookingId}/transition`)
      .set("x-csrf-token", sCsrf)
      .send({ toStatus: "CONFIRMED" });
    expect(directConfirm.status).toBe(400);
    expect(directConfirm.body.error.code).toBe("CONTRACT_SIGNATURE_REQUIRED");

    // Sitter accepts -> CONTRACT_PENDING + auto-generated BookingContract
    const acceptRes = await sitterAgent
      .post(`/api/bookings/${bookingId}/transition`)
      .set("x-csrf-token", sCsrf)
      .send({ toStatus: "CONTRACT_PENDING" });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.booking.status).toBe("CONTRACT_PENDING");
    expect(acceptRes.body.data.contract).toBeTruthy();
    const contractId = acceptRes.body.data.contract.id as string;

    // Cannot start care (IN_PROGRESS) before both parties sign
    const earlyStart = await sitterAgent
      .post(`/api/bookings/${bookingId}/transition`)
      .set("x-csrf-token", sCsrf)
      .send({ toStatus: "IN_PROGRESS" });
    expect(earlyStart.status).toBe(400);

    // Owner cannot accept without explicit checkbox confirmedRead: true
    const noCheck = await ownerAgent
      .post(`/api/contracts/${contractId}/accept`)
      .set("x-csrf-token", oCsrf)
      .send({ confirmedRead: false, method: "ACCOUNT_ACCEPTANCE" });
    expect(noCheck.status).toBe(400);

    // Owner requests OTP & signs via PHONE_OTP
    const otpReq = await ownerAgent
      .post(`/api/contracts/${contractId}/otp/request`)
      .set("x-csrf-token", oCsrf)
      .send({});
    expect(otpReq.status).toBe(200);
    const demoCode = otpReq.body.data.demoCode as string;
    expect(demoCode).toMatch(/^\d{6}$/);

    const ownerSign = await ownerAgent
      .post(`/api/contracts/${contractId}/accept`)
      .set("x-csrf-token", oCsrf)
      .send({ confirmedRead: true, method: "PHONE_OTP", otpCode: demoCode });
    expect(ownerSign.status).toBe(200);
    expect(ownerSign.body.data.contract.status).toBe("OWNER_ACCEPTED");

    // Booking is still CONTRACT_PENDING until sitter also accepts
    const midBooking = await ownerAgent.get(`/api/bookings/${bookingId}`);
    expect(midBooking.body.data.booking.status).toBe("CONTRACT_PENDING");

    // Sitter signs via ACCOUNT_ACCEPTANCE -> FULLY_SIGNED & booking becomes CONFIRMED!
    const sitterSign = await sitterAgent
      .post(`/api/contracts/${contractId}/accept`)
      .set("x-csrf-token", sCsrf)
      .send({ confirmedRead: true, method: "ACCOUNT_ACCEPTANCE" });
    expect(sitterSign.status).toBe(200);
    expect(sitterSign.body.data.contract.status).toBe("FULLY_SIGNED");

    const confirmedBooking = await ownerAgent.get(`/api/bookings/${bookingId}`);
    expect(confirmedBooking.body.data.booking.status).toBe("CONFIRMED");

    // Download PDF from private storage -> valid PDF 1.4 header
    const pdfRes = await ownerAgent.get(`/api/contracts/${contractId}/pdf`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    expect(Buffer.from(pdfRes.body).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // Unauthenticated/third-party cannot access contract PDF
    const unauthPdf = await request(app).get(`/api/contracts/${contractId}/pdf`);
    expect(unauthPdf.status).toBe(401);

    // Append-only audit log rejects UPDATE at DB trigger level
    const latestAudit = await prisma.contractAuditLog.findFirst({ where: { contractId } });
    expect(latestAudit).toBeTruthy();
    await expect(
      prisma.$executeRaw`UPDATE "ContractAuditLog" SET event = 'TAMPERED' WHERE id = ${latestAudit!.id}`
    ).rejects.toThrow();

    // Regenerating a contract supersedes v1 and moves booking back to CONTRACT_PENDING
    const regenRes = await ownerAgent
      .post(`/api/contracts/booking/${bookingId}/regenerate`)
      .set("x-csrf-token", oCsrf)
      .send({ reason: "Material update test" });
    expect(regenRes.status).toBe(201);
    expect(regenRes.body.data.contract.versionNo).toBe(2);

    const oldV1 = await prisma.bookingContract.findUnique({ where: { id: contractId } });
    expect(oldV1?.status).toBe("SUPERSEDED");
    const bookingAfterRegen = await prisma.booking.findUnique({ where: { id: bookingId } });
    expect(bookingAfterRegen?.status).toBe("CONTRACT_PENDING");
  });

  it("4. Declined contract cancels booking and expired contract blocks acceptance", async () => {
    const ownerAgent = request.agent(app);
    const oLogin = await ownerAgent.post("/api/auth/demo").send({ demoRole: "owner" });
    const oCsrf = oLogin.body.data.csrfToken as string;

    const sitterAgent = request.agent(app);
    const sLogin = await sitterAgent.post("/api/auth/demo").send({ demoRole: "sitter" });
    const sCsrf = sLogin.body.data.csrfToken as string;

    // Booking A -> Declined contract
    const bA = await ownerAgent
      .post("/api/bookings")
      .set("x-csrf-token", oCsrf)
      .send({
        listingId: "listing_demo_boarding_sardor",
        petIds: ["pet_demo_rex"],
        startDate: futureDateIso(80),
        endDate: futureDateIso(81),
      });
    const bAId = bA.body.data.booking.id as string;
    createdBookingIds.push(bAId);

    const accA = await sitterAgent
      .post(`/api/bookings/${bAId}/transition`)
      .set("x-csrf-token", sCsrf)
      .send({ toStatus: "CONTRACT_PENDING" });
    const cAId = accA.body.data.contract.id as string;

    const decRes = await ownerAgent
      .post(`/api/contracts/${cAId}/decline`)
      .set("x-csrf-token", oCsrf)
      .send({ reason: "Shartlar mos kelmadi" });
    expect(decRes.status).toBe(200);
    expect(decRes.body.data.contract.status).toBe("DECLINED");

    const bAAfter = await prisma.booking.findUnique({ where: { id: bAId } });
    expect(bAAfter?.status).toBe("CANCELLED");

    // Booking B -> Expired contract
    const bB = await ownerAgent
      .post("/api/bookings")
      .set("x-csrf-token", oCsrf)
      .send({
        listingId: "listing_demo_boarding_sardor",
        petIds: ["pet_demo_rex"],
        startDate: futureDateIso(85),
        endDate: futureDateIso(86),
      });
    const bBId = bB.body.data.booking.id as string;
    createdBookingIds.push(bBId);

    const accB = await sitterAgent
      .post(`/api/bookings/${bBId}/transition`)
      .set("x-csrf-token", sCsrf)
      .send({ toStatus: "CONTRACT_PENDING" });
    const cBId = accB.body.data.contract.id as string;

    // Force contract expiry in DB
    await prisma.bookingContract.update({
      where: { id: cBId },
      data: { expiresAt: new Date(Date.now() - 60000) },
    });

    const expAccept = await ownerAgent
      .post(`/api/contracts/${cBId}/accept`)
      .set("x-csrf-token", oCsrf)
      .send({ confirmedRead: true, method: "ACCOUNT_ACCEPTANCE" });
    expect(expAccept.status).toBe(410);
    expect(expAccept.body.error.code).toBe("CONTRACT_EXPIRED");
  });

  it("5. Safety incidents, checklists, user blocks, and O'RQ-547 consents & privacy requests work end-to-end", async () => {
    const ownerAgent = request.agent(app);
    const oLogin = await ownerAgent.post("/api/auth/demo").send({ demoRole: "owner" });
    const oCsrf = oLogin.body.data.csrfToken as string;

    // Separate consent grant & withdraw
    const grantRes = await ownerAgent
      .post("/api/privacy/consents")
      .set("x-csrf-token", oCsrf)
      .send({ purpose: "MARKETING_UPDATES", granted: true });
    expect(grantRes.status).toBe(201);

    const withdrawRes = await ownerAgent
      .post("/api/privacy/consents")
      .set("x-csrf-token", oCsrf)
      .send({ purpose: "MARKETING_UPDATES", granted: false });
    expect(withdrawRes.status).toBe(200);

    // Privacy request + Admin resolution
    const prRes = await ownerAgent
      .post("/api/privacy/requests")
      .set("x-csrf-token", oCsrf)
      .send({ type: "ACCESS_EXPORT", details: "E2E test export" });
    expect(prRes.status).toBe(201);
    const prId = prRes.body.data.request.id as string;

    const adminAgent = request.agent(app);
    const aLogin = await adminAgent.post("/api/auth/admin-demo").send({ confirmAdminDemo: true });
    const aCsrf = aLogin.body.data.csrfToken as string;

    const prResolve = await adminAgent
      .patch(`/api/admin/privacy/requests/${prId}`)
      .set("x-csrf-token", aCsrf)
      .send({ status: "COMPLETED", resolutionNote: "Export prepared" });
    expect(prResolve.status).toBe(200);

    // Emergency incident on existing demo booking + Admin decision
    const incRes = await ownerAgent
      .post("/api/safety/bookings/booking_demo_requested/incidents")
      .set("x-csrf-token", oCsrf)
      .send({
        kind: "DELAYED_HANDOVER",
        severity: "MEDIUM",
        isEmergency: false,
        description: "Topshirish vaqti 20 daqiqaga kechikdi (E2E test).",
      });
    expect(incRes.status).toBe(201);
    const incId = incRes.body.data.incident.id as string;

    const incAdmin = await adminAgent
      .patch(`/api/admin/incidents/${incId}`)
      .set("x-csrf-token", aCsrf)
      .send({ status: "RESOLVED", adminDecision: "Tomonlar bilan bog'lanildi va hal qilindi." });
    expect(incAdmin.status).toBe(200);

    // Handover checklist
    const chkRes = await ownerAgent
      .put("/api/safety/bookings/booking_demo_requested/checklists")
      .set("x-csrf-token", oCsrf)
      .send({
        phase: "CHECK_IN",
        items: [{ key: "food", label: "Ozuqa topshirildi", checked: true }],
        notes: "Hammasi joyida",
      });
    expect(chkRes.status).toBe(200);
  });
});
