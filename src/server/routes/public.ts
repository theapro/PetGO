import { Router } from "express";
import type { PetSize, PetSpecies, Prisma } from "@prisma/client";
import { z } from "zod";
import { env } from "../config/env";
import { prisma } from "../db/prisma";
import { AppError, asyncHandler, paramStr } from "../lib/errors";

export const publicRouter = Router();

publicRouter.get(
  "/home",
  asyncHandler(async (_req, res) => {
    const [categories, animalTypes, featuredListings, insurancePackages, siteConfig, stats] =
      await Promise.all([
        prisma.serviceCategory.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        }),
        prisma.animalType.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        }),
        prisma.serviceListing.findMany({
          where: {
            status: "PUBLISHED",
            sitterProfile: {
              user: { status: "ACTIVE", deletedAt: null },
            },
          },
          include: {
            category: true,
            photos: { orderBy: { sortOrder: "asc" } },
            sitterProfile: {
              include: {
                user: {
                  select: {
                    id: true,
                    fullName: true,
                    avatarUrl: true,
                    city: true,
                    district: true,
                    isDemo: true,
                  },
                },
              },
            },
          },
          orderBy: [
            { sitterProfile: { isFeatured: "desc" } },
            { sitterProfile: { averageRating: "desc" } },
            { createdAt: "desc" },
          ],
          take: 6,
        }),
        prisma.insurancePackage.findMany({
          where: { isActive: true },
          orderBy: { priceUzs: "asc" },
        }),
        prisma.platformSetting.findUnique({ where: { key: "site_config" } }),
        Promise.all([
          prisma.serviceListing.count({ where: { status: "PUBLISHED" } }),
          prisma.sitterProfile.count({ where: { verificationStatus: "VERIFIED" } }),
          prisma.booking.count({ where: { status: "COMPLETED" } }),
        ]),
      ]);

    return res.json({
      ok: true,
      data: {
        demoMode: env.demoMode,
        categories,
        animalTypes,
        featuredListings,
        insurancePackages,
        siteConfig: siteConfig?.value || null,
        stats: {
          publishedListings: stats[0],
          verifiedSitters: stats[1],
          completedBookings: stats[2],
        },
      },
    });
  })
);

publicRouter.get(
  "/listings",
  asyncHandler(async (req, res) => {
    const city = typeof req.query.city === "string" ? req.query.city.trim() : "";
    const district = typeof req.query.district === "string" ? req.query.district.trim() : "";
    const categorySlug = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const species = typeof req.query.species === "string" ? req.query.species.trim() : "";
    const size = typeof req.query.size === "string" ? req.query.size.trim() : "";
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
    const minRating = req.query.minRating ? Number(req.query.minRating) : undefined;
    const verifiedOnly = req.query.verifiedOnly === "true";
    const startDate = typeof req.query.startDate === "string" ? req.query.startDate.trim() : "";
    const endDate = typeof req.query.endDate === "string" ? req.query.endDate.trim() : "";
    const sort = typeof req.query.sort === "string" ? req.query.sort : "recommended";
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(24, Math.max(1, Number(req.query.limit || 12)));

    const where: Prisma.ServiceListingWhereInput = {
      status: "PUBLISHED",
      sitterProfile: {
        user: { status: "ACTIVE", deletedAt: null },
        ...(verifiedOnly ? { verificationStatus: "VERIFIED" } : {}),
        ...(minRating && Number.isFinite(minRating) ? { averageRating: { gte: minRating } } : {}),
      },
    };

    if (city) where.city = { contains: city, mode: "insensitive" };
    if (district) where.district = { contains: district, mode: "insensitive" };
    if (categorySlug) where.category = { slug: categorySlug };
    if (species && ["DOG", "CAT", "BIRD", "RABBIT", "OTHER"].includes(species)) {
      where.acceptedSpecies = { has: species as PetSpecies };
    }
    if (size && ["SMALL", "MEDIUM", "LARGE"].includes(size)) {
      where.acceptedSizes = { has: size as PetSize };
    }
    if ((minPrice && Number.isFinite(minPrice)) || (maxPrice && Number.isFinite(maxPrice))) {
      where.pricePerUnitUzs = {
        ...(minPrice && Number.isFinite(minPrice) ? { gte: minPrice } : {}),
        ...(maxPrice && Number.isFinite(maxPrice) ? { lte: maxPrice } : {}),
      };
    }
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { district: { contains: q, mode: "insensitive" } },
        { sitterProfile: { user: { fullName: { contains: q, mode: "insensitive" } } } },
      ];
    }

    if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      const s = new Date(`${startDate}T00:00:00.000Z`);
      const e =
        endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)
          ? new Date(`${endDate}T00:00:00.000Z`)
          : s;

      where.availability = {
        none: {
          date: { gte: s, lte: e },
          isAvailable: false,
        },
      };
    }

    let orderBy: Prisma.ServiceListingOrderByWithRelationInput[] = [
      { sitterProfile: { isFeatured: "desc" } },
      { sitterProfile: { averageRating: "desc" } },
      { createdAt: "desc" },
    ];
    if (sort === "price_asc") orderBy = [{ pricePerUnitUzs: "asc" }];
    if (sort === "price_desc") orderBy = [{ pricePerUnitUzs: "desc" }];
    if (sort === "rating_desc") orderBy = [{ sitterProfile: { averageRating: "desc" } }];

    const allCandidates = await prisma.serviceListing.findMany({
      where,
      include: {
        category: true,
        photos: { orderBy: { sortOrder: "asc" } },
        sitterProfile: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                district: true,
                isDemo: true,
              },
            },
          },
        },
        ...(startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
          ? {
              bookings: {
                where: {
                  status: { in: ["REQUESTED", "ACCEPTED", "IN_PROGRESS"] },
                },
                select: { id: true, startDate: true, endDate: true },
              },
            }
          : {}),
      },
      orderBy,
    });

    let filtered = allCandidates;
    if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      const s = new Date(`${startDate}T00:00:00.000Z`);
      const e =
        endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)
          ? new Date(`${endDate}T00:00:00.000Z`)
          : s;

      filtered = allCandidates.filter((item) => {
        const bookings = (item as typeof item & { bookings?: Array<{ startDate: Date; endDate: Date }> }).bookings || [];
        const overlapping = bookings.filter((b) => b.startDate <= e && b.endDate >= s);
        return overlapping.length < item.capacity;
      });
    }

    const total = filtered.length;
    const items = filtered.slice((page - 1) * limit, page * limit).map((item) => {
      const { bookings: _b, ...rest } = item as typeof item & { bookings?: unknown };
      return rest;
    });

    return res.json({
      ok: true,
      data: {
        items,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  })
);

publicRouter.get(
  "/listings/:id",
  asyncHandler(async (req, res) => {
    const id = paramStr(req.params.id);
    const listing = await prisma.serviceListing.findUnique({
      where: { id },
      include: {
        category: true,
        photos: { orderBy: { sortOrder: "asc" } },
        availability: {
          where: { date: { gte: new Date(new Date().toISOString().slice(0, 10)) } },
          orderBy: { date: "asc" },
          take: 45,
        },
        sitterProfile: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                avatarUrl: true,
                city: true,
                district: true,
                isDemo: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    if (!listing) {
      throw new AppError(404, "LISTING_NOT_FOUND", "Xizmat e'loni topilmadi.");
    }

    const isOwnerOfListing = req.auth?.user.id === listing.sitterProfile.userId;
    const isAdmin = req.auth && ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(req.auth.user.role);
    if (listing.status !== "PUBLISHED" && !isOwnerOfListing && !isAdmin) {
      throw new AppError(404, "LISTING_NOT_FOUND", "Bu e'lon hozirda mavjud emas.");
    }

    const [reviews, activeBookings, commission, insurancePackages] = await Promise.all([
      prisma.review.findMany({
        where: { targetSitterId: listing.sitterProfile.userId, status: "VISIBLE" },
        include: {
          author: { select: { id: true, fullName: true, avatarUrl: true, city: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.booking.findMany({
        where: {
          listingId: listing.id,
          status: { in: ["REQUESTED", "ACCEPTED", "IN_PROGRESS"] },
          endDate: { gte: new Date(new Date().toISOString().slice(0, 10)) },
        },
        select: { startDate: true, endDate: true },
      }),
      prisma.commissionSetting.findFirst({
        where: { isActive: true },
        orderBy: { effectiveFrom: "desc" },
      }),
      prisma.insurancePackage.findMany({
        where: { isActive: true },
        orderBy: { priceUzs: "asc" },
      }),
    ]);

    return res.json({
      ok: true,
      data: {
        listing,
        reviews,
        bookedRanges: activeBookings,
        commissionRates: {
          ownerFeeBps: commission?.ownerFeeBps ?? 500,
          sitterCommissionBps: commission?.sitterCommissionBps ?? 1200,
        },
        insurancePackages,
      },
    });
  })
);

publicRouter.get(
  "/sitters/:id",
  asyncHandler(async (req, res) => {
    const sitterProfile = await prisma.sitterProfile.findUnique({
      where: { id: paramStr(req.params.id) },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            city: true,
            district: true,
            isDemo: true,
            createdAt: true,
          },
        },
        listings: {
          where: { status: "PUBLISHED" },
          include: {
            category: true,
            photos: { orderBy: { sortOrder: "asc" } },
          },
        },
      },
    });

    if (!sitterProfile) {
      throw new AppError(404, "SITTER_NOT_FOUND", "Sitter profili topilmadi.");
    }

    const reviews = await prisma.review.findMany({
      where: { targetSitterId: sitterProfile.userId, status: "VISIBLE" },
      include: {
        author: { select: { id: true, fullName: true, avatarUrl: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({
      ok: true,
      data: {
        sitterProfile,
        reviews,
      },
    });
  })
);

publicRouter.post(
  "/support",
  asyncHandler(async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      contact: z.string().trim().min(4).max(120),
      subject: z.string().trim().min(3).max(160),
      message: z.string().trim().min(10).max(2000),
    });
    const input = schema.parse(req.body);
    const ticket = await prisma.supportTicket.create({
      data: {
        userId: req.auth?.user.id || null,
        name: input.name,
        contact: input.contact,
        subject: input.subject,
        message: input.message,
      },
    });
    return res.status(201).json({ ok: true, data: { ticket } });
  })
);
