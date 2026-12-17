import crypto from "crypto";
import type { PrismaClient } from "@prisma/client";

export function sha256Hex(text: string): string {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

export interface LegalTemplateSeed {
  key: string;
  titleUz: string;
  description: string;
  body: string;
}

/**
 * 8 foundational legal documents in Uzbek (A–H).
 * All templates start as DRAFT until reviewed, approved, and published by an authorized administrator.
 */
export const DEFAULT_LEGAL_TEMPLATES: LegalTemplateSeed[] = [
  {
    key: "terms_of_service",
    titleUz: "PetGO Foydalanish shartlari",
    description: "PetGO platformasi va foydalanuvchilar o'rtasidagi munosabatlarni tartibga soluvchi hujjat (A).",
    body: `[QORALAMA — HUQUQIY EKSPERTIZA KUTILMOQDA]

PETGO PLATFORMASIDAN FOYDALANISH SHARTLARI

1. UMUMIY QOIDALAR VA PLATFORMANING MAQSADI
1.1. PetGO — O'zbekiston Respublikasi hududida uy hayvonlari egalari (Pet egasi) va parvarish xizmatini ko'rsatuvchi jismoniy shaxslarni (Pet-sitter) o'zaro bog'lovchi axborot-vositachilik elektron platformasidir.
1.2. PetGO hayvonlarni sotish, naslchilik yoki veterinariya davolash xizmatlarini ko'rsatmaydi. PetGO parvarish shartnomasining bevosita ijrochisi emas, balki texnologik maydon operatori hisoblanadi.
1.3. Mazkur shartlar O'zbekiston Respublikasining "Elektron tijorat to'g'risida"gi Qonuni (O'RQ-792) hamda Fuqarolik kodeksi normalari doirasida qo'llaniladi (yakuniy huquqiy tahrir tekshiruvdan so'ng kuchga kiradi).

2. FOYDALANUVCHI TALABLARI VA HISOB MAS'ULIYATI
2.1. Platformadan 18 yoshga to'lgan, muomala layoqatiga ega shaxslar foydalanishi mumkin.
2.2. Har bir foydalanuvchi bitta yagona hisob (akkaunt) ochadi va uning doirasida "Pet egasi" hamda "Pet-sitter" rejimlaridan foydalanishi mumkin.
2.3. Foydalanuvchi hisob ma'lumotlarining maxfiyligi, login va parol xavfsizligi hamda akkaunt orqali amalga oshirilgan harakatlar uchun shaxsan javobgardir.

3. E'LONLAR, MULOQOT VA BANDLOV TARTIBI
3.1. Sitter tomonidan joylashtirilgan xizmat e'lonlari haqqoniy, tushunarli va O'zbekiston qonunchiligiga zid bo'lmagan ma'lumotlardan iborat bo'lishi shart.
3.2. Tomonlar o'rtasidagi barcha kelishuvlar, parvarish ko'rsatmalari va o'zgarishlar platforma ichidagi xabarlashuv tizimida qayd etilishi tavsiya etiladi.
3.3. Bandlov faqat sitter tomonidan qabul qilingach va ikkala tomon elektron xizmat shartnomasini tasdiqlagandan so'ng "Tasdiqlangan" (CONFIRMED) maqomiga o'tadi.

4. TO'LOVLAR, KOMISSIYA VA BEKOR QILISH
4.1. Xizmat narxi UZS valyutasida ko'rsatiladi va bandlov yaratilishida server tomonidan hisoblanadi.
4.2. Platforma xizmat haqi va komissiya stavkalari bandlov oldidan ochiq ko'rsatiladi.
4.3. Bekor qilish va mablag'ni qaytarish shartlari alohida "Bandlovni bekor qilish va mablag'ni qaytarish qoidalari" hujjati bilan tartibga solinadi.

5. TAQIQLANGAN HARAKATLAR
5.1. Hayvonlarga shafqatsiz munosabatda bo'lish, soxta hujjat taqdim etish, boshqa shaxs nomidan ro'yxatdan o'tish, xavfsizlik cheklovlarini aylanib o'tish va noqonuniy hayvon savdosi qat'iyan taqiqlanadi.

6. NIZOLARNI HAL ETISH VA HISOBNI TO'XTATISH
6.1. Tomonlar o'rtasidagi kelishmovchiliklar avvalo platformaning hodisalarni ko'rib chiqish tartibi va muzokaralar orqali hal etiladi.
6.2. Qoidabuzarlik aniqlanganda PetGO hisobni vaqtincha cheklash yoki to'xtatish huquqiga ega.
6.3. Nizolar O'zbekiston Respublikasi qonunchiligiga muvofiq ko'rib chiqiladi.`,
  },
  {
    key: "privacy_policy",
    titleUz: "Maxfiylik siyosati",
    description: "Shaxsga doir ma'lumotlarni yig'ish, saqlash, O'RQ-547 27¹-modda talablari va foydalanuvchi huquqlari (B).",
    body: `[QORALAMA — HUQUQIY EKSPERTIZA KUTILMOQDA]

PETGO MAXFIYLIK SIYOSATI

1. HUQUQIY ASOS
1.1. Mazkur siyosat O'zbekiston Respublikasining "Shaxsga doir ma'lumotlar to'g'risida"gi Qonuni (O'RQ-547, shu jumladan amaldagi o'zgartishlar va 27¹-modda) talablariga muvofiq ishlab chiqilgan.

2. YIG'ILADIGAN MA'LUMOTLAR
2.1. Ro'yxatdan o'tish ma'lumotlari: F.I.Sh., telefon raqami, email, shahar/tuman.
2.2. Verifikatsiya ma'lumotlari (faqat sitterlar uchun): shaxsni tasdiqlovchi hujjat nusxasi, niqoblangan raqam, tajriba ma'lumotlari — alohida yopiq (private) omborda saqlanadi.
2.3. Uy hayvonlari haqida ma'lumotlar: laqabi, turi, tibbiy ko'rsatmalar, allergiyalar, favqulodda aloqa shaxslari.
2.4. Texnik va audit ma'lumotlari: sessiya, elektron shartnoma tasdiqlash vaqti, IP-manzil va brauzer ma'lumoti (faqat qonuniy asosda).

3. QAYTA ISHLASH MAQSADLARI VA ALOHIDA ROZILIK
3.1. Asosiy ma'lumotlar hisob yuritish, bandlovlarni bajarish va elektron shartnomalarni rasmiylashtirish uchun ishlatiladi.
3.2. Marketing xabarnomalari, analitika va ixtiyoriy uchinchi tomon xizmatlari uchun alohida, ixtiyoriy rozilik olinadi; barcha roziliklar bitta majburiy katakchaga birlashtirilmaydi.

4. SAQLASH JOYI VA TRANSCHEGARAVIY UZATISH (27¹-MODDA)
4.1. O'zbekiston Respublikasi fuqarolarining qonun bilan mahalliy saqlanishi majburiy bo'lgan shaxsga doir ma'lumotlari (jumladan biometrik/verifikatsiya ma'lumotlari) O'zbekiston Respublikasi hududida jismonan joylashgan texnik vositalarda saqlanishi uchun saqlash muhiti konfiguratsiya qilinadi.
4.2. Boshqa shaxsga doir ma'lumotlarni chet elga uzatish faqat O'RQ-547 talablari (yetarli himoya darajasi, shartnomaviy kafolatlar yoki subyekt roziligi) bajarilganda amalga oshiriladi.

5. MAXFIY MA'LUMOTLARGA KIRISH VA HIMOYA CHORALARI
5.1. Uy hayvonining tibbiy ma'lumotlari va egasining favqulodda kontaktlari ommaviy APIlarda oshkor qilinmaydi; ular faqat tegishli bandlov bo'yicha biriktirilgan sitterga zarurat doirasida va audit jurnali qayd etilgan holda ko'rsatiladi.
5.2. Parollar xeshlangan holda, shaxsiy hujjatlar yopiq saqlash muhitida, sessiyalar esa HttpOnly cookie va CSRF himoyasi bilan saqlanadi.

6. SAQLASH MUDDATI VA FOYDALANUVCHI HUQUQLARI
6.1. Foydalanuvchi o'z ma'lumotlariga kirish, ularni tuzatish, rozilikni qaytarib olish yoki o'chirish to'g'risida Sozlamalar → Maxfiylik bo'limi orqali so'rov yuborish huquqiga ega.
6.2. Elektron shartnomalar va audit yozuvlari qonunchilikda belgilangan da'vo muddati davomida saqlanishi mumkin.
6.3. Maxfiylik masalalari bo'yicha murojaat: privacy@petgo.uz (namuna aloqa manzili — ishga tushirishda rasmiy manzil bilan yangilanadi).`,
  },
  {
    key: "personal_data_consent",
    titleUz: "Shaxsga doir ma'lumotlarni qayta ishlashga rozilik",
    description: "Foydalanuvchining shaxsga doir ma'lumotlarini qayta ishlash bo'yicha alohida rozilik shakli (C).",
    body: `[QORALAMA — HUQUQIY EKSPERTIZA KUTILMOQDA]

SHAXSGA DOIR MA'LUMOTLARNI QAYTA ISHLASHGA ROZILIK

Men, PetGO platformasi foydalanuvchisi, O'zbekiston Respublikasining "Shaxsga doir ma'lumotlar to'g'risida"gi Qonuniga (O'RQ-547) muvofiq quyidagi maqsadlarda shaxsga doir ma'lumotlarimni yig'ish, tizimlashtirish, saqlash va qayta ishlashga ongli va ixtiyoriy ravishda rozilik bildiraman:

1. Platformada akkaunt yuritish, Pet egasi va Pet-sitter rejimlarida xizmatlardan foydalanish.
2. Sitter shaxsini tasdiqlash (verifikatsiya) jarayonini o'tkazish (faqat sitter hujjat topshirganda).
3. Bandlov bo'yicha elektron xizmat shartnomasini tuzish va ikkinchi tomonga zarur rekvizitlarni ko'rsatish.
4. Xavfsizlik, hodisalarni tekshirish va qonuniy majburiyatlarni bajarish.

Men ushbu rozilikni istalgan vaqtda Sozlamalar → Maxfiylik bo'limi orqali qaytarib olish huquqim borligini tushunaman. Rozilik qaytarib olinishi undan oldin qonuniy asosda amalga oshirilgan qayta ishlash hamda imzolangan shartnomalar bo'yicha majburiyatlarga ta'sir qilmaydi.`,
  },
  {
    key: "owner_declaration",
    titleUz: "Uy hayvoni egasining deklaratsiyasi",
    description: "Pet egasi tomonidan hayvon ma'lumotlari haqqoniyligi va xavfsizligi bo'yicha tasdiqnoma (D).",
    body: `[QORALAMA — HUQUQIY EKSPERTIZA KUTILMOQDA]

UY HAYVONI EGASINING DEKLARATSIYASI

Bandlov rasmiylashtirar ekanman, men (Pet egasi) quyidagilarni tasdiqlayman:
1. Men ushbu uy hayvonining qonuniy egasi yoki uni parvarishga topshirish vakolatiga ega shaxsman.
2. Hayvon profilida keltirilgan barcha ma'lumotlar (turi, zoti, yoshi, vazni, o'lchami) to'g'ri va dolzarb.
3. Hayvonning mavjud kasalliklari, allergiyalari, emlash holati va muntazam dori-darmon qabul qilish tartibi to'liq oshkor qilingan.
4. Hayvonning tajovuzkorlik, qo'rquv, qochishga moyillik yoki boshqa xulq-atvor xatarlari sitterga oldindan ma'lum qilingan.
5. Zarur hollarda bog'lanish uchun dolzarb favqulodda aloqa shaxsi hamda veterinar ma'lumotlari taqdim etilgan.
6. Parvarish boshlanishidan oldin muhim ma'lumotlarda o'zgarish yuz bersa, sitterni darhol xabardor qilaman.`,
  },
  {
    key: "sitter_service_agreement",
    titleUz: "Pet-sitter xizmat ko'rsatish elektron shartnomasi",
    description: "Har bir tasdiqlangan bandlov uchun avtomatik shakllantiriladigan ikki tomonlama elektron shartnoma shabloni (E).",
    body: `UY HAYVONINI PARVARISH QILISH BO'YICHA ELEKTRON XIZMAT SHARTNOMASI
Shartnoma raqami: {{contractNumber}}
Bandlov raqami: {{bookingNumber}}
Tuzilgan sana: {{createdDate}}
Shablon versiyasi: v{{templateVersion}} {{draftNotice}}

1. TOMONLAR
1.1. Buyurtmachi (Pet egasi): {{ownerFullName}} (Shahar/Tuman: {{ownerLocation}}, Aloqa: {{ownerContact}})
1.2. Ijrochi (Pet-sitter): {{sitterFullName}} (Shahar/Tuman: {{sitterLocation}}, Verifikatsiya maqomi: {{sitterVerificationStatus}}, Aloqa: {{sitterContact}})
1.3. Platforma operatori: PetGO (axborot-vositachilik platformasi, shartnomaning bevosita ijrochisi emas).

2. SHARTNOMA PREDMETI VA XIZMAT TA'RIFI
2.1. Ijrochi Buyurtmachining quyidagi uy hayvon(lar)iga parvarish xizmatini ko'rsatish majburiyatini oladi:
{{petsSummary}}
2.2. Xizmat turi: {{serviceCategory}} — "{{serviceTitle}}"
2.3. Xizmat ko'rsatish joyi va topshirish usuli: {{serviceLocation}} ({{handoverType}})
2.4. Xizmat muddati va jadvali: {{startDate}} dan {{endDate}} gacha ({{unitsCount}} birlik).

3. PARVARISH KO'RSATMALARI VA FAVQULODDA ALOQA
3.1. Maxsus ko'rsatmalar: {{specialInstructions}}
3.2. Tibbiy va parvarish eslatmalari: {{petCareNotes}}
3.3. Buyurtmachining favqulodda aloqa shaxsi: {{emergencyContacts}}

4. NARX VA HISOB-KITOB SHARTLARI
4.1. Xizmat asosiy qiymati: {{subtotalUzs}}
4.2. Qo'shimcha opsiyalar: {{addOnsUzs}}
4.3. Platforma xizmat haqi (Buyurtmachi): {{ownerServiceFeeUzs}}
4.4. Platforma komissiyasi (Sitterdan): {{platformCommissionUzs}}
4.5. Ijrochi daromadi (hisoblangan): {{sitterPayoutUzs}}
4.6. Jami to'lov summasi: {{totalPayableUzs}}
4.7. Sug'urta holati: {{insuranceNotice}}

5. IJROCHI (PET-SITTER) MAJBURIYATLARI
5.1. Hayvonni xavfsiz, toza va mehrli sharoitda saqlash, ovqatlantirish va parvarish ko'rsatmalariga qat'iy rioya qilish.
5.2. Buyurtmachining yozma/platforma roziligisiz hayvonni uchinchi shaxsga topshirmaslik.
5.3. Buyurtmachi bilan kelishilgan tartibda aloqada bo'lish va holat bo'yicha ma'lumot berib borish.
5.4. Shikastlanish, to'satdan kasallik, yo'qolish yoki boshqa favqulodda vaziyat yuz berganda darhol Buyurtmachiga xabar berish, platformada hodisa (Incident) qayd etish va Favqulodda vaziyatlar protokoliga amal qilish.
5.5. Xizmat yakunida hayvonni va unga tegishli buyumlarni kelishilgan vaqtda topshirish.

6. BUYURTMACHI (PET EGASI) MAJBURIYATLARI
6.1. Hayvonning sog'lig'i, allergiyalari, emlashlari va xulq-atvori haqida haqqoniy ma'lumot berish.
6.2. Zarur ozuqa, dori-darmon va parvarish buyumlarini o'z vaqtida taqdim etish hamda hayvonni belgilangan vaqtda qabul qilib olish.

7. BEKOR QILISH SHARTLARI
7.1. Ushbu bandlov uchun qo'llaniladigan siyosat: {{cancellationPolicyLabel}} — {{cancellationPolicyDesc}}

8. JAVOBGARLIK, NIZOLAR VA ELEKTRON TASDIQLASHNING HUQUQIY KUCHI
8.1. Tomonlarning javobgarligi O'zbekiston Respublikasi Fuqarolik kodeksi va amaldagi qonunchilikka muvofiq belgilanadi (huquqiy ekspertiza asosida aniqlashtirilishi mumkin).
8.2. Ushbu shartnoma O'zbekiston Respublikasining "Elektron tijorat to'g'risida"gi Qonuniga (O'RQ-792) muvofiq elektron shaklda tuziladi va ikkala tomonning aniq elektron roziligi qayd etilgandan so'ng kuchga kiradi.
8.3. Oddiy akkaunt orqali rozilik tasdiqlash malakali elektron raqamli imzo (E-IMZO) o'rnini avtomatik bosmaydi; tasdiqlash usuli, vaqti va hujjatning SHA-256 xeshi audit jurnalida o'zgarmas tarzda saqlanadi.`,
  },
  {
    key: "cancellation_refund_policy",
    titleUz: "Bandlovni bekor qilish va mablag'ni qaytarish qoidalari",
    description: "Bekor qilish muddatlari, qaytarish shartlari va istisno holatlar (F).",
    body: `[QORALAMA — HUQUQIY EKSPERTIZA KUTILMOQDA]

BANDLOVNI BEKOR QILISH VA MABLAG'NI QAYTARISH QOIDALARI

1. BEKOR QILISH SIYOSATLARI
Har bir sitter e'lonida quyidagi uchta siyosatdan biri ko'rsatiladi va bandlov shartnomasida qayd etiladi:
- Moslashuvchan (FLEXIBLE): Xizmat boshlanishidan kamida 24 soat oldin bekor qilinsa — to'liq qaytarish hisoblanadi.
- O'rtacha (MODERATE): Xizmat boshlanishidan kamida 48 soat oldin to'liq qaytarish; undan kech bekor qilinsa, amaldagi siyosat bo'yicha qisman ushlab qolinishi mumkin.
- Qat'iy (STRICT): Xizmat boshlanishidan kamida 5 kun oldin qisman (50%) qaytarish; undan kech qaytarilmasligi mumkin.

2. SHARTNOMA IMZOLANISHDAN OLDIN VA KEYIN BEKOR QILISH
2.1. Elektron shartnoma hali ikkala tomon tomonidan tasdiqlanmasdan oldin rad etilsa yoki muddati tugasa, bandlov tasdiqlanmagan hisoblanadi.
2.2. Shartnoma imzolangandan so'ng bekor qilish bandlov sahifasidagi bekor qilish jarayoni orqali sabab ko'rsatilgan holda amalga oshiriladi.

3. ISTISNO HOLATLAR VA NIZOLAR
3.1. Fors-major, hujjat bilan tasdiqlangan shoshilinch tibbiy holat yoki sitter tomonidan xizmatni bajara olmaslik holatlari PetGO ma'muriyati tomonidan individual ko'rib chiqiladi.
3.2. Demo rejimda haqiqiy bank o'tkazmalari va pul yechish amalga oshirilmaydi.`,
  },
  {
    key: "emergency_incident_protocol",
    titleUz: "Favqulodda vaziyatlar va hodisalar protokoli",
    description: "Shikastlanish, kasallik, hayvon yo'qolishi va boshqa hodisalarda harakatlar tartibi (G).",
    body: `[QORALAMA — HUQUQIY EKSPERTIZA KUTILMOQDA]

FAVQULODDA VAZIYATLAR VA HODISALAR PROTOKOLI

DIQQAT: PetGO veterinariya klinikasi yoki shoshilinch qutqaruv xizmati emas. Hayvon hayotiga xavf tug'ilganda birinchi navbatda veterinariya shifokoriga va hayvon egasiga murojaat qiling.

1. HAYVON SHIKASTLANISHI YOKI TO'SATDAN KASALLIK
- Sitter darhol hayvon egasiga va egasining favqulodda aloqa shaxsiga qo'ng'iroq qiladi.
- Zarurat bo'lsa, hayvon profilida ko'rsatilgan veterinariya shifokori yoki eng yaqin klinikaga olib boriladi.
- Bandlov sahifasida "Favqulodda hodisa xabar berish" tugmasi orqali holat qayd etiladi.

2. HAYVON YO'QOLIB QOLGANDA
- Darhol atrofdagi hududni tekshirish, hayvon egasini xabardor qilish va PetGOda favqulodda hodisa ochish shart.

3. KUTILMAGAN XULQ-ATVOR, MULKKA ZARAR YOKI KECHIKKAN TOPSHIRISH
- Xavfsiz masofani saqlang, hodisani foto/izoh bilan qayd eting va platforma chatida hamda hodisalar bo'limida xabar bering.

4. ALOQA UZILGANDA
- Agar tomonlardan biri 4 soatdan ortiq aloqaga chiqmasa, zaxira favqulodda kontakt bilan bog'laning va PetGO ma'muriyatiga xabar bering.`,
  },
  {
    key: "insurance_terms",
    titleUz: "Ixtiyoriy sug'urta shartlari (Hozircha faol emas)",
    description: "Kelajakda hamkor sug'urta tashkiloti ulanganda ishlatiladigan tuzilma (H).",
    body: `[QORALAMA — HAQIQIY SUG'URTA XIZMATI HOZIRCHA ULANMAGAN]

IXTIYORIY SUG'URTA SHARTLARI

1. MUHIM OGOHLANTIRISH
1.1. Hozirgi vaqtda PetGO platformasida litsenziyalangan sug'urta kompaniyasi bilan amaldagi integratsiya va haqiqiy sug'urta polisi MAVJUD EMAS.
1.2. Platformada ko'rsatilishi mumkin bo'lgan har qanday sug'urta paketi faqat namoyish/sinov (demo) maqsadida bo'lib, haqiqiy sug'urta qoplamasini bermaydi.

2. KELAJAKDAGI INTEGRATSIYA TARTIBI
2.1. Rasmiy sug'urta hamkori ulangan taqdirda, sug'urta tashkiloti nomi, litsenziya raqami, qoplama chegaralari va polis shartlari ushbu hujjatning tasdiqlangan (PUBLISHED) versiyasida e'lon qilinadi.`,
  },
];

export async function seedLegalTemplates(prisma: PrismaClient) {
  for (const tpl of DEFAULT_LEGAL_TEMPLATES) {
    const template = await prisma.contractTemplate.upsert({
      where: { key: tpl.key },
      update: {
        titleUz: tpl.titleUz,
        description: tpl.description,
      },
      create: {
        key: tpl.key,
        titleUz: tpl.titleUz,
        description: tpl.description,
      },
    });

    const existingV1 = await prisma.contractVersion.findUnique({
      where: { templateId_versionNumber: { templateId: template.id, versionNumber: 1 } },
    });

    if (!existingV1) {
      await prisma.contractVersion.create({
        data: {
          templateId: template.id,
          versionNumber: 1,
          title: tpl.titleUz,
          body: tpl.body,
          contentHash: sha256Hex(tpl.body),
          status: "DRAFT",
          changeNotes: "Dastlabki qoralama shablon (O'RQ-792, O'RQ-547 va Fuqarolik kodeksi asosida)",
        },
      });
    }
  }
}

export function renderTemplatePlaceholders(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{(\w+)\}\}/g, (_m, key) => vars[key] ?? "—");
}
