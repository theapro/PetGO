import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/server/app";
import { env } from "../src/server/config/env";
import { prisma } from "../src/server/db/prisma";
import { seedDatabase } from "../prisma/seed";

const app = createApp();

function extractCsrfFromCookies(setCookieHeader: string | string[] | undefined): string {
  if (!setCookieHeader) return "";
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const cookie of list) {
    const match = cookie.match(/petgo_csrf=([^;]+)/);
    if (match) return decodeURIComponent(match[1]);
  }
  return "";
}

function futureDateIso(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toISOString().slice(0, 10);
}

describe("PetGO End-to-End API, Security & Business Rules", () => {
  const createdBookingIds: string[] = [];
  const createdListingIds: string[] = [];
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    await seedDatabase();
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (createdListingIds.length > 0) {
      await prisma.serviceListing.deleteMany({ where: { id: { in: createdListingIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it("1. Demo Owner login establishes persistent DB session, enforces CSRF, and logs out cleanly", async () => {
    const agent = request.agent(app);

    const loginRes = await agent.post("/api/auth/demo").send({ demoRole: "owner" });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.demoKey).toBe("demo_owner");
    expect(loginRes.body.data.user.isDemo).toBe(true);
    const csrf = loginRes.body.data.csrfToken || extractCsrfFromCookies(loginRes.headers["set-cookie"]);
    expect(csrf).toBeTruthy();

    // Session persists across requests
    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.authenticated).toBe(true);
    expect(meRes.body.data.user.fullName).toBe("Aziza Karimova");

    // Mutating request without CSRF header is blocked
    const noCsrfRes = await agent.patch("/api/auth/mode").send({ mode: "SITTER" });
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.body.error.code).toBe("CSRF_INVALID");

    // Mutating request with CSRF succeeds
    const modeRes = await agent
      .patch("/api/auth/mode")
      .set("x-csrf-token", csrf)
      .send({ mode: "OWNER" });
    expect(modeRes.status).toBe(200);

    // Logout revokes session
    const logoutRes = await agent.post("/api/auth/logout").set("x-csrf-token", csrf);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get("/api/auth/me");
    expect(afterLogout.body.data.authenticated).toBe(false);
  });

  it("2. Rejects arbitrary admin role on user demo endpoint and respects DEMO_MODE=false", async () => {
    const badRole = await request(app).post("/api/auth/demo").send({ demoRole: "admin" });
    expect(badRole.status).toBe(400);

    const prev = env.demoMode;
    try {
      env.demoMode = false;
      const disabledUser = await request(app).post("/api/auth/demo").send({ demoRole: "owner" });
      expect(disabledUser.status).toBe(403);
      expect(disabledUser.body.error.code).toBe("DEMO_MODE_DISABLED");

      const disabledAdmin = await request(app).post("/api/auth/admin-demo").send({});
      expect(disabledAdmin.status).toBe(403);
    } finally {
      env.demoMode = prev;
    }
  });

  it("3. Enforces RBAC and IDOR protection across owner, sitter, and admin endpoints", async () => {
    // Unauthenticated
    const unauthAdmin = await request(app).get("/api/admin/overview");
    expect(unauthAdmin.status).toBe(401);

    const unauthPets = await request(app).get("/api/pets");
    expect(unauthPets.status).toBe(401);

    // Demo owner cannot access admin routes
    const ownerAgent = request.agent(app);
    const ownerLogin = await ownerAgent.post("/api/auth/demo").send({ demoRole: "owner" });
    const ownerCsrf = ownerLogin.body.data.csrfToken;

    const forbiddenAdmin = await ownerAgent.get("/api/admin/overview");
    expect(forbiddenAdmin.status).toBe(403);

    // Demo sitter cannot archive Demo owner's pet (IDOR)
    const sitterAgent = request.agent(app);
    const sitterLogin = await sitterAgent.post("/api/auth/demo").send({ demoRole: "sitter" });
    const sitterCsrf = sitterLogin.body.data.csrfToken;

    const idorPet = await sitterAgent
      .delete("/api/pets/pet_demo_rex")
      .set("x-csrf-token", sitterCsrf);
    expect(idorPet.status).toBe(403);

    // Demo owner can read own pets
    const ownPets = await ownerAgent.get("/api/pets");
    expect(ownPets.status).toBe(200);
    expect(ownPets.body.data.pets.length).toBeGreaterThanOrEqual(2);
    expect(ownerCsrf).toBeTruthy();
  });

  it("4. Enforces Demo Isolation against non-demo real users", async () => {
    const regAgent = request.agent(app);
    const uniqueEmail = `real_${Date.now()}@petgo.uz`;
    const regRes = await regAgent.post("/api/auth/register").send({
      fullName: "Real User",
      email: uniqueEmail,
      password: "StrongPassword!123",
      city: "Toshkent",
    });
    expect(regRes.status).toBe(201);
    const realUserId = regRes.body.data.user.id as string;
    createdUserIds.push(realUserId);

    // Demo owner cannot start conversation with real user
    const demoOwner = request.agent(app);
    const dLogin = await demoOwner.post("/api/auth/demo").send({ demoRole: "owner" });
    const dCsrf = dLogin.body.data.csrfToken;

    const crossChat = await demoOwner
      .post("/api/conversations")
      .set("x-csrf-token", dCsrf)
      .send({ recipientUserId: realUserId, initialMessage: "Salom" });
    expect(crossChat.status).toBe(403);
    expect(crossChat.body.error.code).toBe("DEMO_ISOLATION_VIOLATION");

    // Demo admin cannot suspend real user
    const demoAdmin = request.agent(app);
    const aLogin = await demoAdmin.post("/api/auth/admin-demo").send({ confirmAdminDemo: true });
    const aCsrf = aLogin.body.data.csrfToken;

    const crossAdmin = await demoAdmin
      .patch(`/api/admin/users/${realUserId}/status`)
      .set("x-csrf-token", aCsrf)
      .send({ status: "SUSPENDED", reason: "Test isolation" });
    expect(crossAdmin.status).toBe(403);
    expect(crossAdmin.body.error.code).toBe("DEMO_ISOLATION_VIOLATION");
  });

  it("5. End-to-End Owner Booking -> Conflict Rejection -> Completion -> Single Review", async () => {
    const ownerAgent = request.agent(app);
    const loginRes = await ownerAgent.post("/api/auth/demo").send({ demoRole: "owner" });
    const csrf = loginRes.body.data.csrfToken;

    // Search published verified sitters for dogs
    const searchRes = await ownerAgent.get(
      "/api/public/listings?city=Toshkent&species=DOG&verifiedOnly=true"
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items.length).toBeGreaterThanOrEqual(1);

    const targetListingId = "listing_demo_boarding_sardor";
    const start = futureDateIso(35);
    const end = futureDateIso(36);

    // Create booking (server calculates totals)
    const createRes = await ownerAgent
      .post("/api/bookings")
      .set("x-csrf-token", csrf)
      .send({
        listingId: targetListingId,
        petIds: ["pet_demo_rex"],
        startDate: start,
        endDate: end,
        handoverType: "AT_SITTER",
        selectedAddOnIds: ["daily_photo_report"],
      });

    expect(createRes.status).toBe(201);
    const bookingId = createRes.body.data.booking.id as string;
    createdBookingIds.push(bookingId);
    expect(createRes.body.data.booking.priceBreakdown.isDemoTransaction).toBe(true);
    expect(createRes.body.data.booking.priceBreakdown.totalPayableUzs).toBeGreaterThan(0);

    // Capacity is 3; create 2 more then 4th should fail with 409 BOOKING_CONFLICT
    const b2 = await ownerAgent
      .post("/api/bookings")
      .set("x-csrf-token", csrf)
      .send({
        listingId: targetListingId,
        petIds: ["pet_demo_rex"],
        startDate: start,
        endDate: end,
      });
    expect(b2.status).toBe(201);
    createdBookingIds.push(b2.body.data.booking.id);

    const b3 = await ownerAgent
      .post("/api/bookings")
      .set("x-csrf-token", csrf)
      .send({
        listingId: targetListingId,
        petIds: ["pet_demo_rex"],
        startDate: start,
        endDate: end,
      });
    expect(b3.status).toBe(201);
    createdBookingIds.push(b3.body.data.booking.id);

    const bConflict = await ownerAgent
      .post("/api/bookings")
      .set("x-csrf-token", csrf)
      .send({
        listingId: targetListingId,
        petIds: ["pet_demo_rex"],
        startDate: start,
        endDate: end,
      });
    expect(bConflict.status).toBe(409);
    expect(bConflict.body.error.code).toBe("BOOKING_CONFLICT");

    // Advance demo booking through controlled demo workflow to COMPLETED
    for (let i = 0; i < 3; i++) {
      const adv = await ownerAgent
        .post(`/api/bookings/${bookingId}/demo-advance`)
        .set("x-csrf-token", csrf);
      expect(adv.status).toBe(200);
    }

    const detail = await ownerAgent.get(`/api/bookings/${bookingId}`);
    expect(detail.body.data.booking.status).toBe("COMPLETED");

    // Leave review
    const rev = await ownerAgent
      .post(`/api/bookings/${bookingId}/review`)
      .set("x-csrf-token", csrf)
      .send({ rating: 5, comment: "Juda ajoyib xizmat, Rex juda xursand qaytdi!" });
    expect(rev.status).toBe(201);

    // Duplicate review rejected
    const dupRev = await ownerAgent
      .post(`/api/bookings/${bookingId}/review`)
      .set("x-csrf-token", csrf)
      .send({ rating: 4, comment: "Ikkinchi marta baho yuborishga urinish." });
    expect(dupRev.status).toBe(409);
  });

  it("6. Sitter availability blocking & earnings summary work", async () => {
    const sitterAgent = request.agent(app);
    const loginRes = await sitterAgent.post("/api/auth/demo").send({ demoRole: "sitter" });
    const csrf = loginRes.body.data.csrfToken;

    const blockedDate = futureDateIso(45);
    const blockRes = await sitterAgent
      .put("/api/sitter/listings/listing_demo_walking_sardor/availability")
      .set("x-csrf-token", csrf)
      .send({ dates: [{ date: blockedDate, isAvailable: false, note: "Band kun" }] });
    expect(blockRes.status).toBe(200);

    // Owner tries to book blocked date -> rejected
    const ownerAgent = request.agent(app);
    const oLogin = await ownerAgent.post("/api/auth/demo").send({ demoRole: "owner" });
    const oCsrf = oLogin.body.data.csrfToken;

    const failBook = await ownerAgent
      .post("/api/bookings")
      .set("x-csrf-token", oCsrf)
      .send({
        listingId: "listing_demo_walking_sardor",
        petIds: ["pet_demo_rex"],
        startDate: blockedDate,
        endDate: blockedDate,
      });
    expect(failBook.status).toBe(409);
    expect(failBook.body.error.code).toBe("DATE_BLOCKED");

    const earnRes = await sitterAgent.get("/api/sitter/earnings");
    expect(earnRes.status).toBe(200);
    expect(earnRes.body.data.summary.isDemo).toBe(true);
    expect(earnRes.body.data.summary.completedNetUzs).toBeGreaterThan(0);
  });

  it("7. Admin Demo Login, Moderation, Commission Update, and Audit Log", async () => {
    const adminAgent = request.agent(app);
    const loginRes = await adminAgent
      .post("/api/auth/admin-demo")
      .send({ confirmAdminDemo: true });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe("SUPER_ADMIN");
    const csrf = loginRes.body.data.csrfToken;

    const overview = await adminAgent.get("/api/admin/overview");
    expect(overview.status).toBe(200);
    expect(overview.body.data.metrics.totalUsers).toBeGreaterThanOrEqual(4);

    // Update commission settings
    const commRes = await adminAgent
      .put("/api/admin/settings/commission")
      .set("x-csrf-token", csrf)
      .send({ ownerFeeBps: 500, sitterCommissionBps: 1200, notes: "E2E test check" });
    expect(commRes.status).toBe(200);

    // Audit log contains our action
    const auditRes = await adminAgent.get("/api/admin/audit-logs");
    expect(auditRes.status).toBe(200);
    const actions = auditRes.body.data.logs.map((l: { action: string }) => l.action);
    expect(actions).toContain("ADMIN_DEMO_LOGIN");
    expect(actions).toContain("COMMISSION_UPDATED");
  });
});
