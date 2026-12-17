export const APP_TIMEZONE = "Asia/Tashkent";
export const APP_CURRENCY = "UZS";

export const CITIES = ["Toshkent", "Samarqand", "Buxoro", "Farg'ona"] as const;

export const DISTRICTS_BY_CITY: Record<string, string[]> = {
  Toshkent: [
    "Chilonzor",
    "Yunusobod",
    "Mirzo Ulug'bek",
    "Yakkasaroy",
    "Mirobod",
    "Shayxontohur",
    "Olmazor",
    "Yashnobod",
    "Sergeli",
    "Uchtepa",
  ],
  Samarqand: ["Markaz", "Siyob", "Bog'ishamol"],
  Buxoro: ["Markaz", "Kogon", "G'ijduvon"],
  "Farg'ona": ["Markaz", "Marg'ilon", "Quvasoy"],
};

export const PET_SPECIES_LABELS: Record<string, string> = {
  DOG: "It",
  CAT: "Mushuk",
  BIRD: "Qush",
  RABBIT: "Quyon",
  OTHER: "Boshqa",
};

export const PET_SIZE_LABELS: Record<string, string> = {
  SMALL: "Kichik (10 kg gacha)",
  MEDIUM: "O'rta (10–25 kg)",
  LARGE: "Katta (25 kg dan yuqori)",
};

export const PRICE_UNIT_LABELS: Record<string, string> = {
  PER_DAY: "kuniga",
  PER_NIGHT: "tuniga",
  PER_VISIT: "tashrif uchun",
  PER_WALK: "sayr uchun",
};

export const CANCELLATION_POLICY_LABELS: Record<string, { label: string; description: string }> = {
  FLEXIBLE: {
    label: "Moslashuvchan",
    description: "Bandlov boshlanishidan 24 soat oldin bepul bekor qilish mumkin.",
  },
  MODERATE: {
    label: "O'rtacha",
    description: "Bandlovdan 48 soat oldin to'liq qaytarish, kechroq 50% ushlab qolinadi.",
  },
  STRICT: {
    label: "Qat'iy",
    description: "Bandlovdan 5 kun oldin 50% qaytarish, undan kech qaytarilmaydi.",
  },
};

export const HANDOVER_TYPE_LABELS: Record<string, string> = {
  AT_SITTER: "Sitter uyida",
  AT_OWNER: "Egasi uyida",
  PICKUP: "Olib ketish / Yetkazish",
};

export const BOOKING_STATUS_LABELS: Record<string, string> = {
  REQUESTED: "So'rov yuborilgan",
  ACCEPTED: "Sitter qabul qildi",
  CONTRACT_PENDING: "Shartnoma kutilmoqda",
  CONFIRMED: "Tasdiqlangan",
  DECLINED: "Rad etilgan",
  CANCELLED: "Bekor qilingan",
  IN_PROGRESS: "Jarayonda",
  COMPLETED: "Yakunlangan",
  DISPUTED: "Nizoli holat",
};

export const VERIFICATION_STATUS_LABELS: Record<string, string> = {
  UNVERIFIED: "Tasdiqlanmagan",
  PENDING: "Kutilmoqda",
  UNDER_REVIEW: "Tekshiruv jarayonida",
  VERIFIED: "Tasdiqlangan",
  REJECTED: "Rad etilgan",
  RESUBMISSION_REQUIRED: "Qayta topshirish kerak",
};

export const CONTRACT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Qoralama",
  SENT: "Yuborilgan",
  OWNER_ACCEPTED: "Egasi tasdiqladi",
  SITTER_ACCEPTED: "Sitter tasdiqladi",
  FULLY_SIGNED: "Ikki tomonlama tasdiqlangan",
  DECLINED: "Rad etilgan",
  EXPIRED: "Muddati tugagan",
  SUPERSEDED: "Yangi versiyaga almashtirilgan",
  CANCELLED: "Bekor qilingan",
};

export const LEGAL_DOC_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Qoralama",
  UNDER_REVIEW: "Tekshiruvda",
  APPROVED: "Tasdiqlangan",
  PUBLISHED: "E'lon qilingan",
  ARCHIVED: "Arxivlangan",
};

export const SIGN_METHOD_LABELS: Record<string, string> = {
  ACCOUNT_ACCEPTANCE: "Akkaunt orqali oddiy elektron rozilik (O'RQ-792)",
  PHONE_OTP: "Telefon OTP kodi bilan tasdiqlangan elektron rozilik",
  QUALIFIED_ESIGNATURE: "Malakali elektron raqamli imzo (E-IMZO)",
};

export const INCIDENT_KIND_LABELS: Record<string, string> = {
  PET_INJURY: "Hayvon shikastlanishi",
  SUDDEN_ILLNESS: "To'satdan kasallik",
  MISSING_PET: "Hayvon yo'qolishi",
  BEHAVIOR_ISSUE: "Kutilmagan xulq-atvor muammosi",
  PROPERTY_DAMAGE: "Mulkka zarar",
  DELAYED_HANDOVER: "Kechikkan topshirish",
  COMMUNICATION_FAILURE: "Aloqa uzilishi",
  OTHER: "Boshqa hodisa",
};

export const CONSENT_PURPOSE_LABELS: Record<string, { label: string; required: boolean; description: string }> = {
  PERSONAL_DATA_CORE: {
    label: "Asosiy shaxsga doir ma'lumotlarni qayta ishlash",
    required: true,
    description: "Akkaunt yuritish, bandlovlar va elektron shartnomalar uchun zarur (O'RQ-547).",
  },
  MARKETING_UPDATES: {
    label: "Yangiliklar va foydali takliflar (ixtiyoriy)",
    required: false,
    description: "Platforma yangiliklari va tavsiyalarini olish uchun alohida ixtiyoriy rozilik.",
  },
  ANALYTICS_IMPROVEMENT: {
    label: "Xizmat sifatini yaxshilash tahlili (ixtiyoriy)",
    required: false,
    description: "Platforma qulayligini oshirish uchun umumlashtirilgan foydalanish tahlili.",
  },
  PARTNER_SERVICES_SHARE: {
    label: "Hamkor xizmatlar bilan ma'lumot almashish (ixtiyoriy)",
    required: false,
    description: "Kelajakda uchinchi tomon xizmatlari ulanganda alohida rozilik asosida.",
  },
};

export const LISTING_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Qoralama",
  PENDING_REVIEW: "Moderatsiyada",
  PUBLISHED: "Faol (E'lon qilingan)",
  PAUSED: "Vaqtincha to'xtatilgan",
  REJECTED: "Rad etilgan",
  HIDDEN: "Yashirilgan",
  ARCHIVED: "Arxivlangan",
};

export const CARE_REQUEST_STATUS_LABELS: Record<string, string> = {
  OPEN: "Ochiq",
  IN_DISCUSSION: "Muhokamada",
  FILLED: "Sitter topildi",
  CANCELLED: "Bekor qilindi",
  EXPIRED: "Muddati tugagan",
};

export const REPORT_STATUS_LABELS: Record<string, string> = {
  OPEN: "Yangi",
  IN_REVIEW: "Ko'rib chiqilmoqda",
  RESOLVED: "Hal qilindi",
  ESCALATED: "Yuqori darajaga oshirildi",
  DISMISSED: "Rad etildi",
};

export const ADDON_CATALOG = [
  { id: "daily_photo_report", label: "Kundalik foto va video hisobot", priceUzs: 15000 },
  { id: "extra_walk", label: "Qo'shimcha kechki sayr", priceUzs: 25000 },
  { id: "grooming_brush", label: "Tarash va gigiyena parvarishi", priceUzs: 30000 },
  { id: "vet_escort", label: "Zaruratda veterinarga olib borish", priceUzs: 50000 },
] as const;

export const BOOKING_TRANSITIONS: Record<
  string,
  Array<{ to: string; actor: "OWNER" | "SITTER" | "ADMIN" }>
> = {
  REQUESTED: [
    { to: "CONTRACT_PENDING", actor: "SITTER" },
    { to: "ACCEPTED", actor: "SITTER" },
    { to: "DECLINED", actor: "SITTER" },
    { to: "CANCELLED", actor: "OWNER" },
    { to: "CANCELLED", actor: "ADMIN" },
  ],
  ACCEPTED: [
    { to: "CANCELLED", actor: "OWNER" },
    { to: "CANCELLED", actor: "SITTER" },
    { to: "CANCELLED", actor: "ADMIN" },
  ],
  CONTRACT_PENDING: [
    { to: "CANCELLED", actor: "OWNER" },
    { to: "CANCELLED", actor: "SITTER" },
    { to: "CANCELLED", actor: "ADMIN" },
  ],
  CONFIRMED: [
    { to: "IN_PROGRESS", actor: "SITTER" },
    { to: "CANCELLED", actor: "OWNER" },
    { to: "CANCELLED", actor: "SITTER" },
    { to: "CANCELLED", actor: "ADMIN" },
  ],
  IN_PROGRESS: [
    { to: "COMPLETED", actor: "SITTER" },
    { to: "COMPLETED", actor: "OWNER" },
    { to: "DISPUTED", actor: "OWNER" },
    { to: "DISPUTED", actor: "SITTER" },
    { to: "COMPLETED", actor: "ADMIN" },
  ],
  DISPUTED: [
    { to: "COMPLETED", actor: "ADMIN" },
    { to: "CANCELLED", actor: "ADMIN" },
  ],
};
