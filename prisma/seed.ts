import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedLegalTemplates } from "../src/server/services/legal-templates";

const prisma = new PrismaClient();

function utcDateOnly(offsetDays: number): Date {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
  return d;
}

export async function seedDatabase() {
  const demoPasswordHash = await bcrypt.hash("DemoOnly!2026PetGO", 10);

  // 1. Service Categories
  const categories = [
    {
      id: "cat_boarding",
      slug: "boarding",
      nameUz: "Uy mehmonxonasi",
      nameRu: "Домашняя передержка",
      nameEn: "Home Boarding",
      descriptionUz: "Uy hayvoningiz sitter uyida mehr va nazorat ostida tunab qoladi.",
      icon: "home",
      sortOrder: 1,
    },
    {
      id: "cat_daycare",
      slug: "daycare",
      nameUz: "Kunduzgi parvarish",
      nameRu: "Дневной присмотр",
      nameEn: "Pet Daycare",
      descriptionUz: "Ish yoki safar vaqtingizda kun davomida g'amxo'rlik va o'yin.",
      icon: "sun",
      sortOrder: 2,
    },
    {
      id: "cat_walking",
      slug: "walking",
      nameUz: "Sayr qildirish",
      nameRu: "Выгул",
      nameEn: "Dog Walking",
      descriptionUz: "Xavfsiz va faol sayr, muntazam foto hisobotlar bilan.",
      icon: "footprints",
      sortOrder: 3,
    },
    {
      id: "cat_home_visit",
      slug: "home-visit",
      nameUz: "Uyda xabar olish",
      nameRu: "Визиты на дом",
      nameEn: "Drop-in Visits",
      descriptionUz: "Sitter sizning uyingizga kelib ovqatlantiradi va parvarish qiladi.",
      icon: "key",
      sortOrder: 4,
    },
  ];

  for (const cat of categories) {
    await prisma.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: {
        nameUz: cat.nameUz,
        nameRu: cat.nameRu,
        nameEn: cat.nameEn,
        descriptionUz: cat.descriptionUz,
        icon: cat.icon,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: cat,
    });
  }

  // 2. Animal Types
  const animalTypes = [
    { id: "animal_dog", slug: "dog", species: "DOG" as const, nameUz: "Itlar", sortOrder: 1 },
    { id: "animal_cat", slug: "cat", species: "CAT" as const, nameUz: "Mushuklar", sortOrder: 2 },
    { id: "animal_bird", slug: "bird", species: "BIRD" as const, nameUz: "Qushlar", sortOrder: 3 },
    { id: "animal_rabbit", slug: "rabbit", species: "RABBIT" as const, nameUz: "Quyonlar", sortOrder: 4 },
    { id: "animal_other", slug: "other", species: "OTHER" as const, nameUz: "Boshqa hayvonlar", sortOrder: 5 },
  ];

  for (const animal of animalTypes) {
    await prisma.animalType.upsert({
      where: { slug: animal.slug },
      update: { nameUz: animal.nameUz, sortOrder: animal.sortOrder, isActive: true },
      create: animal,
    });
  }

  // 3. Demo Users (Owner, Sitter, Extra Demo Sitters, Admin)
  const demoOwner = await prisma.user.upsert({
    where: { demoKey: "demo_owner" },
    update: {
      fullName: "Aziza Karimova",
      city: "Toshkent",
      district: "Chilonzor",
      avatarUrl: "/images/avatar-owner.jpg",
      isDemo: true,
      status: "ACTIVE",
      role: "USER",
    },
    create: {
      id: "user_demo_owner",
      demoKey: "demo_owner",
      email: "aziza.demo@petgo.uz",
      phone: "+998901112233",
      passwordHash: demoPasswordHash,
      fullName: "Aziza Karimova",
      avatarUrl: "/images/avatar-owner.jpg",
      city: "Toshkent",
      district: "Chilonzor",
      language: "uz",
      timezone: "Asia/Tashkent",
      role: "USER",
      status: "ACTIVE",
      activeMode: "OWNER",
      isDemo: true,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  await prisma.ownerProfile.upsert({
    where: { userId: demoOwner.id },
    update: {
      addressDistrict: "Chilonzor 9-mavze",
      emergencyContactName: "Dilshod Karimov",
      emergencyContactPhone: "+998901112244",
    },
    create: {
      id: "owner_profile_demo",
      userId: demoOwner.id,
      bio: "Ikki nafar uy hayvonim bor — Rex va Momiq. Safar paytida ishonchli sitter izlayman.",
      addressDistrict: "Chilonzor 9-mavze",
      emergencyContactName: "Dilshod Karimov",
      emergencyContactPhone: "+998901112244",
      preferredCareNotes: "Kuniga 2 marta video hisobot yuborilishini yoqtiraman.",
    },
  });

  const demoSitter = await prisma.user.upsert({
    where: { demoKey: "demo_sitter" },
    update: {
      fullName: "Sardor Rahimov",
      city: "Toshkent",
      district: "Yunusobod",
      avatarUrl: "/images/avatar-sitter.jpg",
      isDemo: true,
      status: "ACTIVE",
      role: "USER",
    },
    create: {
      id: "user_demo_sitter",
      demoKey: "demo_sitter",
      email: "sardor.demo@petgo.uz",
      phone: "+998909876543",
      passwordHash: demoPasswordHash,
      fullName: "Sardor Rahimov",
      avatarUrl: "/images/avatar-sitter.jpg",
      city: "Toshkent",
      district: "Yunusobod",
      language: "uz",
      timezone: "Asia/Tashkent",
      role: "USER",
      status: "ACTIVE",
      activeMode: "SITTER",
      isDemo: true,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  await prisma.ownerProfile.upsert({
    where: { userId: demoSitter.id },
    update: {},
    create: {
      id: "owner_profile_demo_sitter",
      userId: demoSitter.id,
      bio: "Hayvonlarni parvarishlash bo'yicha 4 yillik tajribaga ega mutaxassisman.",
      addressDistrict: "Yunusobod 4-mavze",
    },
  });

  const demoSitterProfile = await prisma.sitterProfile.upsert({
    where: { userId: demoSitter.id },
    update: {
      verificationStatus: "VERIFIED",
      isFeatured: true,
      averageRating: 4.9,
      reviewCount: 2,
    },
    create: {
      id: "sitter_profile_demo",
      userId: demoSitter.id,
      headline: "Hovlili uyda itlar va mushuklar uchun mehrli parvarish",
      bio: "Yunusobodda keng hovlili uyda yashayman. 4 yildan beri itlar va mushuklarga qarayman. Har kuni sayr, ovqatlantirish rejimi va foto hisobotlar taqdim etaman.",
      yearsExperience: 4,
      city: "Toshkent",
      district: "Yunusobod",
      serviceRadiusKm: 10,
      homeType: "Hovlili xonadon",
      hasYard: true,
      hasOwnPets: false,
      acceptsPetTypes: ["DOG", "CAT", "RABBIT"],
      acceptsPetSizes: ["SMALL", "MEDIUM", "LARGE"],
      houseRules: "Emlash pasporti bo'lishi ma'qul. Agressiv bo'lmagan hayvonlar qabul qilinadi.",
      referencesText: "25+ mamnun mijoz, veterinariya klinikasi bilan hamkorlik.",
      verificationStatus: "VERIFIED",
      isFeatured: true,
      averageRating: 4.9,
      reviewCount: 2,
    },
  });

  const demoAdmin = await prisma.user.upsert({
    where: { demoKey: "demo_admin" },
    update: {
      fullName: "Kamola Nazarova",
      avatarUrl: "/images/avatar-admin.jpg",
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      isDemo: true,
    },
    create: {
      id: "user_demo_admin",
      demoKey: "demo_admin",
      email: "admin.demo@petgo.uz",
      phone: "+998905550001",
      passwordHash: demoPasswordHash,
      fullName: "Kamola Nazarova",
      avatarUrl: "/images/avatar-admin.jpg",
      city: "Toshkent",
      district: "Mirobod",
      language: "uz",
      timezone: "Asia/Tashkent",
      role: "SUPER_ADMIN",
      status: "ACTIVE",
      activeMode: "OWNER",
      isDemo: true,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  // Extra Demo Sitters for rich discovery & admin moderation queue
  const demoSitter2 = await prisma.user.upsert({
    where: { demoKey: "demo_sitter_malika" },
    update: { isDemo: true, status: "ACTIVE", avatarUrl: "/images/avatar-sitter-2.jpg" },
    create: {
      id: "user_demo_sitter_2",
      demoKey: "demo_sitter_malika",
      email: "malika.demo@petgo.uz",
      phone: "+998903334455",
      passwordHash: demoPasswordHash,
      fullName: "Malika Tursunova",
      avatarUrl: "/images/avatar-sitter-2.jpg",
      city: "Toshkent",
      district: "Mirzo Ulug'bek",
      role: "USER",
      status: "ACTIVE",
      activeMode: "SITTER",
      isDemo: true,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  const sitterProfile2 = await prisma.sitterProfile.upsert({
    where: { userId: demoSitter2.id },
    update: { verificationStatus: "VERIFIED", isFeatured: true, averageRating: 4.8, reviewCount: 1 },
    create: {
      id: "sitter_profile_demo_2",
      userId: demoSitter2.id,
      headline: "Mushuklar va kichik itlar uchun tinch kvartira parvarishi",
      bio: "Mushuklar psixologiyasi va maxsus parhez ovqatlanish bo'yicha tajribam bor. Uydan ishlayman, shuning uchun hayvoningiz yolg'iz qolmaydi.",
      yearsExperience: 3,
      city: "Toshkent",
      district: "Mirzo Ulug'bek",
      serviceRadiusKm: 7,
      homeType: "3 xonali kvartira",
      hasYard: false,
      hasOwnPets: true,
      acceptsPetTypes: ["CAT", "DOG", "BIRD"],
      acceptsPetSizes: ["SMALL", "MEDIUM"],
      houseRules: "Mushuklar uchun qum qutisi va sevimli o'yinchoqni olib kelish tavsiya etiladi.",
      verificationStatus: "VERIFIED",
      isFeatured: true,
      averageRating: 4.8,
      reviewCount: 1,
    },
  });

  const demoSitter3 = await prisma.user.upsert({
    where: { demoKey: "demo_sitter_jasur" },
    update: { isDemo: true, status: "ACTIVE", avatarUrl: "/images/avatar-sitter-3.jpg" },
    create: {
      id: "user_demo_sitter_3",
      demoKey: "demo_sitter_jasur",
      email: "jasur.demo@petgo.uz",
      phone: "+998907778899",
      passwordHash: demoPasswordHash,
      fullName: "Jasur Alimov",
      avatarUrl: "/images/avatar-sitter-3.jpg",
      city: "Toshkent",
      district: "Yakkasaroy",
      role: "USER",
      status: "ACTIVE",
      activeMode: "SITTER",
      isDemo: true,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  const sitterProfile3 = await prisma.sitterProfile.upsert({
    where: { userId: demoSitter3.id },
    update: {},
    create: {
      id: "sitter_profile_demo_3",
      userId: demoSitter3.id,
      headline: "Faol itlar uchun tonggi va kechki sayr mutaxassisi",
      bio: "Katta zotli itlar bilan ishlash tajribasiga egaman. Yakkasaroy va Mirobod hududlarida sayr xizmati ko'rsataman.",
      yearsExperience: 2,
      city: "Toshkent",
      district: "Yakkasaroy",
      serviceRadiusKm: 8,
      homeType: "Kvartira",
      hasYard: false,
      hasOwnPets: false,
      acceptsPetTypes: ["DOG"],
      acceptsPetSizes: ["MEDIUM", "LARGE"],
      verificationStatus: "PENDING",
      isFeatured: false,
      averageRating: 4.6,
      reviewCount: 0,
    },
  });

  const demoSitter4 = await prisma.user.upsert({
    where: { demoKey: "demo_sitter_nilufar" },
    update: { isDemo: true, status: "ACTIVE", avatarUrl: "/images/avatar-owner.jpg" },
    create: {
      id: "user_demo_sitter_4",
      demoKey: "demo_sitter_nilufar",
      email: "nilufar.demo@petgo.uz",
      phone: "+998904445566",
      passwordHash: demoPasswordHash,
      fullName: "Nilufar Sobirova",
      avatarUrl: "/images/avatar-owner.jpg",
      city: "Toshkent",
      district: "Chilonzor",
      role: "USER",
      status: "ACTIVE",
      activeMode: "SITTER",
      isDemo: true,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  const sitterProfile4 = await prisma.sitterProfile.upsert({
    where: { userId: demoSitter4.id },
    update: { verificationStatus: "VERIFIED", isFeatured: true, averageRating: 4.9, reviewCount: 4 },
    create: {
      id: "sitter_profile_demo_4",
      userId: demoSitter4.id,
      headline: "Chilonzorda kichik itlar va mushuklar uchun mehrli uy bog'chasi",
      bio: "Uydan ishlayman, kun davomida hayvonlaringiz yonida bo'laman. Har 3 soatda foto va video hisobot yuboraman.",
      yearsExperience: 5,
      city: "Toshkent",
      district: "Chilonzor",
      serviceRadiusKm: 9,
      homeType: "4 xonali yorug' xonadon",
      hasYard: false,
      hasOwnPets: false,
      acceptsPetTypes: ["DOG", "CAT", "RABBIT"],
      acceptsPetSizes: ["SMALL", "MEDIUM"],
      houseRules: "Emlangan va tinch hayvonlar qabul qilinadi.",
      verificationStatus: "VERIFIED",
      isFeatured: true,
      averageRating: 4.9,
      reviewCount: 4,
    },
  });

  const demoSitter5 = await prisma.user.upsert({
    where: { demoKey: "demo_sitter_bobur" },
    update: { isDemo: true, status: "ACTIVE", avatarUrl: "/images/avatar-sitter-3.jpg" },
    create: {
      id: "user_demo_sitter_5",
      demoKey: "demo_sitter_bobur",
      email: "bobur.demo@petgo.uz",
      phone: "+998906667788",
      passwordHash: demoPasswordHash,
      fullName: "Bobur Toshmatov",
      avatarUrl: "/images/avatar-sitter-3.jpg",
      city: "Toshkent",
      district: "Mirobod",
      role: "USER",
      status: "ACTIVE",
      activeMode: "SITTER",
      isDemo: true,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  const sitterProfile5 = await prisma.sitterProfile.upsert({
    where: { userId: demoSitter5.id },
    update: { verificationStatus: "VERIFIED", isFeatured: true, averageRating: 4.8, reviewCount: 3 },
    create: {
      id: "sitter_profile_demo_5",
      userId: demoSitter5.id,
      headline: "Mirobod va Yakkasaroyda professional sayr va uyga tashrif",
      bio: "Kinologiya asoslari bo'yicha o'qiganman. Faol va katta zotli itlar bilan xavfsiz sayr hamda safar paytida uyingizda xabar olish xizmati.",
      yearsExperience: 4,
      city: "Toshkent",
      district: "Mirobod",
      serviceRadiusKm: 12,
      homeType: "Kvartira",
      hasYard: false,
      hasOwnPets: false,
      acceptsPetTypes: ["DOG", "CAT"],
      acceptsPetSizes: ["SMALL", "MEDIUM", "LARGE"],
      houseRules: "Sayr uchun mustahkam tasma va bo'yinbog' kerak.",
      verificationStatus: "VERIFIED",
      isFeatured: true,
      averageRating: 4.8,
      reviewCount: 3,
    },
  });

  const demoSitter6 = await prisma.user.upsert({
    where: { demoKey: "demo_sitter_dilnoza" },
    update: { isDemo: true, status: "ACTIVE", avatarUrl: "/images/avatar-sitter-2.jpg" },
    create: {
      id: "user_demo_sitter_6",
      demoKey: "demo_sitter_dilnoza",
      email: "dilnoza.demo@petgo.uz",
      phone: "+998908889900",
      passwordHash: demoPasswordHash,
      fullName: "Dilnoza Rustamova",
      avatarUrl: "/images/avatar-sitter-2.jpg",
      city: "Samarqand",
      district: "Markaz",
      role: "USER",
      status: "ACTIVE",
      activeMode: "SITTER",
      isDemo: true,
      emailVerified: true,
      phoneVerified: true,
    },
  });

  const sitterProfile6 = await prisma.sitterProfile.upsert({
    where: { userId: demoSitter6.id },
    update: { verificationStatus: "VERIFIED", isFeatured: true, averageRating: 5.0, reviewCount: 2 },
    create: {
      id: "sitter_profile_demo_6",
      userId: demoSitter6.id,
      headline: "Samarqandda hovlili uyda pet-mehmonxona",
      bio: "Keng yashil hovlili uy. Itlar, mushuklar va quyonlarni xavfsiz parvarish qilaman.",
      yearsExperience: 3,
      city: "Samarqand",
      district: "Markaz",
      serviceRadiusKm: 15,
      homeType: "Hovlili xonadon",
      hasYard: true,
      hasOwnPets: false,
      acceptsPetTypes: ["DOG", "CAT", "RABBIT"],
      acceptsPetSizes: ["SMALL", "MEDIUM", "LARGE"],
      houseRules: "Hayvonning sevimli ozuqasini birga berib yuboring.",
      verificationStatus: "VERIFIED",
      isFeatured: true,
      averageRating: 5.0,
      reviewCount: 2,
    },
  });

  // 4. Verifications
  await prisma.sitterVerification.upsert({
    where: { sitterProfileId: demoSitterProfile.id },
    update: {},
    create: {
      id: "verif_demo_1",
      sitterProfileId: demoSitterProfile.id,
      status: "VERIFIED",
      legalFullName: "Sardorbek Rahimov",
      documentType: "ID karta (Demo)",
      documentNumberMasked: "AA ***4521",
      selfieSubmitted: true,
      addressConfirmed: true,
      reviewerId: demoAdmin.id,
      reviewNotes: "Demo tekshiruv muvaffaqiyatli tasdiqlandi.",
      submittedAt: utcDateOnly(-20),
      reviewedAt: utcDateOnly(-18),
    },
  });

  await prisma.sitterVerification.upsert({
    where: { sitterProfileId: sitterProfile2.id },
    update: {},
    create: {
      id: "verif_demo_2",
      sitterProfileId: sitterProfile2.id,
      status: "VERIFIED",
      legalFullName: "Malika Tursunova",
      documentType: "ID karta (Demo)",
      documentNumberMasked: "AB ***8810",
      selfieSubmitted: true,
      addressConfirmed: true,
      reviewerId: demoAdmin.id,
      reviewNotes: "Hujjatlar to'liq va aniq.",
      submittedAt: utcDateOnly(-15),
      reviewedAt: utcDateOnly(-14),
    },
  });

  await prisma.sitterVerification.upsert({
    where: { sitterProfileId: sitterProfile3.id },
    update: {},
    create: {
      id: "verif_demo_3",
      sitterProfileId: sitterProfile3.id,
      status: "PENDING",
      legalFullName: "Jasur Alimov",
      documentType: "Pasport (Demo)",
      documentNumberMasked: "AC ***1934",
      selfieSubmitted: true,
      addressConfirmed: true,
      submittedAt: utcDateOnly(-1),
    },
  });

  // 5. Pets for Demo Owner
  const petRex = await prisma.pet.upsert({
    where: { id: "pet_demo_rex" },
    update: { photoUrl: "/images/pet-rex.jpg" },
    create: {
      id: "pet_demo_rex",
      ownerId: demoOwner.id,
      name: "Rex",
      species: "DOG",
      breed: "Oltin retriver",
      ageMonths: 28,
      size: "LARGE",
      weightKg: 29.5,
      photoUrl: "/images/pet-rex.jpg",
      temperament: "Juda do'stona, bolalar va boshqa itlar bilan yaxshi chiqishadi.",
      feedingInstructions: "Ertalab 08:00 va kechqurun 19:00 da 250g quruq yem.",
      healthNotes: "Allergiyasi yo'q. Barcha emlashlar o'z vaqtida qilingan.",
      medicationInstructions: "Shart emas.",
      emergencyVetName: "Dr. Olimjon (VetPlus Chilonzor)",
      emergencyVetPhone: "+998712345678",
    },
  });

  const petMomiq = await prisma.pet.upsert({
    where: { id: "pet_demo_momiq" },
    update: { photoUrl: "/images/pet-momiq.jpg" },
    create: {
      id: "pet_demo_momiq",
      ownerId: demoOwner.id,
      name: "Momiq",
      species: "CAT",
      breed: "Britan kalta junli",
      ageMonths: 18,
      size: "SMALL",
      weightKg: 4.2,
      photoUrl: "/images/pet-momiq.jpg",
      temperament: "Tinch, ozoda, baland joylarda dam olishni yoqtiradi.",
      feedingInstructions: "Kuniga 3 marta oz-ozdan nam va quruq mushuk yemi.",
      healthNotes: "Faqat filtrlangan toza suv ichadi.",
      medicationInstructions: "Yo'q.",
      emergencyVetName: "Dr. Olimjon (VetPlus Chilonzor)",
      emergencyVetPhone: "+998712345678",
    },
  });

  // 6. Service Listings
  const listing1 = await prisma.serviceListing.upsert({
    where: { id: "listing_demo_boarding_sardor" },
    update: { status: "PUBLISHED", isDemo: true },
    create: {
      id: "listing_demo_boarding_sardor",
      sitterProfileId: demoSitterProfile.id,
      categoryId: "cat_boarding",
      title: "Yunusobodda hovlili uyda xavfsiz uy mehmonxonasi",
      description:
        "Itingiz yoki mushugingiz uchun keng, o'ralgan hovlili shinam xonadon. Kuniga 2 marta sayr, alohida uxlash joyi va Telegram/PetGO orqali doimiy foto hisobotlar taqdim etaman.",
      city: "Toshkent",
      district: "Yunusobod",
      pricePerUnitUzs: 140000,
      priceUnit: "PER_NIGHT",
      capacity: 3,
      acceptedSpecies: ["DOG", "CAT"],
      acceptedSizes: ["SMALL", "MEDIUM", "LARGE"],
      cancellationPolicy: "MODERATE",
      terms: "Hayvonning ovqati va sevimli o'yinchog'ini birga olib kelish tavsiya etiladi.",
      status: "PUBLISHED",
      isDemo: true,
    },
  });

  await prisma.listingPhoto.upsert({
    where: { id: "photo_demo_1" },
    update: { url: "/images/listing-boarding.jpg" },
    create: {
      id: "photo_demo_1",
      listingId: listing1.id,
      url: "/images/listing-boarding.jpg",
      caption: "Keng va xavfsiz hovli maydoni",
      sortOrder: 0,
    },
  });

  const listing2 = await prisma.serviceListing.upsert({
    where: { id: "listing_demo_walking_sardor" },
    update: { status: "PUBLISHED", isDemo: true },
    create: {
      id: "listing_demo_walking_sardor",
      sitterProfileId: demoSitterProfile.id,
      categoryId: "cat_walking",
      title: "Yunusobod va Bodomzor bo'ylab faol sayr xizmati",
      description:
        "1 soatlik faol sayr, suv ichirish, panjalarni tozalash va marshrut bo'yicha foto hisobot.",
      city: "Toshkent",
      district: "Yunusobod",
      pricePerUnitUzs: 65000,
      priceUnit: "PER_WALK",
      capacity: 2,
      acceptedSpecies: ["DOG"],
      acceptedSizes: ["SMALL", "MEDIUM", "LARGE"],
      cancellationPolicy: "FLEXIBLE",
      terms: "Bo'yinbog' va tasma egasi tomonidan taqdim etiladi.",
      status: "PUBLISHED",
      isDemo: true,
    },
  });

  await prisma.listingPhoto.upsert({
    where: { id: "photo_demo_2" },
    update: { url: "/images/listing-walking.jpg" },
    create: {
      id: "photo_demo_2",
      listingId: listing2.id,
      url: "/images/listing-walking.jpg",
      caption: "Bog' hududida kundalik sayr",
      sortOrder: 0,
    },
  });

  const listing3 = await prisma.serviceListing.upsert({
    where: { id: "listing_demo_cats_malika" },
    update: { status: "PUBLISHED", isDemo: true },
    create: {
      id: "listing_demo_cats_malika",
      sitterProfileId: sitterProfile2.id,
      categoryId: "cat_daycare",
      title: "Mushuklar va kichik itlar uchun tinch kunduzgi parvarish",
      description:
        "Mirzo Ulug'bek tumanidagi tinch xonadon. Katta itlarsiz, shovqinsiz muhit. Mushuklar uchun o'yin minorasi va alohida dam olish burchagi mavjud.",
      city: "Toshkent",
      district: "Mirzo Ulug'bek",
      pricePerUnitUzs: 110000,
      priceUnit: "PER_DAY",
      capacity: 2,
      acceptedSpecies: ["CAT", "DOG", "BIRD"],
      acceptedSizes: ["SMALL", "MEDIUM"],
      cancellationPolicy: "FLEXIBLE",
      terms: "Qafas yoki tashiydigan sumkada olib kelish ma'qul.",
      status: "PUBLISHED",
      isDemo: true,
    },
  });

  await prisma.listingPhoto.upsert({
    where: { id: "photo_demo_3" },
    update: { url: "/images/listing-cats.jpg" },
    create: {
      id: "photo_demo_3",
      listingId: listing3.id,
      url: "/images/listing-cats.jpg",
      caption: "Mushuklar uchun shinam dam olish zonasi",
      sortOrder: 0,
    },
  });

  const listing4 = await prisma.serviceListing.upsert({
    where: { id: "listing_demo_pending_jasur" },
    update: {},
    create: {
      id: "listing_demo_pending_jasur",
      sitterProfileId: sitterProfile3.id,
      categoryId: "cat_walking",
      title: "Yakkasaroyda katta zotli itlar uchun kechki sayr",
      description:
        "Katta itlar bilan ishlash tajribasiga ega sitter. Kechki 45-60 daqiqalik sayr va mashqlar.",
      city: "Toshkent",
      district: "Yakkasaroy",
      pricePerUnitUzs: 75000,
      priceUnit: "PER_WALK",
      capacity: 1,
      acceptedSpecies: ["DOG"],
      acceptedSizes: ["MEDIUM", "LARGE"],
      cancellationPolicy: "MODERATE",
      status: "PENDING_REVIEW",
      isDemo: true,
    },
  });

  await prisma.listingPhoto.upsert({
    where: { id: "photo_demo_4" },
    update: { url: "/images/listing-daycare.jpg" },
    create: {
      id: "photo_demo_4",
      listingId: listing4.id,
      url: "/images/listing-daycare.jpg",
      caption: "Faol itlar uchun kunduzgi o'yin va sayr",
      sortOrder: 0,
    },
  });

  // Additional published listings across all 4 categories & districts
  const extraListings = [
    {
      id: "listing_demo_homevisit_malika",
      photoId: "photo_demo_5",
      sitterProfileId: sitterProfile2.id,
      categoryId: "cat_home_visit",
      title: "Mushuk va quyonlarga uyingizda kunlik parvarish",
      description:
        "Safarda bo'lsangiz uyingizga kelib ovqatlantiraman, suvini yangilayman, qum qutisini tozalayman va video hisobot yuboraman.",
      city: "Toshkent",
      district: "Mirzo Ulug'bek",
      pricePerUnitUzs: 85000,
      priceUnit: "PER_VISIT" as const,
      capacity: 3,
      acceptedSpecies: ["CAT", "BIRD", "RABBIT"] as ("DOG" | "CAT" | "BIRD" | "RABBIT" | "OTHER")[],
      acceptedSizes: ["SMALL", "MEDIUM"] as ("SMALL" | "MEDIUM" | "LARGE")[],
      cancellationPolicy: "FLEXIBLE" as const,
      terms: "Kalit topshirish oldindan kelishiladi.",
      photoUrl: "/images/listing-cats.jpg",
      caption: "Uyingizda xotirjam va ehtiyotkor parvarish",
    },
    {
      id: "listing_demo_daycare_nilufar",
      photoId: "photo_demo_6",
      sitterProfileId: sitterProfile4.id,
      categoryId: "cat_daycare",
      title: "Chilonzorda kichik va o'rta itlar uchun kunduzgi bog'cha",
      description:
        "Ertalabdan kechgacha nazorat ostida o'yin, dam olish va vaqtida ovqatlanish. Kichik va do'stona itlar uchun ideal muhit.",
      city: "Toshkent",
      district: "Chilonzor",
      pricePerUnitUzs: 95000,
      priceUnit: "PER_DAY" as const,
      capacity: 3,
      acceptedSpecies: ["DOG", "CAT"] as ("DOG" | "CAT" | "BIRD" | "RABBIT" | "OTHER")[],
      acceptedSizes: ["SMALL", "MEDIUM"] as ("SMALL" | "MEDIUM" | "LARGE")[],
      cancellationPolicy: "FLEXIBLE" as const,
      terms: "08:00 dan 20:00 gacha qabul qilinadi.",
      photoUrl: "/images/listing-daycare.jpg",
      caption: "Yorug' xonada o'yin va parvarish",
    },
    {
      id: "listing_demo_boarding_nilufar",
      photoId: "photo_demo_7",
      sitterProfileId: sitterProfile4.id,
      categoryId: "cat_boarding",
      title: "Chilonzorda uy sharoitida tinch tunab qolish",
      description:
        "Keng va ozoda kvartirada mushuk va kichik itlar uchun xavfsiz uy mehmonxonasi. Kuniga 2 marta foto hisobot.",
      city: "Toshkent",
      district: "Chilonzor",
      pricePerUnitUzs: 125000,
      priceUnit: "PER_NIGHT" as const,
      capacity: 2,
      acceptedSpecies: ["DOG", "CAT", "RABBIT"] as ("DOG" | "CAT" | "BIRD" | "RABBIT" | "OTHER")[],
      acceptedSizes: ["SMALL", "MEDIUM"] as ("SMALL" | "MEDIUM" | "LARGE")[],
      cancellationPolicy: "MODERATE" as const,
      terms: "Sevimli ozuqa va yostiqchasini olib kelish tavsiya etiladi.",
      photoUrl: "/images/listing-boarding.jpg",
      caption: "Shinam va xavfsiz dam olish joyi",
    },
    {
      id: "listing_demo_walking_bobur",
      photoId: "photo_demo_8",
      sitterProfileId: sitterProfile5.id,
      categoryId: "cat_walking",
      title: "Mirobod va Markaziy bog'da ertalabki va kechki sayr",
      description:
        "Faol va katta zotli itlar uchun 60 daqiqalik xavfsiz sayr, GPS marshrut va panjalarni tozalash.",
      city: "Toshkent",
      district: "Mirobod",
      pricePerUnitUzs: 55000,
      priceUnit: "PER_WALK" as const,
      capacity: 2,
      acceptedSpecies: ["DOG"] as ("DOG" | "CAT" | "BIRD" | "RABBIT" | "OTHER")[],
      acceptedSizes: ["SMALL", "MEDIUM", "LARGE"] as ("SMALL" | "MEDIUM" | "LARGE")[],
      cancellationPolicy: "FLEXIBLE" as const,
      terms: "Tasma va bo'yinbog' egasi tomonidan taqdim etiladi.",
      photoUrl: "/images/listing-walking.jpg",
      caption: "Parkda faol sayr va mashg'ulot",
    },
    {
      id: "listing_demo_homevisit_bobur",
      photoId: "photo_demo_9",
      sitterProfileId: sitterProfile5.id,
      categoryId: "cat_home_visit",
      title: "Yakkasaroyda uyingizga borib ovqatlantirish va nazorat",
      description:
        "Ish safarida bo'lganingizda itingiz yoki mushugingizni uyingizda ovqatlantirish, dori berish va qisqa sayr qildirish.",
      city: "Toshkent",
      district: "Yakkasaroy",
      pricePerUnitUzs: 75000,
      priceUnit: "PER_VISIT" as const,
      capacity: 3,
      acceptedSpecies: ["DOG", "CAT"] as ("DOG" | "CAT" | "BIRD" | "RABBIT" | "OTHER")[],
      acceptedSizes: ["SMALL", "MEDIUM", "LARGE"] as ("SMALL" | "MEDIUM" | "LARGE")[],
      cancellationPolicy: "MODERATE" as const,
      terms: "Tashrif vaqti oldindan belgilanadi.",
      photoUrl: "/images/listing-daycare.jpg",
      caption: "Uyda xabar olish va kunlik g'amxo'rlik",
    },
    {
      id: "listing_demo_boarding_samarqand",
      photoId: "photo_demo_10",
      sitterProfileId: sitterProfile6.id,
      categoryId: "cat_boarding",
      title: "Samarqandda hovlili uyda pet-mehmonxona",
      description:
        "Samarqand markazida yashil hovlili xonadon. Itlar va mushuklar uchun xavfsiz, toza va mehribon parvarish.",
      city: "Samarqand",
      district: "Markaz",
      pricePerUnitUzs: 115000,
      priceUnit: "PER_NIGHT" as const,
      capacity: 3,
      acceptedSpecies: ["DOG", "CAT", "RABBIT"] as ("DOG" | "CAT" | "BIRD" | "RABBIT" | "OTHER")[],
      acceptedSizes: ["SMALL", "MEDIUM", "LARGE"] as ("SMALL" | "MEDIUM" | "LARGE")[],
      cancellationPolicy: "MODERATE" as const,
      terms: "Barcha o'lchamdagi tinch hayvonlar qabul qilinadi.",
      photoUrl: "/images/listing-boarding.jpg",
      caption: "Hovlili uyda qulay pet-mehmonxona",
    },
  ];

  const publishedListingIds = [listing1.id, listing2.id, listing3.id];
  for (const item of extraListings) {
    await prisma.serviceListing.upsert({
      where: { id: item.id },
      update: { status: "PUBLISHED", isDemo: true },
      create: {
        id: item.id,
        sitterProfileId: item.sitterProfileId,
        categoryId: item.categoryId,
        title: item.title,
        description: item.description,
        city: item.city,
        district: item.district,
        pricePerUnitUzs: item.pricePerUnitUzs,
        priceUnit: item.priceUnit,
        capacity: item.capacity,
        acceptedSpecies: item.acceptedSpecies,
        acceptedSizes: item.acceptedSizes,
        cancellationPolicy: item.cancellationPolicy,
        terms: item.terms,
        status: "PUBLISHED",
        isDemo: true,
      },
    });
    await prisma.listingPhoto.upsert({
      where: { id: item.photoId },
      update: { url: item.photoUrl },
      create: {
        id: item.photoId,
        listingId: item.id,
        url: item.photoUrl,
        caption: item.caption,
        sortOrder: 0,
      },
    });
    publishedListingIds.push(item.id);
  }

  // Availability for next 21 days on all published listings
  for (const listingId of publishedListingIds) {
    for (let day = 0; day <= 21; day++) {
      const date = utcDateOnly(day);
      await prisma.listingAvailability.upsert({
        where: { listingId_date: { listingId, date } },
        update: {},
        create: {
          listingId,
          date,
          isAvailable: true,
        },
      });
    }
  }

  // 7. Commission & Insurance Settings
  const existingCommission = await prisma.commissionSetting.findFirst({ where: { isActive: true } });
  if (!existingCommission) {
    await prisma.commissionSetting.create({
      data: {
        id: "comm_default",
        ownerFeeBps: 500, // 5%
        sitterCommissionBps: 1200, // 12%
        effectiveFrom: utcDateOnly(-30),
        isActive: true,
        updatedById: demoAdmin.id,
        notes: "Boshlang'ich demo komissiya stavkasi",
      },
    });
  }

  const insBasic = await prisma.insurancePackage.upsert({
    where: { slug: "demo-basic-care" },
    update: {},
    create: {
      id: "ins_demo_basic",
      slug: "demo-basic-care",
      nameUz: "Bazaviy parvarish himoyasi (Demo)",
      descriptionUz: "Demo rejimdagi simulyatsiya qilingan qo'shimcha veterinariya himoyasi.",
      priceUzs: 25000,
      coverageLimitUzs: 2000000,
      isSimulatedOnly: true,
      isActive: true,
    },
  });

  await prisma.insurancePackage.upsert({
    where: { slug: "demo-plus-care" },
    update: {},
    create: {
      id: "ins_demo_plus",
      slug: "demo-plus-care",
      nameUz: "Kengaytirilgan himoya paketi (Demo)",
      descriptionUz: "Demo rejimdagi kengaytirilgan shartli qoplama — haqiqiy sug'urta emas.",
      priceUzs: 45000,
      coverageLimitUzs: 5000000,
      isSimulatedOnly: true,
      isActive: true,
    },
  });

  // 8. Owner Care Requests (OLX-like)
  const careReq1 = await prisma.ownerCareRequest.upsert({
    where: { id: "carereq_demo_1" },
    update: {},
    create: {
      id: "carereq_demo_1",
      ownerId: demoOwner.id,
      categoryId: "cat_boarding",
      title: "Dam olish kunlari Rexga qarovchi ishonchli sitter kerak",
      description:
        "Shamba-yakshanba kunlari Chilonzor yoki yaqin tumanlarda itim Rexga qaray oladigan tajribali sitter izlayman. Kuniga 2 mahal sayr va ovqatlanish jadvali bor.",
      petIds: [petRex.id],
      species: "DOG",
      city: "Toshkent",
      district: "Chilonzor",
      startDate: utcDateOnly(4),
      endDate: utcDateOnly(6),
      budgetUzs: 380000,
      status: "OPEN",
      isDemo: true,
    },
  });

  await prisma.careRequestResponse.upsert({
    where: { requestId_sitterId: { requestId: careReq1.id, sitterId: demoSitter.id } },
    update: {},
    create: {
      id: "careresp_demo_1",
      requestId: careReq1.id,
      sitterId: demoSitter.id,
      listingId: listing1.id,
      proposedPriceUzs: 360000,
      message: "Assalomu alaykum! Rexni hovlili uyimda bajonidil qabul qilaman. Tajribam 4 yil.",
      status: "PENDING",
    },
  });

  // 9. Seeded Bookings (Completed + Requested)
  const completedBooking = await prisma.booking.upsert({
    where: { bookingNumber: "PG-2026-1001" },
    update: {},
    create: {
      id: "booking_demo_completed",
      bookingNumber: "PG-2026-1001",
      ownerId: demoOwner.id,
      sitterId: demoSitter.id,
      listingId: listing1.id,
      startDate: utcDateOnly(-10),
      endDate: utcDateOnly(-8),
      unitsCount: 3,
      handoverType: "AT_SITTER",
      handoverAddress: "Yunusobod 4-mavze",
      specialInstructions: "Rex kechqurun sayrdan keyin iliq suv ichishni yoqtiradi.",
      selectedAddOns: [{ id: "daily_photo_report", label: "Kundalik foto va video hisobot", priceUzs: 15000 }],
      status: "COMPLETED",
      insurancePackageId: insBasic.id,
      insuranceSimulated: true,
      isDemo: true,
    },
  });

  await prisma.bookingPet.upsert({
    where: { bookingId_petId: { bookingId: completedBooking.id, petId: petRex.id } },
    update: {},
    create: { bookingId: completedBooking.id, petId: petRex.id },
  });

  await prisma.bookingPriceBreakdown.upsert({
    where: { bookingId: completedBooking.id },
    update: {},
    create: {
      bookingId: completedBooking.id,
      currency: "UZS",
      unitPriceUzs: 140000,
      unitsCount: 3,
      subtotalUzs: 420000,
      addOnsUzs: 15000,
      insuranceUzs: 25000,
      ownerFeeRateBps: 500,
      sitterCommissionRateBps: 1200,
      ownerServiceFeeUzs: 21750,
      platformCommissionUzs: 52200,
      sitterPayoutUzs: 382800,
      totalPayableUzs: 481750,
      cancellationPolicySnapshot: "MODERATE",
      isDemoTransaction: true,
    },
  });

  await prisma.payment.upsert({
    where: { bookingId: completedBooking.id },
    update: {},
    create: {
      bookingId: completedBooking.id,
      userId: demoOwner.id,
      provider: "DEMO_SANDBOX",
      status: "PAID_DEMO",
      amountUzs: 481750,
      currency: "UZS",
      externalReference: "DEMO-PAY-PG-2026-1001",
      isDemo: true,
    },
  });

  await prisma.review.upsert({
    where: { bookingId: completedBooking.id },
    update: {},
    create: {
      id: "review_demo_1",
      bookingId: completedBooking.id,
      authorId: demoOwner.id,
      targetSitterId: demoSitter.id,
      rating: 5,
      comment:
        "Sardor juda mas'uliyatli sitter ekan! Har kuni Rexning o'ynab yurgan video va rasmlarini yuborib turdi.",
      status: "VISIBLE",
    },
  });

  const requestedBooking = await prisma.booking.upsert({
    where: { bookingNumber: "PG-2026-1002" },
    update: {},
    create: {
      id: "booking_demo_requested",
      bookingNumber: "PG-2026-1002",
      ownerId: demoOwner.id,
      sitterId: demoSitter.id,
      listingId: listing2.id,
      startDate: utcDateOnly(2),
      endDate: utcDateOnly(2),
      unitsCount: 1,
      handoverType: "AT_OWNER",
      handoverAddress: "Chilonzor 9-mavze, 12-uy",
      specialInstructions: "1 soatlik kechki sayr uchun soat 18:00 da keling.",
      selectedAddOns: [],
      status: "REQUESTED",
      insuranceSimulated: true,
      isDemo: true,
    },
  });

  await prisma.bookingPet.upsert({
    where: { bookingId_petId: { bookingId: requestedBooking.id, petId: petRex.id } },
    update: {},
    create: { bookingId: requestedBooking.id, petId: petRex.id },
  });

  await prisma.bookingPriceBreakdown.upsert({
    where: { bookingId: requestedBooking.id },
    update: {},
    create: {
      bookingId: requestedBooking.id,
      currency: "UZS",
      unitPriceUzs: 65000,
      unitsCount: 1,
      subtotalUzs: 65000,
      addOnsUzs: 0,
      insuranceUzs: 0,
      ownerFeeRateBps: 500,
      sitterCommissionRateBps: 1200,
      ownerServiceFeeUzs: 3250,
      platformCommissionUzs: 7800,
      sitterPayoutUzs: 57200,
      totalPayableUzs: 68250,
      cancellationPolicySnapshot: "FLEXIBLE",
      isDemoTransaction: true,
    },
  });

  await prisma.payment.upsert({
    where: { bookingId: requestedBooking.id },
    update: {},
    create: {
      bookingId: requestedBooking.id,
      userId: demoOwner.id,
      provider: "DEMO_SANDBOX",
      status: "AUTHORIZED",
      amountUzs: 68250,
      currency: "UZS",
      externalReference: "DEMO-AUTH-PG-2026-1002",
      isDemo: true,
    },
  });

  // 10. Conversation & Messages
  const convo = await prisma.conversation.upsert({
    where: { id: "convo_demo_1" },
    update: {},
    create: {
      id: "convo_demo_1",
      bookingId: completedBooking.id,
      subject: "PG-2026-1001 — Rex parvarishi",
      isDemo: true,
    },
  });

  await prisma.conversationParticipant.upsert({
    where: { conversationId_userId: { conversationId: convo.id, userId: demoOwner.id } },
    update: {},
    create: { conversationId: convo.id, userId: demoOwner.id },
  });

  await prisma.conversationParticipant.upsert({
    where: { conversationId_userId: { conversationId: convo.id, userId: demoSitter.id } },
    update: {},
    create: { conversationId: convo.id, userId: demoSitter.id },
  });

  const existingMsgs = await prisma.message.count({ where: { conversationId: convo.id } });
  if (existingMsgs === 0) {
    await prisma.message.createMany({
      data: [
        {
          id: "msg_demo_1",
          conversationId: convo.id,
          senderId: demoOwner.id,
          body: "Salom Sardor! Rexni soat 10:00 atrofida olib borsam bo'ladimi?",
        },
        {
          id: "msg_demo_2",
          conversationId: convo.id,
          senderId: demoSitter.id,
          body: "Assalomu alaykum Aziza! Albatta, soat 10:00 da bemalol kutib olaman.",
        },
      ],
    });
  }

  // 11. Favorite & Notifications & Sample Report & Platform Settings
  await prisma.favorite.upsert({
    where: { userId_sitterProfileId: { userId: demoOwner.id, sitterProfileId: demoSitterProfile.id } },
    update: {},
    create: { userId: demoOwner.id, sitterProfileId: demoSitterProfile.id },
  });

  const notifCount = await prisma.notification.count({ where: { userId: demoSitter.id } });
  if (notifCount === 0) {
    await prisma.notification.create({
      data: {
        id: "notif_demo_sitter_1",
        userId: demoSitter.id,
        type: "BOOKING_REQUESTED",
        title: "Yangi bandlov so'rovi (PG-2026-1002)",
        body: "Aziza Karimova Rex uchun sayr xizmatiga bandlov so'rovi yubordi.",
        linkUrl: "/dashboard?tab=bookings",
      },
    });
  }

  const ownerNotifCount = await prisma.notification.count({ where: { userId: demoOwner.id } });
  if (ownerNotifCount === 0) {
    await prisma.notification.create({
      data: {
        id: "notif_demo_owner_1",
        userId: demoOwner.id,
        type: "CARE_REQUEST_RESPONSE",
        title: "So'rovingizga yangi taklif keldi",
        body: "Sardor Rahimov sizning parvarish so'rovingizga javob qoldirdi.",
        linkUrl: "/requests",
      },
    });
  }

  await prisma.report.upsert({
    where: { id: "report_demo_1" },
    update: {},
    create: {
      id: "report_demo_1",
      reporterId: demoOwner.id,
      targetType: "LISTING",
      targetId: "listing_demo_pending_jasur",
      reason: "Tasdiqlanmagan sitter e'loni tekshiruvi",
      details: "Demo moderatsiya navbatini sinash uchun namunaviy murojaat.",
      status: "OPEN",
    },
  });

  await prisma.platformSetting.upsert({
    where: { key: "site_config" },
    update: {},
    create: {
      key: "site_config",
      value: {
        platformName: "PetGO",
        supportPhone: "+998 71 200 00 00",
        supportEmail: "support@petgo.uz",
        defaultCity: "Toshkent",
        autoApproveListings: false,
        announcementUz: "Demo rejim: barcha to'lovlar va sug'urta funksiyalari sinov tarzida ishlaydi.",
      },
      description: "Asosiy platforma sozlamalari",
      updatedById: demoAdmin.id,
    },
  });

  // Capabilities (authorization source of truth for Owner & Sitter modes)
  const capabilityPairs: Array<{ userId: string; mode: "OWNER" | "SITTER"; onboarded: boolean }> = [
    { userId: demoOwner.id, mode: "OWNER", onboarded: true },
    { userId: demoOwner.id, mode: "SITTER", onboarded: false },
    { userId: demoSitter.id, mode: "OWNER", onboarded: true },
    { userId: demoSitter.id, mode: "SITTER", onboarded: true },
    { userId: demoSitter2.id, mode: "OWNER", onboarded: true },
    { userId: demoSitter2.id, mode: "SITTER", onboarded: true },
    { userId: demoSitter3.id, mode: "OWNER", onboarded: true },
    { userId: demoSitter3.id, mode: "SITTER", onboarded: true },
    { userId: demoSitter4.id, mode: "OWNER", onboarded: true },
    { userId: demoSitter4.id, mode: "SITTER", onboarded: true },
    { userId: demoSitter5.id, mode: "OWNER", onboarded: true },
    { userId: demoSitter5.id, mode: "SITTER", onboarded: true },
    { userId: demoSitter6.id, mode: "OWNER", onboarded: true },
    { userId: demoSitter6.id, mode: "SITTER", onboarded: true },
  ];
  for (const c of capabilityPairs) {
    await prisma.userCapability.upsert({
      where: { userId_mode: { userId: c.userId, mode: c.mode } },
      update: {},
      create: {
        userId: c.userId,
        mode: c.mode,
        onboardedAt: c.onboarded ? new Date() : null,
      },
    });
  }

  // Enrich demo pets with allergies/vaccinations/behaviorRisks
  await prisma.pet.updateMany({
    where: { id: "pet_demo_rex", allergies: null },
    data: {
      allergies: "Tovuq oqsiliga yengil sezuvchanlik",
      vaccinations: "Quturish va kompleks emlash (2026-yil yanvar)",
      behaviorRisks: "Boshqa katta itlarga tez yugurib borishi mumkin — sayrda tasma shart",
    },
  });
  await prisma.pet.updateMany({
    where: { id: "pet_demo_momiq", allergies: null },
    data: {
      allergies: "Sut mahsulotlari berilmasin",
      vaccinations: "Kompleks emlash (2026-yil fevral)",
      behaviorRisks: "Begona shovqindan qo'rqadi, sokin muhit kerak",
    },
  });

  // Emergency contact for demo owner
  const ecCount = await prisma.emergencyContact.count({ where: { userId: demoOwner.id } });
  if (ecCount === 0) {
    await prisma.emergencyContact.create({
      data: {
        userId: demoOwner.id,
        name: "Jamshid Karimov",
        phone: "+998901239988",
        relation: "Akasi",
        isPrimary: true,
      },
    });
  }

  // Seed 8 legal document templates (A-H) initially as DRAFT
  await seedLegalTemplates(prisma);

  console.log("PetGO database seeded successfully (idempotent).");
}

if (require.main === module) {
  seedDatabase()
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
