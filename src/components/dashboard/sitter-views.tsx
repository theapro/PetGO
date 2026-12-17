"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  FileSignature,
  MessageSquare,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import {
  AlertBox,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Textarea,
  cn,
} from "@/components/ui/primitives";
import { ApiClientError, apiFetch, peekApiCache } from "@/lib/api";
import {
  BOOKING_STATUS_LABELS,
  CITIES,
  CONTRACT_STATUS_LABELS,
  DISTRICTS_BY_CITY,
  LISTING_STATUS_LABELS,
  PET_SIZE_LABELS,
  PET_SPECIES_LABELS,
  PRICE_UNIT_LABELS,
  VERIFICATION_STATUS_LABELS,
} from "@/shared/constants";
import { formatDateUz, formatUzs } from "@/shared/format";

interface SitterProfileRecord {
  id: string;
  headline: string | null;
  bio: string | null;
  yearsExperience: number;
  city: string;
  district: string | null;
  homeType: string | null;
  hasYard: boolean;
  hasOwnPets: boolean;
  acceptsPetTypes: string[];
  acceptsPetSizes: string[];
  houseRules: string | null;
  verificationStatus: string;
  verification?: {
    status: string;
    legalFullName: string | null;
    documentType: string | null;
    documentNumberMasked: string | null;
    reviewNotes: string | null;
    documents: Array<{ id: string; kind: string; originalFilename: string }>;
  } | null;
}

interface SitterListingRecord {
  id: string;
  title: string;
  description: string;
  city: string;
  district: string;
  pricePerUnitUzs: number;
  priceUnit: string;
  capacity: number;
  status: string;
  category: { id: string; nameUz: string };
  availability: Array<{ date: string; isAvailable: boolean; note: string | null }>;
}

interface SitterBookingRecord {
  id: string;
  bookingNumber: string;
  startDate: string;
  endDate: string;
  status: string;
  listing: { id: string; title: string; category: { nameUz: string } };
  owner: { fullName: string; city: string; district: string | null };
  pets: Array<{
    pet: {
      name: string;
      species: string;
      size: string;
      allergies: string | null;
      behaviorRisks: string | null;
    };
  }>;
  priceBreakdown: { sitterPayoutUzs: number; totalPayableUzs: number; platformCommissionUzs: number } | null;
  contracts?: Array<{ id: string; contractNumber: string; status: string }>;
}

interface ContractSummary {
  id: string;
  contractNumber: string;
  status: string;
  acceptances: Array<{ userId: string }>;
}

interface ConvoSummary {
  id: string;
  subject: string | null;
  otherUser: { fullName: string } | null;
  lastMessage: { body: string } | null;
}

const VERIF_NEXT_ACTION: Record<string, string> = {
  UNVERIFIED: "Shaxsingizni tasdiqlash uchun hujjat topshiring. Tasdiqlanmagan sitterlar 'Tasdiqlangan' belgisini olmaydi.",
  PENDING: "Arizangiz navbatda. Administrator tekshirib chiqqach sizga bildirishnoma yuboriladi.",
  UNDER_REVIEW: "Administrator hujjatlaringizni tekshirmoqda.",
  VERIFIED: "Sizning sitter hisobingiz tasdiqlangan va qidiruvda ishonch belgisi bilan ko'rinadi.",
  REJECTED: "Ariza rad etildi. Moderator izohiga muvofiq qayta topshirishingiz mumkin.",
  RESUBMISSION_REQUIRED: "Qo'shimcha yoki aniqroq hujjat kerak. Moderator izohini ko'rib qayta yuboring.",
};

/* ------------------------------------------------------------------ */
/* 1. Sitter Overview                                                  */
/* ------------------------------------------------------------------ */

export function SitterOverviewView() {
  const { user, capabilities } = useAuth();
  const cachedP = peekApiCache<{ sitterProfile: SitterProfileRecord | null }>("/api/sitter/profile");
  const cachedL = peekApiCache<{ listings: SitterListingRecord[] }>("/api/sitter/listings");
  const cachedB = peekApiCache<{ bookings: SitterBookingRecord[] }>("/api/bookings?role=sitter");
  const cachedC = peekApiCache<{ contracts: ContractSummary[] }>("/api/contracts?role=sitter");
  const cachedE = peekApiCache<{ summary: { completedNetUzs: number; pendingNetUzs: number } }>("/api/sitter/earnings");
  const cachedM = peekApiCache<{ conversations: ConvoSummary[] }>("/api/conversations");

  const [loading, setLoading] = useState(!(cachedP && cachedL && cachedB));
  const [profile, setProfile] = useState<SitterProfileRecord | null>(cachedP?.sitterProfile ?? null);
  const [listings, setListings] = useState<SitterListingRecord[]>(cachedL?.listings || []);
  const [bookings, setBookings] = useState<SitterBookingRecord[]>(cachedB?.bookings || []);
  const [contracts, setContracts] = useState<ContractSummary[]>(cachedC?.contracts || []);
  const [earnings, setEarnings] = useState<{ summary: { completedNetUzs: number; pendingNetUzs: number } } | null>(cachedE ?? null);
  const [convos, setConvos] = useState<ConvoSummary[]>(cachedM?.conversations.slice(0, 3) || []);

  useEffect(() => {
    Promise.all([
      apiFetch<{ sitterProfile: SitterProfileRecord | null }>("/api/sitter/profile"),
      apiFetch<{ listings: SitterListingRecord[] }>("/api/sitter/listings"),
      apiFetch<{ bookings: SitterBookingRecord[] }>("/api/bookings?role=sitter"),
      apiFetch<{ contracts: ContractSummary[] }>("/api/contracts?role=sitter"),
      apiFetch<{ summary: { completedNetUzs: number; pendingNetUzs: number } }>("/api/sitter/earnings"),
      apiFetch<{ conversations: ConvoSummary[] }>("/api/conversations"),
    ])
      .then(([p, l, b, c, e, m]) => {
        setProfile(p.sitterProfile);
        setListings(l.listings);
        setBookings(b.bookings);
        setContracts(c.contracts);
        setEarnings(e);
        setConvos(m.conversations.slice(0, 3));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-48" />
      </div>
    );
  }

  const verifStatus = profile?.verificationStatus || "UNVERIFIED";
  const incoming = bookings.filter((b) => b.status === "REQUESTED");
  const upcoming = bookings.filter((b) => ["CONTRACT_PENDING", "ACCEPTED", "CONFIRMED", "IN_PROGRESS"].includes(b.status));
  const pendingContracts = contracts.filter(
    (c) =>
      ["SENT", "OWNER_ACCEPTED", "SITTER_ACCEPTED"].includes(c.status) &&
      !c.acceptances.some((a) => a.userId === user?.id)
  );
  const blockedDays = listings.reduce((sum, l) => sum + l.availability.filter((a) => !a.isAvailable).length, 0);
  const needsOnboarding = !capabilities?.sitter.onboarded && !profile?.headline;

  return (
    <div className="space-y-6">
      {needsOnboarding && (
        <div className="rounded-[22px] border border-teal-200 bg-mint/70 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-base font-semibold text-slate-900">Pet-sitter sifatida boshlash uchun qisqa sozlash</div>
            <p className="mt-1 text-sm text-slate-600">
              Bitta akkauntda qolasiz — egasi ma&apos;lumotlaringiz saqlanadi. Sitter profilini to&apos;ldirib e&apos;lon joylashtiring.
            </p>
          </div>
          <Link href="/dashboard/sitter/profile">
            <Button size="sm">Sitter profilini to&apos;ldirish</Button>
          </Link>
        </div>
      )}

      {pendingContracts.length > 0 && (
        <div className="rounded-[22px] border border-amber-200 bg-butter-soft p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FileSignature className="h-5 w-5 text-amber-700" />
            <span className="text-sm font-medium text-slate-900">
              Tasdiqlashingizni kutayotgan {pendingContracts.length} ta elektron shartnoma bor.
            </span>
          </div>
          <Link href={`/contracts/${pendingContracts[0].id}`}>
            <Button size="sm">Shartnomani ko&apos;rish</Button>
          </Link>
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/dashboard/sitter/services">
          <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs text-slate-500">Faol xizmatlar</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">
              {listings.filter((l) => l.status === "PUBLISHED").length} / {listings.length}
            </div>
          </Card>
        </Link>
        <Link href="/dashboard/sitter/bookings">
          <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs text-slate-500">Yangi buyurtma so&apos;rovlari</div>
            <div className="mt-2 text-2xl font-semibold text-teal-700">{incoming.length}</div>
          </Card>
        </Link>
        <Link href="/dashboard/sitter/calendar">
          <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs text-slate-500">Yaqinlashayotgan / Band kunlar</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">
              {upcoming.length} <span className="text-sm font-normal text-slate-400">· {blockedDays} kun yopiq</span>
            </div>
          </Card>
        </Link>
        <Link href="/dashboard/sitter/earnings">
          <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs text-slate-500">Sof daromad (yakunlangan)</div>
            <div className="mt-2 text-xl font-semibold text-slate-900">
              {formatUzs(earnings?.summary.completedNetUzs || 0)}
            </div>
          </Card>
        </Link>
      </div>

      {/* Verification Status Bar */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          {verifStatus === "VERIFIED" ? (
            <CheckCircle2 className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              Verifikatsiya holati:
              <Badge variant={verifStatus === "VERIFIED" ? "success" : "warning"}>
                {VERIFICATION_STATUS_LABELS[verifStatus] || verifStatus}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">{VERIF_NEXT_ACTION[verifStatus]}</p>
          </div>
        </div>
        <Link href="/dashboard/sitter/verification">
          <Button size="sm" variant="outline">Verifikatsiya</Button>
        </Link>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">So&apos;nggi buyurtmalar va mijoz so&apos;rovlari</h2>
            <Link href="/dashboard/sitter/bookings" className="text-xs font-semibold text-teal-700 hover:underline">
              Barchasi →
            </Link>
          </div>
          {[...incoming, ...upcoming].length === 0 ? (
            <p className="text-sm text-slate-500">Hozircha yangi yoki yaqinlashayotgan buyurtmalar yo&apos;q.</p>
          ) : (
            <div className="space-y-3">
              {[...incoming, ...upcoming].slice(0, 4).map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-slate-200/80 p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{b.listing.title}</span>
                      <Badge variant={b.status === "CONFIRMED" ? "success" : "warning"}>
                        {BOOKING_STATUS_LABELS[b.status] || b.status}
                      </Badge>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Mijoz: {b.owner.fullName} · {formatDateUz(b.startDate)} — {formatDateUz(b.endDate)}
                    </div>
                  </div>
                  <Link href={`/bookings/${b.id}`}>
                    <Button size="sm" variant="outline">Ko&apos;rish</Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <MessageSquare className="h-4 w-4 text-teal-700" /> So&apos;nggi xabarlar
            </h3>
            <Link href="/dashboard/sitter/messages" className="text-xs font-semibold text-teal-700 hover:underline">Ochish →</Link>
          </div>
          {convos.length === 0 ? (
            <p className="text-xs text-slate-500">Hozircha xabarlar yo&apos;q.</p>
          ) : (
            convos.map((c) => (
              <Link key={c.id} href="/dashboard/sitter/messages" className="block rounded-[14px] bg-slate-50 p-3 hover:bg-mint/50 transition">
                <div className="text-xs font-semibold text-slate-900 truncate">{c.otherUser?.fullName || c.subject || "Suhbat"}</div>
                {c.lastMessage && <div className="mt-0.5 text-xs text-slate-500 truncate">{c.lastMessage.body}</div>}
              </Link>
            ))
          )}
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Sitter Bookings                                                  */
/* ------------------------------------------------------------------ */

export function SitterBookingsView() {
  const { refreshAuth } = useAuth();
  const cached = peekApiCache<{ bookings: SitterBookingRecord[] }>("/api/bookings?role=sitter");
  const [bookings, setBookings] = useState<SitterBookingRecord[]>(cached?.bookings || []);
  const [loading, setLoading] = useState(!cached);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ bookings: SitterBookingRecord[] }>("/api/bookings?role=sitter");
      setBookings(res.bookings);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (bookingId: string, toStatus: string) => {
    setFeedback(null);
    try {
      const res = await apiFetch<{ contract?: { contractNumber: string } | null }>(
        `/api/bookings/${bookingId}/transition`,
        { method: "POST", body: JSON.stringify({ toStatus }) }
      );
      setFeedback({
        type: "success",
        text: res.contract
          ? `Buyurtma qabul qilindi va elektron shartnoma (${res.contract.contractNumber}) tuzildi.`
          : "Buyurtma holati yangilandi.",
      });
      await load();
      await refreshAuth();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Amal bajarilmadi." });
    }
  };

  if (loading) return <Skeleton className="h-44" />;

  return (
    <div className="space-y-4">
      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}
      {bookings.length === 0 ? (
        <EmptyState
          title="Hozircha buyurtmalar yo'q"
          description="Xizmat e'loningiz faol bo'lgach, uy hayvonlari egalari yuborgan bandlov so'rovlari shu yerda ko'rinadi."
        />
      ) : (
        bookings.map((b) => (
          <Card key={b.id} className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{b.listing.title}</span>
                  <Badge variant={b.status === "CONFIRMED" || b.status === "COMPLETED" ? "success" : "warning"}>
                    {BOOKING_STATUS_LABELS[b.status] || b.status}
                  </Badge>
                  {b.contracts?.[0] && (
                    <Badge variant={b.contracts[0].status === "FULLY_SIGNED" ? "success" : "info"}>
                      Shartnoma: {CONTRACT_STATUS_LABELS[b.contracts[0].status] || b.contracts[0].status}
                    </Badge>
                  )}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {b.bookingNumber} · Egasi: {b.owner.fullName} · {formatDateUz(b.startDate)} — {formatDateUz(b.endDate)}
                </div>
              </div>
              {b.priceBreakdown && (
                <div className="text-sm font-semibold text-teal-700">
                  Daromad: {formatUzs(b.priceBreakdown.sitterPayoutUzs)}
                </div>
              )}
            </div>

            {b.status === "REQUESTED" && b.pets.length > 0 && (
              <div className="rounded-[14px] bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-800">Qabul qilishdan oldin hayvon ma&apos;lumotlari:</div>
                {b.pets.map(({ pet }) => (
                  <div key={pet.name}>
                    • <strong>{pet.name}</strong> ({PET_SPECIES_LABELS[pet.species]}, {PET_SIZE_LABELS[pet.size]?.split(" ")[0]})
                    {pet.allergies ? ` · Allergiya: ${pet.allergies}` : ""}
                    {pet.behaviorRisks ? ` · Xulq-atvor: ${pet.behaviorRisks}` : ""}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {b.status === "REQUESTED" && (
                <>
                  <Button size="sm" onClick={() => act(b.id, "CONTRACT_PENDING")}>Qabul qilish va shartnoma yuborish</Button>
                  <Button size="sm" variant="outline" onClick={() => act(b.id, "DECLINED")}>Rad etish</Button>
                </>
              )}
              {b.status === "CONFIRMED" && (
                <Button size="sm" onClick={() => act(b.id, "IN_PROGRESS")}>Parvarishni boshlash</Button>
              )}
              {b.status === "IN_PROGRESS" && (
                <Button size="sm" onClick={() => act(b.id, "COMPLETED")}>Yakunlash</Button>
              )}
              {b.contracts?.[0] && (
                <Link href={`/contracts/${b.contracts[0].id}`}>
                  <Button size="sm" variant="secondary">Shartnoma</Button>
                </Link>
              )}
              <Link href={`/bookings/${b.id}`}>
                <Button size="sm" variant="outline">Batafsil</Button>
              </Link>
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Sitter Services                                                  */
/* ------------------------------------------------------------------ */

export function SitterServicesView() {
  const cachedL = peekApiCache<{ listings: SitterListingRecord[] }>("/api/sitter/listings");
  const [listings, setListings] = useState<SitterListingRecord[]>(cachedL?.listings || []);
  const [categories, setCategories] = useState<Array<{ id: string; nameUz: string }>>([]);
  const [loading, setLoading] = useState(!cachedL);
  const [formOpen, setFormOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [title, setTitle] = useState("");
  const [catId, setCatId] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("120000");
  const [unit, setUnit] = useState("PER_DAY");
  const [capacity, setCapacity] = useState("2");
  const [city, setCity] = useState<string>(CITIES[0]);
  const [district, setDistrict] = useState(DISTRICTS_BY_CITY[CITIES[0]][0]);
  const [publishNow, setPublishNow] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, hRes] = await Promise.all([
        apiFetch<{ listings: SitterListingRecord[] }>("/api/sitter/listings"),
        apiFetch<{ categories: Array<{ id: string; nameUz: string }> }>("/api/public/home"),
      ]);
      setListings(lRes.listings);
      setCategories(hRes.categories);
      if (hRes.categories[0]) setCatId((prev) => prev || hRes.categories[0].id);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/sitter/listings", {
        method: "POST",
        body: JSON.stringify({
          categoryId: catId,
          title,
          description: desc,
          city,
          district,
          pricePerUnitUzs: Number(price),
          priceUnit: unit,
          capacity: Number(capacity),
          acceptedSpecies: ["DOG", "CAT"],
          acceptedSizes: ["SMALL", "MEDIUM"],
          cancellationPolicy: "MODERATE",
          publishNow,
        }),
      });
      setTitle("");
      setDesc("");
      setFormOpen(false);
      setFeedback({ type: "success", text: "Yangi xizmat e'loni yaratildi." });
      await load();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "E'lon yaratilmadi." });
    }
  };

  if (loading) return <Skeleton className="h-44" />;

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setFormOpen((v) => !v)}>
          <Plus className="h-4 w-4" />
          {formOpen ? "Yopish" : "Yangi xizmat e'loni"}
        </Button>
      </div>

      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

      {formOpen && (
        <Card className="p-6">
          <h3 className="text-base font-semibold text-slate-900">Yangi xizmat e&apos;loni</h3>
          <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Sarlavha *</label>
              <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Kategoriya *</label>
              <Select value={catId} onChange={(e) => setCatId(e.target.value)}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.nameUz}</option>)}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-500">Tavsif *</label>
              <Textarea required value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Narx (UZS) *</label>
              <Input required type="number" min="10000" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Birlik</label>
              <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                {Object.entries(PRICE_UNIT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Shahar</label>
              <Select
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setDistrict(DISTRICTS_BY_CITY[e.target.value]?.[0] || "");
                }}
              >
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Tuman</label>
              <Input required value={district} onChange={(e) => setDistrict(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Sig&apos;im (hayvon soni)</label>
              <Input required type="number" min="1" max="10" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 self-end pb-2">
              <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} />
              Chop etishga yuborish
            </label>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Bekor qilish</Button>
              <Button type="submit">Saqlash</Button>
            </div>
          </form>
        </Card>
      )}

      {listings.length === 0 ? (
        <EmptyState
          title="Hozircha xizmat e'lonlaringiz yo'q"
          description="Sitter profilingizni to'ldirib birinchi parvarish xizmat e'loningizni yarating."
          action={<Button onClick={() => setFormOpen(true)}>E&apos;lon yaratish</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {listings.map((l) => (
            <Card key={l.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="info">{l.category.nameUz}</Badge>
                  <Badge variant={l.status === "PUBLISHED" ? "success" : "warning"}>
                    {LISTING_STATUS_LABELS[l.status] || l.status}
                  </Badge>
                </div>
                <h3 className="mt-3 font-semibold text-slate-900">{l.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{l.description}</p>
                <div className="mt-3 text-sm font-semibold text-slate-900">
                  {formatUzs(l.pricePerUnitUzs)}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    {PRICE_UNIT_LABELS[l.priceUnit]} · Sig&apos;im: {l.capacity}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await apiFetch(`/api/sitter/listings/${l.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ status: l.status === "PUBLISHED" ? "PAUSED" : "PUBLISHED" }),
                    });
                    await load();
                  }}
                >
                  {l.status === "PUBLISHED" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {l.status === "PUBLISHED" ? "To'xtatish" : "Faollashtirish"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await apiFetch(`/api/sitter/listings/${l.id}`, { method: "DELETE" });
                    await load();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-600" /> O&apos;chirish
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Sitter Calendar & Availability                                   */
/* ------------------------------------------------------------------ */

export function SitterCalendarView() {
  const [listings, setListings] = useState<SitterListingRecord[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [date, setDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [isAvailable, setIsAvailable] = useState(false);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ listings: SitterListingRecord[] }>("/api/sitter/listings");
      setListings(res.listings);
      if (res.listings[0]) setSelectedId((prev) => prev || res.listings[0].id);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Skeleton className="h-44" />;

  if (listings.length === 0) {
    return (
      <EmptyState
        icon={<Calendar className="h-9 w-9" />}
        title="Avval xizmat e'loni yarating"
        description="Taqvim va mavjudlik har bir xizmat e'loni uchun alohida boshqariladi."
        action={<Link href="/dashboard/sitter/services"><Button size="sm">Xizmatlarimga o&apos;tish</Button></Link>}
      />
    );
  }

  const current = listings.find((l) => l.id === selectedId) || listings[0];

  return (
    <Card className="p-6 space-y-5">
      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setFeedback(null);
          try {
            await apiFetch(`/api/sitter/listings/${current.id}/availability`, {
              method: "PUT",
              body: JSON.stringify({ dates: [{ date, isAvailable, note: note || undefined }] }),
            });
            setNote("");
            setFeedback({ type: "success", text: `${date} sanasi taqvimda yangilandi.` });
            await load();
          } catch (err) {
            setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Saqlanmadi." });
          }
        }}
        className="grid gap-4 sm:grid-cols-4 items-end"
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Xizmat e&apos;loni</label>
          <Select value={current.id} onChange={(e) => setSelectedId(e.target.value)}>
            {listings.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Sana</label>
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Holat</label>
          <Select value={isAvailable ? "open" : "blocked"} onChange={(e) => setIsAvailable(e.target.value === "open")}>
            <option value="blocked">Band (yopish)</option>
            <option value="open">Bo&apos;sh (ochish)</option>
          </Select>
        </div>
        <Button type="submit">Saqlash</Button>
      </form>

      <div className="grid gap-2.5 sm:grid-cols-3 md:grid-cols-5">
        {current.availability.map((a) => (
          <div
            key={a.date}
            className={cn(
              "rounded-[14px] border p-3 text-xs",
              a.isAvailable ? "border-teal-100 bg-mint/50 text-teal-900" : "border-red-100 bg-red-50 text-red-800"
            )}
          >
            <div className="font-semibold">{a.date.slice(0, 10)}</div>
            <div>{a.isAvailable ? "Bo'sh" : "Band"}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Sitter Earnings                                                  */
/* ------------------------------------------------------------------ */

export function SitterEarningsView() {
  const [data, setData] = useState<{
    summary: { completedNetUzs: number; pendingNetUzs: number; commissionPaidUzs: number; isDemo: boolean };
    bookings: SitterBookingRecord[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{
      summary: { completedNetUzs: number; pendingNetUzs: number; commissionPaidUzs: number; isDemo: boolean };
      bookings: SitterBookingRecord[];
    }>("/api/sitter/earnings")
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-44" />;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="text-xs text-slate-500">Yakunlangan sof daromad</div>
          <div className="mt-2 text-2xl font-semibold text-teal-700">{formatUzs(data?.summary.completedNetUzs || 0)}</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-slate-500">Kutilayotgan daromad</div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{formatUzs(data?.summary.pendingNetUzs || 0)}</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-slate-500">Platforma komissiyasi</div>
          <div className="mt-2 text-2xl font-semibold text-slate-700">{formatUzs(data?.summary.commissionPaidUzs || 0)}</div>
        </Card>
      </div>

      <Card className="p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Wallet className="h-4 w-4 text-teal-700" /> Tranzaksiyalar tarixi
        </h2>
        {!data || data.bookings.length === 0 ? (
          <p className="text-sm text-slate-500">Hozircha daromad tranzaksiyalari yo&apos;q.</p>
        ) : (
          data.bookings.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-slate-100 p-3.5 text-sm">
              <div>
                <Link href={`/bookings/${b.id}`} className="font-medium text-slate-900 hover:text-teal-700">
                  {b.bookingNumber}
                </Link>
                <span className="ml-2 text-xs text-slate-500">{BOOKING_STATUS_LABELS[b.status] || b.status}</span>
              </div>
              <span className="font-semibold text-teal-700">{formatUzs(b.priceBreakdown?.sitterPayoutUzs || 0)}</span>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Sitter Verification                                              */
/* ------------------------------------------------------------------ */

export function SitterVerificationView() {
  const { user, refreshAuth } = useAuth();
  const [profile, setProfile] = useState<SitterProfileRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [vName, setVName] = useState(user?.fullName || "");
  const [vDocType, setVDocType] = useState("ID_CARD");
  const [vDocKind, setVDocKind] = useState("ID_FRONT");
  const [vLast4, setVLast4] = useState("");
  const [vSelfie, setVSelfie] = useState(true);
  const [vAddress, setVAddress] = useState(true);
  const [vFile, setVFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ sitterProfile: SitterProfileRecord | null }>("/api/sitter/profile");
      setProfile(res.sitterProfile);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Skeleton className="h-44" />;
  const status = profile?.verificationStatus || "UNVERIFIED";

  return (
    <Card className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-900">Joriy maqom</div>
          <p className="mt-1 text-xs text-slate-500">{VERIF_NEXT_ACTION[status]}</p>
        </div>
        <Badge variant={status === "VERIFIED" ? "success" : "warning"}>
          {VERIFICATION_STATUS_LABELS[status] || status}
        </Badge>
      </div>

      {profile?.verification?.reviewNotes && (
        <AlertBox variant="info" title="Moderator izohi">{profile.verification.reviewNotes}</AlertBox>
      )}
      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

      <AlertBox variant="warning" title="Shaxsiy hujjatlar himoyasi (O'RQ-547)">
        Yuklangan hujjatlar ommaviy emas — yopiq omborda saqlanadi va faqat vakolatli administrator tomonidan audit jurnali qayd etilgan holda ko&apos;riladi.
      </AlertBox>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setFeedback(null);
          try {
            const fd = new FormData();
            fd.append("legalFullName", vName);
            fd.append("documentType", vDocType);
            fd.append("documentKind", vDocKind);
            fd.append("documentNumberLast4", vLast4);
            fd.append("selfieSubmitted", String(vSelfie));
            fd.append("addressConfirmed", String(vAddress));
            if (vFile) fd.append("document", vFile);
            await apiFetch("/api/sitter/verification", { method: "POST", body: fd });
            setVFile(null);
            setFeedback({ type: "success", text: "Verifikatsiya arizasi tekshiruvga yuborildi." });
            await load();
            await refreshAuth();
          } catch (err) {
            setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Ariza yuborilmadi." });
          }
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">To&apos;liq yuridik F.I.Sh. *</label>
          <Input required value={vName} onChange={(e) => setVName(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Hujjat turi</label>
          <Select value={vDocType} onChange={(e) => setVDocType(e.target.value)}>
            <option value="ID_CARD">ID karta</option>
            <option value="PASSPORT">Fuqarolik pasporti</option>
            <option value="DRIVER_LICENSE">Haydovchilik guvohnomasi</option>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Hujjat oxirgi 4 raqami *</label>
          <Input required minLength={4} maxLength={12} value={vLast4} onChange={(e) => setVLast4(e.target.value)} placeholder="1234" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Fayl toifasi</label>
          <Select value={vDocKind} onChange={(e) => setVDocKind(e.target.value)}>
            <option value="ID_FRONT">Hujjat old tomoni</option>
            <option value="ID_BACK">Hujjat orqa tomoni</option>
            <option value="SELFIE">Selfi tasdiqlash</option>
            <option value="CERTIFICATE">Qo&apos;shimcha sertifikat</option>
          </Select>
        </div>
        <div className="sm:col-span-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[14px] border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Upload className="h-4 w-4" />
            {vFile ? vFile.name : "Hujjat tanlash (JPG/PNG/PDF)"}
            <input type="file" accept="image/jpeg,image/png,application/pdf" className="hidden" onChange={(e) => setVFile(e.target.files?.[0] || null)} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={vSelfie} onChange={(e) => setVSelfie(e.target.checked)} /> Selfi tasdiqlashga tayyorman
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={vAddress} onChange={(e) => setVAddress(e.target.checked)} /> Manzil to&apos;g&apos;riligini tasdiqlayman
        </label>
        <div className="sm:col-span-2">
          <Button type="submit">Tekshiruvga yuborish</Button>
        </div>
      </form>

      {profile?.verification?.documents && profile.verification.documents.length > 0 && (
        <div className="border-t border-slate-100 pt-4">
          <div className="text-xs font-semibold text-slate-700 mb-2">Yuklangan yopiq hujjatlar:</div>
          <div className="flex flex-wrap gap-2">
            {profile.verification.documents.map((d) => (
              <a key={d.id} href={`/api/private-docs/${d.id}`} target="_blank" rel="noreferrer" className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-teal-800 hover:bg-mint">
                {d.kind}: {d.originalFilename}
              </a>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Sitter Profile                                                   */
/* ------------------------------------------------------------------ */

export function SitterProfileView() {
  const { refreshAuth } = useAuth();
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [exp, setExp] = useState("2");
  const [city, setCity] = useState<string>(CITIES[0]);
  const [district, setDistrict] = useState(DISTRICTS_BY_CITY[CITIES[0]][0]);
  const [homeType, setHomeType] = useState("Kvartira");
  const [hasYard, setHasYard] = useState(false);
  const [hasOwnPets, setHasOwnPets] = useState(false);
  const [species, setSpecies] = useState<string[]>(["DOG", "CAT"]);
  const [sizes, setSizes] = useState<string[]>(["SMALL", "MEDIUM"]);
  const [rules, setRules] = useState("");

  useEffect(() => {
    apiFetch<{ sitterProfile: SitterProfileRecord | null }>("/api/sitter/profile")
      .then(({ sitterProfile: sp }) => {
        if (!sp) return;
        setHeadline(sp.headline || "");
        setBio(sp.bio || "");
        setExp(String(sp.yearsExperience));
        setCity(sp.city || CITIES[0]);
        setDistrict(sp.district || DISTRICTS_BY_CITY[sp.city || CITIES[0]]?.[0] || "");
        setHomeType(sp.homeType || "Kvartira");
        setHasYard(sp.hasYard);
        setHasOwnPets(sp.hasOwnPets);
        if (sp.acceptsPetTypes.length) setSpecies(sp.acceptsPetTypes);
        if (sp.acceptsPetSizes.length) setSizes(sp.acceptsPetSizes);
        setRules(sp.houseRules || "");
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-64" />;

  return (
    <Card className="p-6 space-y-4">
      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setFeedback(null);
          try {
            await apiFetch("/api/sitter/profile", {
              method: "PUT",
              body: JSON.stringify({
                headline,
                bio,
                yearsExperience: Number(exp),
                city,
                district,
                serviceRadiusKm: 5,
                homeType,
                hasYard,
                hasOwnPets,
                acceptsPetTypes: species,
                acceptsPetSizes: sizes,
                houseRules: rules || null,
              }),
            });
            await refreshAuth();
            setFeedback({ type: "success", text: "Sitter profili muvaffaqiyatli saqlandi." });
          } catch (err) {
            setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Profil saqlanmadi." });
          }
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-500">Sarlavha *</label>
          <Input required value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Tajribali it va mushuk parvarishchisi" />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-500">O&apos;zingiz va tajribangiz haqida *</label>
          <Textarea required rows={4} value={bio} onChange={(e) => setBio(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Tajriba (yil)</label>
          <Input type="number" min="0" value={exp} onChange={(e) => setExp(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Uy turi</label>
          <Input value={homeType} onChange={(e) => setHomeType(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Shahar</label>
          <Select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setDistrict(DISTRICTS_BY_CITY[e.target.value]?.[0] || "");
            }}
          >
            {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Tuman</label>
          <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
            {(DISTRICTS_BY_CITY[city] || []).map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Qabul qilinadigan hayvon turlari</label>
          <div className="flex flex-wrap gap-2 mt-1">
            {Object.entries(PET_SPECIES_LABELS).map(([k, v]) => (
              <label key={k} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs">
                <input
                  type="checkbox"
                  checked={species.includes(k)}
                  onChange={(e) => setSpecies((p) => (e.target.checked ? [...p, k] : p.filter((x) => x !== k)))}
                />
                {v}
              </label>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Hayvon o&apos;lchamlari</label>
          <div className="flex flex-wrap gap-2 mt-1">
            {Object.entries(PET_SIZE_LABELS).map(([k, v]) => (
              <label key={k} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs">
                <input
                  type="checkbox"
                  checked={sizes.includes(k)}
                  onChange={(e) => setSizes((p) => (e.target.checked ? [...p, k] : p.filter((x) => x !== k)))}
                />
                {v.split(" ")[0]}
              </label>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={hasYard} onChange={(e) => setHasYard(e.target.checked)} /> Hovlim bor
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={hasOwnPets} onChange={(e) => setHasOwnPets(e.target.checked)} /> O&apos;zimning uy hayvonlarim bor
        </label>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-500">Uy qoidalari</label>
          <Textarea rows={2} value={rules} onChange={(e) => setRules(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit">Sitter profilini saqlash</Button>
        </div>
      </form>
    </Card>
  );
}
