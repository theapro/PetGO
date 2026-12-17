"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  Flag,
  Heart,
  Home,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import {
  AlertBox,
  Badge,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";
import {
  ADDON_CATALOG,
  CANCELLATION_POLICY_LABELS,
  HANDOVER_TYPE_LABELS,
  PET_SIZE_LABELS,
  PET_SPECIES_LABELS,
  PRICE_UNIT_LABELS,
} from "@/shared/constants";
import { diffDaysInclusive, formatDateUz, formatUzs } from "@/shared/format";

interface ListingDetailPayload {
  listing: {
    id: string;
    title: string;
    description: string;
    city: string;
    district: string;
    pricePerUnitUzs: number;
    priceUnit: string;
    capacity: number;
    acceptedSpecies: string[];
    acceptedSizes: string[];
    cancellationPolicy: string;
    terms: string | null;
    status: string;
    category: { nameUz: string; slug: string };
    photos: Array<{ id: string; url: string; caption: string | null }>;
    availability: Array<{ date: string; isAvailable: boolean }>;
    sitterProfile: {
      id: string;
      userId: string;
      headline: string | null;
      bio: string | null;
      yearsExperience: number;
      serviceRadiusKm: number;
      homeType: string | null;
      hasYard: boolean;
      hasOwnPets: boolean;
      houseRules: string | null;
      verificationStatus: string;
      averageRating: number;
      reviewCount: number;
      user: {
        id: string;
        fullName: string;
        avatarUrl: string | null;
        city: string;
        district: string | null;
        isDemo: boolean;
      };
    };
  };
  reviews: Array<{
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
    author: { fullName: string; avatarUrl: string | null; city: string };
  }>;
  bookedRanges: Array<{ startDate: string; endDate: string }>;
  commissionRates: { ownerFeeBps: number; sitterCommissionBps: number };
  insurancePackages: Array<{
    id: string;
    nameUz: string;
    descriptionUz: string;
    priceUzs: number;
    coverageLimitUzs: number;
    isSimulatedOnly: boolean;
  }>;
}

interface PetItem {
  id: string;
  name: string;
  species: string;
  size: string;
}

export default function SitterListingDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loginDemo } = useAuth();

  const [detail, setDetail] = useState<ListingDetailPayload | null>(null);
  const [pets, setPets] = useState<PetItem[]>([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [selectedPetIds, setSelectedPetIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(tomorrow);
  const [endDate, setEndDate] = useState(tomorrow);
  const [handoverType, setHandoverType] = useState("AT_SITTER");
  const [handoverAddress, setHandoverAddress] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [insurancePackageId, setInsurancePackageId] = useState("");
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportMessage, setReportMessage] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<ListingDetailPayload>(`/api/public/listings/${params.id}`);
      setDetail(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "E'lon yuklanmadi.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!user) {
      setPets([]);
      setIsFavorite(false);
      return;
    }
    apiFetch<{ pets: PetItem[] }>("/api/pets")
      .then((d) => {
        setPets(d.pets);
        if (d.pets.length > 0) {
          const acceptedSpecies = detail?.listing.acceptedSpecies || [];
          const acceptedSizes = detail?.listing.acceptedSizes || [];
          const compatible = d.pets.find(
            (p) =>
              (acceptedSpecies.length === 0 || acceptedSpecies.includes(p.species)) &&
              (acceptedSizes.length === 0 || acceptedSizes.includes(p.size))
          );
          setSelectedPetIds((prev) => {
            if (prev.length > 0) {
              const validPrev = prev.filter((id) => {
                const p = d.pets.find((x) => x.id === id);
                if (!p) return false;
                return (
                  (acceptedSpecies.length === 0 || acceptedSpecies.includes(p.species)) &&
                  (acceptedSizes.length === 0 || acceptedSizes.includes(p.size))
                );
              });
              if (validPrev.length > 0) return validPrev;
            }
            return compatible ? [compatible.id] : [];
          });
        }
      })
      .catch(() => {});

    if (detail?.listing.sitterProfile.id) {
      apiFetch<{ favorites: Array<{ sitterProfileId: string }> }>("/api/favorites")
        .then((d) => {
          setIsFavorite(d.favorites.some((f) => f.sitterProfileId === detail.listing.sitterProfile.id));
        })
        .catch(() => {});
    }
  }, [user, detail?.listing.sitterProfile.id, detail?.listing.acceptedSpecies, detail?.listing.acceptedSizes]);

  const estimate = useMemo(() => {
    if (!detail) return null;
    const days = startDate && endDate && endDate >= startDate ? diffDaysInclusive(startDate, endDate) : 1;
    const petCount = Math.max(1, selectedPetIds.length);
    const subtotal = detail.listing.pricePerUnitUzs * days * petCount;
    const addOnsSum = ADDON_CATALOG.filter((a) => selectedAddOns.includes(a.id)).reduce(
      (s, a) => s + a.priceUzs,
      0
    );
    const ins = detail.insurancePackages.find((p) => p.id === insurancePackageId);
    const insuranceUzs = ins?.priceUzs || 0;
    const ownerFee = Math.round(((subtotal + addOnsSum) * detail.commissionRates.ownerFeeBps) / 10000);
    const total = subtotal + addOnsSum + insuranceUzs + ownerFee;
    return { days, petCount, subtotal, addOnsSum, insuranceUzs, ownerFee, total };
  }, [detail, startDate, endDate, selectedPetIds.length, selectedAddOns, insurancePackageId]);

  const togglePet = (id: string) => {
    setSelectedPetIds((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const toggleAddOn = (id: string) => {
    setSelectedAddOns((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  };

  const handleFavorite = async () => {
    if (!user || !detail) {
      router.push("/login");
      return;
    }
    const spId = detail.listing.sitterProfile.id;
    try {
      if (isFavorite) {
        await apiFetch(`/api/favorites/${spId}`, { method: "DELETE" });
        setIsFavorite(false);
      } else {
        await apiFetch(`/api/favorites/${spId}`, { method: "POST" });
        setIsFavorite(true);
      }
    } catch (err) {
      setBookingError(err instanceof ApiClientError ? err.message : "Saqlashda xatolik.");
    }
  };

  const handleStartChat = async () => {
    if (!user || !detail) {
      router.push("/login");
      return;
    }
    try {
      const res = await apiFetch<{ conversation: { id: string } }>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({
          recipientUserId: detail.listing.sitterProfile.userId,
          subject: detail.listing.title,
        }),
      });
      router.push(`/messages?conversationId=${res.conversation.id}`);
    } catch (err) {
      setBookingError(err instanceof ApiClientError ? err.message : "Chat ochilmadi.");
    }
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (!user) {
      router.push("/login");
      return;
    }
    setBookingError(null);
    setSubmittingBooking(true);
    try {
      const res = await apiFetch<{ booking: { id: string } }>("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          listingId: detail.listing.id,
          petIds: selectedPetIds,
          startDate,
          endDate,
          handoverType,
          handoverAddress: handoverAddress || undefined,
          specialInstructions: specialInstructions || undefined,
          selectedAddOnIds: selectedAddOns,
          insurancePackageId: insurancePackageId || undefined,
        }),
      });
      router.push(`/bookings/${res.booking.id}`);
    } catch (err) {
      setBookingError(err instanceof ApiClientError ? err.message : "Bandlov yaratib bo'lmadi.");
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !user) return;
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType: "LISTING",
          targetId: detail.listing.id,
          reason: reportReason,
        }),
      });
      setReportOpen(false);
      setReportReason("");
      setReportMessage("Murojaatingiz qabul qilindi va moderatorlarga yuborildi.");
    } catch (err) {
      setBookingError(err instanceof ApiClientError ? err.message : "Yuborishda xatolik.");
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-slate-600">Ma&apos;lumotlar yuklanmoqda...</div>;
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <AlertBox variant="error" title="Topilmadi">
          {error || "Xizmat e'loni topilmadi."}
        </AlertBox>
      </div>
    );
  }

  const { listing } = detail;
  const sp = listing.sitterProfile;
  const policyInfo = CANCELLATION_POLICY_LABELS[listing.cancellationPolicy];
  const blockedDates = listing.availability.filter((a) => !a.isAvailable).map((a) => a.date.slice(0, 10));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4 flex items-center justify-between gap-4">
        <Link href="/search" className="text-sm font-medium text-teal-700 hover:underline">
          ← Qidiruvga qaytish
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleFavorite}>
            <Heart className={`h-4 w-4 ${isFavorite ? "fill-red-500 text-red-500" : ""}`} />
            {isFavorite ? "Saqlangan" : "Saqlash"}
          </Button>
          {user && user.id !== sp.userId && (
            <Button variant="ghost" size="sm" onClick={() => setReportOpen((p) => !p)}>
              <Flag className="h-4 w-4" />
              Shikoyat
            </Button>
          )}
        </div>
      </div>

      {reportMessage && (
        <div className="mb-4">
          <AlertBox variant="success">{reportMessage}</AlertBox>
        </div>
      )}

      {reportOpen && (
        <Card className="mb-6 p-4 border-amber-200 bg-amber-50/40">
          <form onSubmit={handleReportSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Shikoyat sababi
              </label>
              <Input
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Noto'g'ri ma'lumot yoki qoidabuzarlik haqida yozing..."
              />
            </div>
            <Button type="submit" variant="danger" size="sm">
              Yuborish
            </Button>
          </form>
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Listing + Sitter Profile + Availability + Reviews */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="overflow-hidden">
            <img
              src={
                listing.photos[0]?.url ||
                (listing.category.slug === "walking"
                  ? "/images/listing-walking.jpg"
                  : listing.category.slug === "daycare"
                    ? "/images/listing-daycare.jpg"
                    : listing.category.slug === "home-visit"
                      ? "/images/listing-cats.jpg"
                      : "/images/listing-boarding.jpg")
              }
              alt={listing.title}
              className="h-72 w-full object-cover"
            />
            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{listing.category.nameUz}</Badge>
                {sp.verificationStatus === "VERIFIED" ? (
                  <Badge variant="success">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Tasdiqlangan sitter
                  </Badge>
                ) : (
                  <Badge variant="warning">Tasdiqlash jarayonida</Badge>
                )}
                {sp.user.isDemo && <Badge variant="demo">Demo sitter</Badge>}
              </div>

              <h1 className="mt-3 text-2xl font-bold text-slate-900">{listing.title}</h1>

              <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  {listing.city}, {listing.district}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {sp.averageRating.toFixed(1)} ({sp.reviewCount} sharh)
                </span>
                <span>Sig&apos;im: {listing.capacity} ta hayvon</span>
              </div>

              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {listing.description}
              </p>

              <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Qabul qilinadigan hayvonlar
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {listing.acceptedSpecies.map((s) => (
                      <Badge key={s}>{PET_SPECIES_LABELS[s] || s}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    O&apos;lchamlar
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {listing.acceptedSizes.map((sz) => (
                      <Badge key={sz}>{PET_SIZE_LABELS[sz]?.split(" ")[0] || sz}</Badge>
                    ))}
                  </div>
                </div>
              </div>

              {listing.terms && (
                <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
                  <div className="font-semibold text-slate-900">Xizmat shartlari</div>
                  <p className="mt-1">{listing.terms}</p>
                </div>
              )}
            </div>
          </Card>

          {/* Sitter Profile Card */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={sp.user.avatarUrl || "/images/avatar-sitter.jpg"}
                  alt={sp.user.fullName}
                  className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                />
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{sp.user.fullName}</h2>
                  <p className="text-sm text-slate-600">
                    {sp.yearsExperience} yillik tajriba • {sp.homeType || "Xonadon"}
                  </p>
                </div>
              </div>
              <Button variant="outline" onClick={handleStartChat}>
                <MessageSquare className="h-4 w-4" />
                Sitterga yozish
              </Button>
            </div>

            {sp.bio && <p className="mt-4 text-sm text-slate-700">{sp.bio}</p>}

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <Home className="h-4 w-4 text-teal-700" />
                <div className="mt-1 font-medium text-slate-900">
                  {sp.hasYard ? "Hovlisi bor" : "Kvartira muhiti"}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <Check className="h-4 w-4 text-teal-700" />
                <div className="mt-1 font-medium text-slate-900">
                  {sp.hasOwnPets ? "Uyida hayvoni bor" : "Boshqa hayvonlarsiz"}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <MapPin className="h-4 w-4 text-teal-700" />
                <div className="mt-1 font-medium text-slate-900">
                  Radius: {sp.serviceRadiusKm} km
                </div>
              </div>
            </div>

            {policyInfo && (
              <div className="mt-4 rounded-lg border border-slate-200 p-4 text-sm">
                <div className="font-semibold text-slate-900">
                  Bekor qilish siyosati: {policyInfo.label}
                </div>
                <p className="mt-1 text-slate-600">{policyInfo.description}</p>
              </div>
            )}
          </Card>

          {/* Availability Preview */}
          <Card className="p-6">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Calendar className="h-4 w-4 text-teal-700" />
              Mavjudlik va band sanalar
            </div>
            {blockedDates.length === 0 && detail.bookedRanges.length === 0 ? (
              <p className="mt-2 text-sm text-emerald-700">
                Yaqin kunlarda barcha sanalar bandlov uchun ochiq.
              </p>
            ) : (
              <div className="mt-3 space-y-2 text-sm text-slate-600">
                {blockedDates.length > 0 && (
                  <div>
                    <span className="font-medium text-slate-800">Sitter yopgan sanalar:</span>{" "}
                    {blockedDates.join(", ")}
                  </div>
                )}
                {detail.bookedRanges.length > 0 && (
                  <div>
                    <span className="font-medium text-slate-800">Mavjud bandlovlar:</span>{" "}
                    {detail.bookedRanges
                      .map((r) => `${formatDateUz(r.startDate)} – ${formatDateUz(r.endDate)}`)
                      .join("; ")}
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Reviews */}
          <Card className="p-6">
            <h2 className="text-lg font-bold text-slate-900">
              Mijozlar sharhlari ({detail.reviews.length})
            </h2>
            {detail.reviews.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">Hali sharhlar qoldirilmagan.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {detail.reviews.map((rev) => (
                  <div key={rev.id} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{rev.author.fullName}</span>
                      <span className="inline-flex items-center gap-1 text-sm font-medium text-amber-600">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{rev.comment}</p>
                    <div className="mt-1 text-xs text-slate-400">{formatDateUz(rev.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Booking Card */}
        <div className="lg:col-span-5">
          <Card className="sticky top-20 p-6 border-slate-200">
            <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-2xl font-bold text-slate-900">
                  {formatUzs(listing.pricePerUnitUzs)}
                </span>
                <span className="ml-1.5 text-sm text-slate-500">
                  / {PRICE_UNIT_LABELS[listing.priceUnit]}
                </span>
              </div>
              {estimate && (
                <span className="text-xs font-medium text-teal-700">
                  {estimate.days} kun · {estimate.petCount} hayvon
                </span>
              )}
            </div>

            {!user ? (
              <div className="mt-5 space-y-3">
                <p className="text-sm text-slate-600">Band qilish uchun hisobingizga kiring.</p>
                <Button
                  variant="amber"
                  className="w-full"
                  onClick={async () => {
                    await loginDemo("owner");
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                  Tezkor kirish (Pet egasi)
                </Button>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="mt-5 space-y-4">
                {bookingError && <AlertBox variant="error">{bookingError}</AlertBox>}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Hayvonni tanlang
                    </label>
                    <Link href="/dashboard/owner/pets" className="text-xs text-teal-700 hover:underline">
                      + Qo&apos;shish
                    </Link>
                  </div>
                  {pets.length === 0 ? (
                    <AlertBox variant="warning">
                      Avval kabinetdan uy hayvoni qo&apos;shing.
                    </AlertBox>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {pets.map((pet) => {
                        const compatible =
                          listing.acceptedSpecies.includes(pet.species) &&
                          listing.acceptedSizes.includes(pet.size);
                        const checked = selectedPetIds.includes(pet.id);
                        return (
                          <button
                            key={pet.id}
                            type="button"
                            disabled={!compatible}
                            onClick={() => togglePet(pet.id)}
                            className={`rounded-[14px] border px-3 py-2 text-left text-sm transition ${
                              !compatible
                                ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                                : checked
                                  ? "border-teal-600 bg-mint/60 text-teal-900 font-semibold"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                            }`}
                          >
                            <div className="truncate">{pet.name}</div>
                            <div className="text-[11px] font-normal opacity-75">
                              {compatible ? PET_SPECIES_LABELS[pet.species] || pet.species : "Mos emas"}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Boshlanish
                    </label>
                    <Input
                      type="date"
                      min={today}
                      required
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (endDate < e.target.value) setEndDate(e.target.value);
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Tugash
                    </label>
                    <Input
                      type="date"
                      min={startDate || today}
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>

                {/* Optional extras collapsed by default for 1-click booking */}
                <details className="rounded-[16px] border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 text-sm">
                  <summary className="cursor-pointer select-none text-xs font-semibold text-slate-700">
                    Qo&apos;shimcha sozlamalar (ixtiyoriy)
                  </summary>
                  <div className="mt-3 space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Topshirish usuli</label>
                      <Select value={handoverType} onChange={(e) => setHandoverType(e.target.value)}>
                        {Object.entries(HANDOVER_TYPE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Manzil</label>
                      <Input
                        value={handoverAddress}
                        onChange={(e) => setHandoverAddress(e.target.value)}
                        placeholder="Masalan: Chilonzor 9-mavze"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Qo&apos;shimcha xizmatlar</label>
                      <div className="space-y-1.5">
                        {ADDON_CATALOG.map((addon) => (
                          <label
                            key={addon.id}
                            className="flex items-center justify-between rounded-[12px] border border-slate-200 bg-white px-3 py-2 text-xs cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={selectedAddOns.includes(addon.id)}
                                onChange={() => toggleAddOn(addon.id)}
                                className="h-3.5 w-3.5 text-teal-700"
                              />
                              {addon.label}
                            </span>
                            <span className="font-medium text-slate-800">+{formatUzs(addon.priceUzs)}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {detail.insurancePackages.length > 0 && (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">Himoya paketi</label>
                        <Select value={insurancePackageId} onChange={(e) => setInsurancePackageId(e.target.value)}>
                          <option value="">Paket tanlanmagan</option>
                          {detail.insurancePackages.map((pkg) => (
                            <option key={pkg.id} value={pkg.id}>
                              {pkg.nameUz} (+{formatUzs(pkg.priceUzs)})
                            </option>
                          ))}
                        </Select>
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Izoh</label>
                      <Textarea
                        rows={2}
                        value={specialInstructions}
                        onChange={(e) => setSpecialInstructions(e.target.value)}
                        placeholder="Ovqatlanish vaqti, odatlari..."
                      />
                    </div>
                  </div>
                </details>

                {estimate && (
                  <div className="rounded-[16px] border border-slate-200/80 bg-slate-50 p-3.5 text-sm space-y-1.5">
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Xizmat ({estimate.days} kun × {estimate.petCount})</span>
                      <span>{formatUzs(estimate.subtotal)}</span>
                    </div>
                    {estimate.addOnsSum > 0 && (
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Qo&apos;shimchalar</span>
                        <span>{formatUzs(estimate.addOnsSum)}</span>
                      </div>
                    )}
                    {estimate.insuranceUzs > 0 && (
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Himoya paketi</span>
                        <span>{formatUzs(estimate.insuranceUzs)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Xizmat haqi</span>
                      <span>{formatUzs(estimate.ownerFee)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
                      <span>Jami</span>
                      <span>{formatUzs(estimate.total)}</span>
                    </div>
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={submittingBooking || selectedPetIds.length === 0}
                  data-testid="submit-booking-btn"
                >
                  {submittingBooking ? "Yuborilmoqda..." : "Band qilish"}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
