import { z } from "zod";

export const petSpeciesEnum = z.enum(["DOG", "CAT", "BIRD", "RABBIT", "OTHER"]);
export const petSizeEnum = z.enum(["SMALL", "MEDIUM", "LARGE"]);
export const priceUnitEnum = z.enum(["PER_DAY", "PER_NIGHT", "PER_VISIT", "PER_WALK"]);
export const cancellationPolicyEnum = z.enum(["FLEXIBLE", "MODERATE", "STRICT"]);
export const handoverTypeEnum = z.enum(["AT_SITTER", "AT_OWNER", "PICKUP"]);

export const demoLoginSchema = z.object({
  demoRole: z.enum(["owner", "sitter"]),
});

export const adminDemoLoginSchema = z.object({
  confirmAdminDemo: z.literal(true).optional(),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Ism kamida 2 ta belgidan iborat bo'lishi kerak").max(100),
  email: z.string().trim().email("Email noto'g'ri formatda").optional().or(z.literal("")),
  phone: z.string().trim().min(7, "Telefon raqam noto'g'ri").max(20).optional().or(z.literal("")),
  password: z.string().min(8, "Parol kamida 8 ta belgidan iborat bo'lishi kerak").max(128),
  city: z.string().trim().min(2).max(60).default("Toshkent"),
  district: z.string().trim().max(60).optional(),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Email yoki telefon kiriting"),
  password: z.string().min(1, "Parol kiriting"),
});

export const petInputSchema = z.object({
  name: z.string().trim().min(1, "Hayvon ismini kiriting").max(80),
  species: petSpeciesEnum,
  breed: z.string().trim().max(80).optional().nullable(),
  ageMonths: z.coerce.number().int().min(0).max(480).optional().nullable(),
  size: petSizeEnum.default("MEDIUM"),
  weightKg: z.coerce.number().min(0.1).max(150).optional().nullable(),
  photoUrl: z.string().trim().max(500).optional().nullable(),
  temperament: z.string().trim().max(300).optional().nullable(),
  feedingInstructions: z.string().trim().max(1000).optional().nullable(),
  healthNotes: z.string().trim().max(1000).optional().nullable(),
  medicationInstructions: z.string().trim().max(1000).optional().nullable(),
  allergies: z.string().trim().max(1000).optional().nullable(),
  vaccinations: z.string().trim().max(1000).optional().nullable(),
  behaviorRisks: z.string().trim().max(1000).optional().nullable(),
  emergencyVetName: z.string().trim().max(120).optional().nullable(),
  emergencyVetPhone: z.string().trim().max(40).optional().nullable(),
});

export const sitterProfileInputSchema = z.object({
  headline: z.string().trim().min(10, "Sarlavha kamida 10 ta belgi bo'lishi kerak").max(160),
  bio: z.string().trim().min(20, "Tavsif kamida 20 ta belgi bo'lishi kerak").max(2000),
  yearsExperience: z.coerce.number().int().min(0).max(50),
  city: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  serviceRadiusKm: z.coerce.number().int().min(1).max(100).default(5),
  homeType: z.string().trim().min(2).max(80),
  hasYard: z.boolean().default(false),
  hasOwnPets: z.boolean().default(false),
  acceptsPetTypes: z.array(petSpeciesEnum).min(1, "Kamida bitta hayvon turini tanlang"),
  acceptsPetSizes: z.array(petSizeEnum).min(1, "Kamida bitta o'lchamni tanlang"),
  houseRules: z.string().trim().max(1000).optional().nullable(),
  referencesText: z.string().trim().max(1000).optional().nullable(),
});

export const listingInputSchema = z.object({
  categoryId: z.string().min(1),
  title: z.string().trim().min(5, "E'lon sarlavhasi kamida 5 ta belgi").max(140),
  description: z.string().trim().min(20, "Tavsif kamida 20 ta belgi").max(3000),
  city: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  pricePerUnitUzs: z.coerce.number().int().min(10000, "Minimal narx 10 000 so'm").max(20000000),
  priceUnit: priceUnitEnum.default("PER_DAY"),
  capacity: z.coerce.number().int().min(1).max(20).default(2),
  acceptedSpecies: z.array(petSpeciesEnum).min(1),
  acceptedSizes: z.array(petSizeEnum).min(1),
  cancellationPolicy: cancellationPolicyEnum.default("MODERATE"),
  terms: z.string().trim().max(1000).optional().nullable(),
  photoUrls: z.array(z.string().trim().max(500)).max(8).optional(),
  publishNow: z.boolean().optional(),
});

export const careRequestInputSchema = z.object({
  categoryId: z.string().min(1),
  title: z.string().trim().min(5).max(140),
  description: z.string().trim().min(15).max(2500),
  petIds: z.array(z.string().min(1)).min(1, "Kamida bitta uy hayvonini tanlang"),
  species: petSpeciesEnum,
  city: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  budgetUzs: z.coerce.number().int().min(10000).max(50000000).optional().nullable(),
});

export const careResponseInputSchema = z.object({
  listingId: z.string().optional().nullable(),
  proposedPriceUzs: z.coerce.number().int().min(10000).max(50000000),
  message: z.string().trim().min(10).max(1500),
});

export const bookingCreateSchema = z.object({
  listingId: z.string().min(1),
  petIds: z.array(z.string().min(1)).min(1, "Kamida bitta hayvon tanlang"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  handoverType: handoverTypeEnum.default("AT_SITTER"),
  handoverAddress: z.string().trim().max(300).optional().nullable(),
  specialInstructions: z.string().trim().max(1500).optional().nullable(),
  selectedAddOnIds: z.array(z.string()).default([]),
  insurancePackageId: z.string().optional().nullable(),
  careRequestId: z.string().optional().nullable(),
});

export const reviewCreateSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(10, "Izoh kamida 10 ta belgi bo'lishi kerak").max(1500),
});

export const reportCreateSchema = z.object({
  targetType: z.enum(["USER", "LISTING", "REVIEW", "MESSAGE", "BOOKING"]),
  targetId: z.string().min(1),
  reason: z.string().trim().min(4).max(200),
  details: z.string().trim().max(1500).optional().nullable(),
});

export const emergencyContactSchema = z.object({
  name: z.string().trim().min(2, "Ism kiriting").max(100),
  phone: z.string().trim().min(7, "Telefon raqam kiriting").max(30),
  relation: z.string().trim().max(60).optional().nullable(),
  isPrimary: z.boolean().default(false),
});

export const incidentReportSchema = z.object({
  kind: z.enum([
    "PET_INJURY",
    "SUDDEN_ILLNESS",
    "MISSING_PET",
    "BEHAVIOR_ISSUE",
    "PROPERTY_DAMAGE",
    "DELAYED_HANDOVER",
    "COMMUNICATION_FAILURE",
    "OTHER",
  ]),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  isEmergency: z.boolean().default(false),
  description: z.string().trim().min(10, "Hodisa tafsilotini kamida 10 ta belgi bilan yozing").max(2500),
});

export const handoverChecklistSchema = z.object({
  phase: z.enum(["CHECK_IN", "CHECK_OUT"]),
  items: z.array(
    z.object({
      key: z.string().min(1).max(60),
      label: z.string().min(1).max(160),
      checked: z.boolean(),
    })
  ),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const consentGrantSchema = z.object({
  purpose: z.enum([
    "PERSONAL_DATA_CORE",
    "MARKETING_UPDATES",
    "ANALYTICS_IMPROVEMENT",
    "PARTNER_SERVICES_SHARE",
  ]),
  granted: z.boolean(),
  documentVersionId: z.string().optional().nullable(),
});

export const privacyRequestSchema = z.object({
  type: z.enum(["ACCESS_EXPORT", "CORRECTION", "DELETION", "CONSENT_WITHDRAWAL"]),
  details: z.string().trim().max(1500).optional().nullable(),
});
