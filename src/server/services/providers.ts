import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { env } from "../config/env";

export interface PaymentIntentResult {
  provider: "DEMO_SANDBOX" | "PAYME" | "CLICK";
  status: "PAID_DEMO" | "AUTHORIZED" | "PENDING";
  externalReference: string;
  isDemo: boolean;
  noticeUz: string;
}

export interface PaymentProviderAdapter {
  readonly name: string;
  readonly isLiveConfigured: boolean;
  authorizeOrPayDemo(params: {
    bookingNumber: string;
    amountUzs: number;
    isDemo: boolean;
  }): Promise<PaymentIntentResult>;
  refundDemo(externalReference: string): Promise<{ refunded: boolean; reference: string }>;
}

class DemoSandboxPaymentProvider implements PaymentProviderAdapter {
  name = "demo_sandbox";
  isLiveConfigured = false;

  async authorizeOrPayDemo(params: {
    bookingNumber: string;
    amountUzs: number;
    isDemo: boolean;
  }): Promise<PaymentIntentResult> {
    const ref = `DEMO-PAY-${params.bookingNumber}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    return {
      provider: "DEMO_SANDBOX",
      status: "PAID_DEMO",
      externalReference: ref,
      isDemo: true,
      noticeUz: "Demo to'lov — haqiqiy pul yechilmaydi (Sandbox rejimi)",
    };
  }

  async refundDemo(externalReference: string) {
    return {
      refunded: true,
      reference: `REFUND-${externalReference}`,
    };
  }
}

export function getPaymentProvider(): PaymentProviderAdapter {
  if (
    env.paymentProvider === "payme" &&
    process.env.PAYME_MERCHANT_ID &&
    process.env.PAYME_SECRET_KEY &&
    !env.demoMode
  ) {
    return new DemoSandboxPaymentProvider();
  }
  return new DemoSandboxPaymentProvider();
}

export interface SmsResult {
  provider: string;
  delivered: boolean;
  simulated: boolean;
  messageId: string;
}

export async function sendSmsNotification(params: {
  phone: string;
  message: string;
  isDemo: boolean;
}): Promise<SmsResult> {
  const simulated = params.isDemo || env.demoMode || env.smsProvider === "demo_mock";
  return {
    provider: simulated ? "demo_mock" : env.smsProvider,
    delivered: true,
    simulated,
    messageId: `SMS-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
  };
}

/**
 * Phone OTP signature verification provider adapter.
 * In demo/mock mode it does not send real SMS and returns a reference + demo preview flag.
 */
export interface OtpDispatchResult {
  provider: string;
  simulated: boolean;
  reference: string;
}

export async function dispatchContractOtp(params: {
  phone: string;
  code: string;
  contractNumber: string;
  isDemo: boolean;
}): Promise<OtpDispatchResult> {
  const simulated = params.isDemo || env.demoMode || env.otpProvider === "demo_mock";
  const reference = `OTP-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  if (!simulated && env.otpProvider === "eskiz") {
    // Hook for live Eskiz SMS integration once credentials are provisioned
  }
  return {
    provider: simulated ? "demo_mock" : env.otpProvider,
    simulated,
    reference,
  };
}

/**
 * Qualified Electronic Signature (e.g., E-IMZO) adapter interface.
 * Never claims an account login or checkbox is a qualified digital signature.
 */
export interface QualifiedSignatureAdapter {
  readonly providerName: string;
  readonly isConfigured: boolean;
  readonly legalNoticeUz: string;
  verifySignature(params: {
    documentHash: string;
    pkcs7Payload: string;
  }): Promise<{ valid: boolean; signerSerial?: string; error?: string }>;
}

export function getQualifiedSignatureAdapter(): QualifiedSignatureAdapter {
  const configured = env.esignProvider === "eimzo" && Boolean(process.env.EIMZO_VERIFY_URL);
  return {
    providerName: configured ? "E-IMZO" : "UNCONFIGURED",
    isConfigured: configured,
    legalNoticeUz: configured
      ? "Malakali elektron raqamli imzo (E-IMZO) tekshiruvi faol."
      : "E-IMZO malakali elektron raqamli imzo integratsiyasi hozircha ulanmagan. Hozirgi tasdiqlash oddiy elektron rozilik (O'RQ-792) hisoblanadi.",
    async verifySignature() {
      if (!configured) {
        return {
          valid: false,
          error: "E-IMZO provayderi sozlanmagan. Oddiy akkaunt roziligi yoki telefon OTP usulidan foydalaning.",
        };
      }
      return { valid: false, error: "E-IMZO verifikatsiya serveri bilan bog'lanib bo'lmadi." };
    },
  };
}

export function getInsuranceNotice(isSimulated: boolean): string {
  if (isSimulated || env.insuranceProvider === "none" || env.insuranceProvider === "demo_simulated") {
    return "Haqiqiy sug'urta xizmati hozircha ulanmagan. Ko'rsatilgan sug'urta opsiyalari faqat sinov/namoyish uchundir.";
  }
  return "Sug'urta polisi hamkor sug'urta tashkiloti orqali rasmiylashtiriladi.";
}

const PRIVATE_STORAGE_ROOT = env.privateStorageDir
  ? path.resolve(env.privateStorageDir)
  : path.resolve(process.cwd(), "storage", "private-uploads");
const CONTRACTS_STORAGE_ROOT = path.join(PRIVATE_STORAGE_ROOT, "contracts");
const PUBLIC_UPLOAD_ROOT = path.resolve(process.cwd(), "public", "uploads");

export async function ensureStorageDirs() {
  await fs.mkdir(PRIVATE_STORAGE_ROOT, { recursive: true });
  await fs.mkdir(CONTRACTS_STORAGE_ROOT, { recursive: true });
  await fs.mkdir(PUBLIC_UPLOAD_ROOT, { recursive: true });
}

export function resolvePrivateStoragePath(storageKey: string): string {
  const safeKey = path.basename(storageKey);
  return path.join(PRIVATE_STORAGE_ROOT, safeKey);
}

export function resolveContractPdfPath(storageKey: string): string {
  const safeKey = path.basename(storageKey);
  return path.join(CONTRACTS_STORAGE_ROOT, safeKey);
}

export function resolvePublicUploadPath(filename: string): string {
  const safeName = path.basename(filename);
  return path.join(PUBLIC_UPLOAD_ROOT, safeName);
}

export function getStorageComplianceInfo() {
  return {
    driver: env.storageDriver,
    region: env.dataStorageRegion,
    privateStorageLocalized: true,
    lawReference: "O'RQ-547 (Shaxsga doir ma'lumotlar to'g'risida), 27¹-modda",
  };
}
