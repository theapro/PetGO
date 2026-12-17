import dotenv from "dotenv";

dotenv.config({ quiet: true });

function boolEnv(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  return raw.toLowerCase() === "true";
}

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: intEnv("PORT", 4000),
  appUrl: process.env.APP_URL || "http://localhost:3000",
  sessionSecret: process.env.SESSION_SECRET || "dev-only-insecure-fallback-change-me",
  sessionTtlHours: intEnv("SESSION_TTL_HOURS", 168),
  cookieSecure: boolEnv("COOKIE_SECURE", process.env.NODE_ENV === "production"),
  demoMode: boolEnv("DEMO_MODE", true),
  defaultTimezone: process.env.DEFAULT_TIMEZONE || "Asia/Tashkent",
  defaultCurrency: process.env.DEFAULT_CURRENCY || "UZS",
  paymentProvider: process.env.PAYMENT_PROVIDER || "demo_sandbox",
  smsProvider: process.env.SMS_PROVIDER || "demo_mock",
  otpProvider: process.env.OTP_PROVIDER || "demo_mock",
  esignProvider: process.env.ESIGN_PROVIDER || "none",
  insuranceProvider: process.env.INSURANCE_PROVIDER || "none",
  storageDriver: process.env.STORAGE_DRIVER || "local",
  /**
   * Uzbekistan Personal Data Law (O'RQ-547, Art. 27-1) residency configuration:
   * allows pointing private identity documents, contracts, and personal data storage
   * to servers physically located within the Republic of Uzbekistan.
   */
  dataStorageRegion: process.env.DATA_STORAGE_REGION || "uz-tashkent-local",
  privateStorageDir: process.env.PRIVATE_STORAGE_DIR || "",
  contractExpiryHours: intEnv("CONTRACT_EXPIRY_HOURS", 48),
};
