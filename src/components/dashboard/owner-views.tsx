"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Calendar,
  CreditCard,
  Dog,
  FileSignature,
  Heart,
  MessageSquare,
  Plus,
  Trash2,
  Upload,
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
} from "@/components/ui/primitives";
import { ApiClientError, apiFetch, peekApiCache } from "@/lib/api";
import {
  BOOKING_STATUS_LABELS,
  CONTRACT_STATUS_LABELS,
  PET_SIZE_LABELS,
  PET_SPECIES_LABELS,
} from "@/shared/constants";
import { formatDateUz, formatUzs } from "@/shared/format";

interface PetRecord {
  id: string;
  name: string;
  species: string;
  breed: string | null;
  ageMonths: number | null;
  size: string;
  weightKg: number | null;
  photoUrl: string | null;
  temperament: string | null;
  feedingInstructions: string | null;
  healthNotes: string | null;
  medicationInstructions: string | null;
  allergies: string | null;
  vaccinations: string | null;
  behaviorRisks: string | null;
  emergencyVetName: string | null;
  emergencyVetPhone: string | null;
}

interface OwnerBooking {
  id: string;
  bookingNumber: string;
  startDate: string;
  endDate: string;
  status: string;
  createdAt: string;
  listing: { id: string; title: string; category: { nameUz: string } };
  sitter: { fullName: string };
  pets: Array<{ pet: { name: string } }>;
  priceBreakdown: { totalPayableUzs: number; ownerServiceFeeUzs: number; subtotalUzs: number; isDemoTransaction: boolean } | null;
  payment: { id: string; provider: string; status: string; amountUzs: number; externalReference: string | null; isDemo: boolean } | null;
  contracts?: Array<{ id: string; contractNumber: string; status: string }>;
}

interface FavoriteItem {
  id: string;
  sitterProfileId: string;
  sitterProfile: {
    id: string;
    averageRating: number;
    verificationStatus: string;
    user: { fullName: string; city: string; district: string | null };
    listings: Array<{ id: string; title: string; pricePerUnitUzs: number }>;
  };
}

interface ContractSummary {
  id: string;
  contractNumber: string;
  status: string;
  booking: { id: string; bookingNumber: string; sitter: { fullName: string }; listing: { title: string } };
  acceptances: Array<{ userId: string }>;
}

interface ConvoSummary {
  id: string;
  subject: string | null;
  otherUser: { fullName: string } | null;
  lastMessage: { body: string } | null;
}

interface NotifSummary {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  linkUrl: string | null;
}

/* ------------------------------------------------------------------ */
/* 1. Owner Overview                                                   */
/* ------------------------------------------------------------------ */

export function OwnerOverviewView() {
  const { user } = useAuth();
  const cachedB = peekApiCache<{ bookings: OwnerBooking[] }>("/api/bookings?role=owner");
  const cachedP = peekApiCache<{ pets: PetRecord[] }>("/api/pets");
  const cachedF = peekApiCache<{ favorites: FavoriteItem[] }>("/api/favorites");
  const cachedC = peekApiCache<{ contracts: ContractSummary[] }>("/api/contracts?role=owner");
  const cachedM = peekApiCache<{ conversations: ConvoSummary[] }>("/api/conversations");
  const cachedN = peekApiCache<{ notifications: NotifSummary[] }>("/api/notifications");

  const [loading, setLoading] = useState(!(cachedB && cachedP));
  const [bookings, setBookings] = useState<OwnerBooking[]>(cachedB?.bookings || []);
  const [pets, setPets] = useState<PetRecord[]>(cachedP?.pets || []);
  const [favorites, setFavorites] = useState<FavoriteItem[]>(cachedF?.favorites || []);
  const [contracts, setContracts] = useState<ContractSummary[]>(cachedC?.contracts || []);
  const [convos, setConvos] = useState<ConvoSummary[]>(cachedM?.conversations.slice(0, 3) || []);
  const [notifs, setNotifs] = useState<NotifSummary[]>(cachedN?.notifications.slice(0, 3) || []);

  useEffect(() => {
    Promise.all([
      apiFetch<{ bookings: OwnerBooking[] }>("/api/bookings?role=owner"),
      apiFetch<{ pets: PetRecord[] }>("/api/pets"),
      apiFetch<{ favorites: FavoriteItem[] }>("/api/favorites"),
      apiFetch<{ contracts: ContractSummary[] }>("/api/contracts?role=owner"),
      apiFetch<{ conversations: ConvoSummary[] }>("/api/conversations"),
      apiFetch<{ notifications: NotifSummary[] }>("/api/notifications"),
    ])
      .then(([b, p, f, c, m, n]) => {
        setBookings(b.bookings);
        setPets(p.pets);
        setFavorites(f.favorites);
        setContracts(c.contracts);
        setConvos(m.conversations.slice(0, 3));
        setNotifs(n.notifications.slice(0, 3));
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-52" />
      </div>
    );
  }

  const activeBookings = bookings.filter((b) =>
    ["REQUESTED", "ACCEPTED", "CONTRACT_PENDING", "CONFIRMED", "IN_PROGRESS"].includes(b.status)
  );
  const pendingContracts = contracts.filter(
    (c) =>
      ["SENT", "OWNER_ACCEPTED", "SITTER_ACCEPTED"].includes(c.status) &&
      !c.acceptances.some((a) => a.userId === user?.id)
  );

  return (
    <div className="space-y-6">
      {pendingContracts.length > 0 && (
        <div className="rounded-[22px] border border-amber-200 bg-butter-soft p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-white text-amber-700 shadow-sm">
              <FileSignature className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Tasdig&apos;ingizni kutayotgan {pendingContracts.length} ta shartnoma mavjud
              </div>
              <div className="text-xs text-slate-600">Bandlov tasdiqlanishi uchun shartnomani ko&apos;rib chiqib qabul qiling.</div>
            </div>
          </div>
          <Link href={`/contracts/${pendingContracts[0].id}`}>
            <Button size="sm">Shartnomani ko&apos;rish</Button>
          </Link>
        </div>
      )}

      {/* Key Summaries */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/dashboard/owner/bookings">
          <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs text-slate-500">Faol buyurtmalar</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">{activeBookings.length}</div>
          </Card>
        </Link>
        <Link href="/dashboard/owner/pets">
          <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs text-slate-500">Mening hayvonlarim</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">{pets.length}</div>
          </Card>
        </Link>
        <Link href="/dashboard/owner/contracts">
          <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs text-slate-500">Kutilayotgan shartnomalar</div>
            <div className="mt-2 text-2xl font-semibold text-teal-700">{pendingContracts.length}</div>
          </Card>
        </Link>
        <Link href="/dashboard/owner/favorites">
          <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="text-xs text-slate-500">Sevimli sitterlar</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">{favorites.length}</div>
          </Card>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Upcoming Bookings + My Pets */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Faol va yaqinlashayotgan buyurtmalar</h2>
              <Link href="/dashboard/owner/bookings" className="text-xs font-semibold text-teal-700 hover:underline">
                Barchasi →
              </Link>
            </div>
            {activeBookings.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<Calendar className="h-8 w-8" />}
                  title="Faol buyurtmalar yo'q"
                  description="Tekshirilgan pet-sitter toping va uy hayvoningiz uchun parvarish band qiling."
                  action={<Link href="/search"><Button size="sm">Sitter topish</Button></Link>}
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {activeBookings.slice(0, 4).map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-slate-200/80 p-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{b.listing.title}</span>
                        <Badge variant={b.status === "CONFIRMED" ? "success" : "warning"}>
                          {BOOKING_STATUS_LABELS[b.status] || b.status}
                        </Badge>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        Sitter: {b.sitter.fullName} · {formatDateUz(b.startDate)} — {formatDateUz(b.endDate)} · {b.pets.map((p) => p.pet.name).join(", ")}
                      </div>
                    </div>
                    <Link href={`/bookings/${b.id}`}>
                      <Button size="sm" variant="outline">Batafsil</Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Mening hayvonlarim</h2>
              <Link href="/dashboard/owner/pets" className="text-xs font-semibold text-teal-700 hover:underline">
                Boshqarish →
              </Link>
            </div>
            {pets.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Hali hayvon profili qo&apos;shilmagan.</p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {pets.slice(0, 4).map((p) => (
                  <Link key={p.id} href="/dashboard/owner/pets" className="flex items-center gap-3 rounded-[16px] bg-slate-50 p-3 transition hover:bg-mint/50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.photoUrl || (p.species === "CAT" ? "/images/pet-momiq.jpg" : "/images/pet-rex.jpg")} alt={p.name} className="h-12 w-12 rounded-[12px] object-cover bg-white" />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-slate-900 truncate">{p.name}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {PET_SPECIES_LABELS[p.species] || p.species}{p.breed ? ` · ${p.breed}` : ""}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right column: Messages, Favorites, Notifications */}
        <div className="space-y-6">
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <MessageSquare className="h-4 w-4 text-teal-700" /> So&apos;nggi xabarlar
              </h3>
              <Link href="/dashboard/owner/messages" className="text-xs font-semibold text-teal-700 hover:underline">Ochish →</Link>
            </div>
            {convos.length === 0 ? (
              <p className="text-xs text-slate-500">Hozircha suhbatlar yo&apos;q.</p>
            ) : (
              convos.map((c) => (
                <Link key={c.id} href="/dashboard/owner/messages" className="block rounded-[14px] bg-slate-50 p-3 hover:bg-mint/50 transition">
                  <div className="text-xs font-semibold text-slate-900 truncate">{c.otherUser?.fullName || c.subject || "Suhbat"}</div>
                  {c.lastMessage && <div className="mt-0.5 text-xs text-slate-500 truncate">{c.lastMessage.body}</div>}
                </Link>
              ))
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Bell className="h-4 w-4 text-teal-700" /> Muhim bildirishnomalar
              </h3>
              <Link href="/notifications" className="text-xs font-semibold text-teal-700 hover:underline">Barchasi →</Link>
            </div>
            {notifs.length === 0 ? (
              <p className="text-xs text-slate-500">Yangi bildirishnomalar yo&apos;q.</p>
            ) : (
              notifs.map((n) => (
                <Link key={n.id} href={n.linkUrl || "/notifications"} className="block rounded-[14px] bg-slate-50 p-3 hover:bg-mint/50 transition">
                  <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500 line-clamp-2">{n.body}</div>
                </Link>
              ))
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Owner Bookings                                                   */
/* ------------------------------------------------------------------ */

export function OwnerBookingsView() {
  const cached = peekApiCache<{ bookings: OwnerBooking[] }>("/api/bookings?role=owner");
  const [bookings, setBookings] = useState<OwnerBooking[]>(cached?.bookings || []);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    apiFetch<{ bookings: OwnerBooking[] }>("/api/bookings?role=owner")
      .then((d) => setBookings(d.bookings))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-44" />;

  const active = bookings.filter((b) =>
    ["REQUESTED", "ACCEPTED", "CONTRACT_PENDING", "CONFIRMED", "IN_PROGRESS"].includes(b.status)
  );
  const history = bookings.filter((b) =>
    ["COMPLETED", "CANCELLED", "DECLINED", "DISPUTED"].includes(b.status)
  );

  if (bookings.length === 0) {
    return (
      <EmptyState
        icon={<Calendar className="h-9 w-9" />}
        title="Hozircha buyurtmalaringiz yo'q"
        description="Sitter topib uy hayvoningiz uchun birinchi parvarish xizmatini band qiling."
        action={<Link href="/search"><Button size="sm">Sitter topish</Button></Link>}
      />
    );
  }

  return (
    <div className="space-y-6">
      {active.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-500">FAOL BUYURTMALAR ({active.length})</h2>
          {active.map((b) => (
            <Card key={b.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{b.listing.title}</span>
                  <Badge variant={b.status === "CONFIRMED" ? "success" : "warning"}>
                    {BOOKING_STATUS_LABELS[b.status] || b.status}
                  </Badge>
                  {b.contracts?.[0] && (
                    <Badge variant={b.contracts[0].status === "FULLY_SIGNED" ? "success" : "info"}>
                      Shartnoma: {CONTRACT_STATUS_LABELS[b.contracts[0].status] || b.contracts[0].status}
                    </Badge>
                  )}
                </div>
                <div className="mt-1.5 text-xs text-slate-500">
                  {b.bookingNumber} · Sitter: {b.sitter.fullName} · {formatDateUz(b.startDate)} — {formatDateUz(b.endDate)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {b.priceBreakdown && (
                  <span className="text-sm font-semibold text-slate-900 mr-1">
                    {formatUzs(b.priceBreakdown.totalPayableUzs)}
                  </span>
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
          ))}
        </div>
      )}

      {history.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-500">TARIX ({history.length})</h2>
          {history.map((b) => (
            <Card key={b.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900">{b.listing.title}</span>
                  <Badge variant={b.status === "COMPLETED" ? "success" : "default"}>
                    {BOOKING_STATUS_LABELS[b.status] || b.status}
                  </Badge>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {b.bookingNumber} · Sitter: {b.sitter.fullName} · {formatDateUz(b.startDate)} — {formatDateUz(b.endDate)}
                </div>
              </div>
              <Link href={`/bookings/${b.id}`}>
                <Button size="sm" variant="outline">Ko&apos;rish</Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Owner Pets                                                       */
/* ------------------------------------------------------------------ */

export function OwnerPetsView() {
  const { refreshAuth } = useAuth();
  const cached = peekApiCache<{ pets: PetRecord[] }>("/api/pets");
  const [pets, setPets] = useState<PetRecord[]>(cached?.pets || []);
  const [loading, setLoading] = useState(!cached);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [species, setSpecies] = useState("DOG");
  const [breed, setBreed] = useState("");
  const [ageMonths, setAgeMonths] = useState("");
  const [size, setSize] = useState("MEDIUM");
  const [weight, setWeight] = useState("");
  const [temperament, setTemperament] = useState("");
  const [feeding, setFeeding] = useState("");
  const [health, setHealth] = useState("");
  const [med, setMed] = useState("");
  const [allergies, setAllergies] = useState("");
  const [vaccinations, setVaccinations] = useState("");
  const [behaviorRisks, setBehaviorRisks] = useState("");
  const [vetName, setVetName] = useState("");
  const [vetPhone, setVetPhone] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const loadPets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ pets: PetRecord[] }>("/api/pets");
      setPets(res.pets);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPets();
  }, [loadPets]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setSpecies("DOG");
    setBreed("");
    setAgeMonths("");
    setSize("MEDIUM");
    setWeight("");
    setTemperament("");
    setFeeding("");
    setHealth("");
    setMed("");
    setAllergies("");
    setVaccinations("");
    setBehaviorRisks("");
    setVetName("");
    setVetPhone("");
    setPhotoUrl("");
  };

  const openEdit = (p: PetRecord) => {
    setEditingId(p.id);
    setName(p.name);
    setSpecies(p.species);
    setBreed(p.breed || "");
    setAgeMonths(p.ageMonths ? String(p.ageMonths) : "");
    setSize(p.size);
    setWeight(p.weightKg ? String(p.weightKg) : "");
    setTemperament(p.temperament || "");
    setFeeding(p.feedingInstructions || "");
    setHealth(p.healthNotes || "");
    setMed(p.medicationInstructions || "");
    setAllergies(p.allergies || "");
    setVaccinations(p.vaccinations || "");
    setBehaviorRisks(p.behaviorRisks || "");
    setVetName(p.emergencyVetName || "");
    setVetPhone(p.emergencyVetPhone || "");
    setPhotoUrl(p.photoUrl || "");
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const payload = {
        name,
        species,
        breed: breed || null,
        ageMonths: ageMonths ? Number(ageMonths) : null,
        size,
        weightKg: weight ? Number(weight) : null,
        photoUrl: photoUrl || null,
        temperament: temperament || null,
        feedingInstructions: feeding || null,
        healthNotes: health || null,
        medicationInstructions: med || null,
        allergies: allergies || null,
        vaccinations: vaccinations || null,
        behaviorRisks: behaviorRisks || null,
        emergencyVetName: vetName || null,
        emergencyVetPhone: vetPhone || null,
      };
      if (editingId) {
        await apiFetch(`/api/pets/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) });
        setFeedback({ type: "success", text: "Hayvon profili yangilandi." });
      } else {
        await apiFetch("/api/pets", { method: "POST", body: JSON.stringify(payload) });
        setFeedback({ type: "success", text: "Yangi hayvon profili qo'shildi." });
      }
      resetForm();
      setFormOpen(false);
      await loadPets();
      await refreshAuth();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Saqlanmadi." });
    }
  };

  if (loading) return <Skeleton className="h-44" />;

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => { resetForm(); setFormOpen((v) => !v); }}>
          <Plus className="h-4 w-4" />
          {formOpen ? "Yopish" : "Hayvon qo'shish"}
        </Button>
      </div>

      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

      {formOpen && (
        <Card className="p-6">
          <h3 className="text-base font-semibold text-slate-900">
            {editingId ? "Hayvon profilini tahrirlash" : "Yangi hayvon profili"}
          </h3>
          <form onSubmit={handleSave} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Ismi *</label>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Turi *</label>
              <Select value={species} onChange={(e) => setSpecies(e.target.value)}>
                {Object.entries(PET_SPECIES_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Zoti</label>
              <Input value={breed} onChange={(e) => setBreed(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">O&apos;lchami</label>
                <Select value={size} onChange={(e) => setSize(e.target.value)}>
                  {Object.entries(PET_SIZE_LABELS).map(([k, v]) => <option key={k} value={k}>{v.split(" ")[0]}</option>)}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Yoshi (oy)</label>
                <Input type="number" min="0" value={ageMonths} onChange={(e) => setAgeMonths(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Vazni (kg)</label>
                <Input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-[14px] border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                {uploading ? "Yuklanmoqda..." : "Fotosurat yuklash"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    try {
                      const fd = new FormData();
                      fd.append("file", f);
                      const r = await apiFetch<{ url: string }>("/api/uploads/public", { method: "POST", body: fd });
                      setPhotoUrl(r.url);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
              {photoUrl && <span className="ml-3 text-xs font-medium text-teal-700">Rasm yuklandi ✓</span>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Xarakteri</label>
              <Input value={temperament} onChange={(e) => setTemperament(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Xulq-atvor xatarlari</label>
              <Input value={behaviorRisks} onChange={(e) => setBehaviorRisks(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Allergiyalar</label>
              <Input value={allergies} onChange={(e) => setAllergies(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Emlashlar</label>
              <Input value={vaccinations} onChange={(e) => setVaccinations(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Ovqatlantirish</label>
              <Textarea rows={2} value={feeding} onChange={(e) => setFeeding(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Tibbiy ma&apos;lumotlar</label>
              <Textarea rows={2} value={health} onChange={(e) => setHealth(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-500">Dori-darmon ko&apos;rsatmalari</label>
              <Textarea rows={2} value={med} onChange={(e) => setMed(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Veterinar ismi</label>
              <Input value={vetName} onChange={(e) => setVetName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Veterinar telefoni</label>
              <Input value={vetPhone} onChange={(e) => setVetPhone(e.target.value)} />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Bekor qilish</Button>
              <Button type="submit">Saqlash</Button>
            </div>
          </form>
        </Card>
      )}

      {pets.length === 0 ? (
        <EmptyState
          icon={<Dog className="h-9 w-9" />}
          title="Hozircha hayvon profili qo'shilmagan"
          description="Uy hayvoningiz haqida asosiy va tibbiy ma'lumotlarni kiriting."
          action={<Button onClick={() => setFormOpen(true)}>Birinchi hayvonni qo&apos;shish</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {pets.map((p) => (
            <Card key={p.id} className="p-5 flex gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.photoUrl || (p.species === "CAT" ? "/images/pet-momiq.jpg" : "/images/pet-rex.jpg")} alt={p.name} className="h-20 w-20 shrink-0 rounded-[18px] object-cover bg-slate-100" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900">{p.name}</h3>
                    <p className="text-xs text-slate-500">
                      {PET_SPECIES_LABELS[p.species] || p.species}{p.breed ? ` · ${p.breed}` : ""} · {PET_SIZE_LABELS[p.size]?.split(" ")[0]}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => openEdit(p)}>Tahrirlash</Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await apiFetch(`/api/pets/${p.id}`, { method: "DELETE" });
                        await loadPets();
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
                <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                  {p.allergies && <div><strong>Allergiya:</strong> {p.allergies}</div>}
                  {p.vaccinations && <div><strong>Emlash:</strong> {p.vaccinations}</div>}
                  {p.medicationInstructions && <div><strong>Dori:</strong> {p.medicationInstructions}</div>}
                  {p.behaviorRisks && <div><strong>Xulq-atvor:</strong> {p.behaviorRisks}</div>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Owner Favorites                                                  */
/* ------------------------------------------------------------------ */

export function OwnerFavoritesView() {
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ favorites: FavoriteItem[] }>("/api/favorites");
      setFavorites(res.favorites);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Skeleton className="h-36" />;

  if (favorites.length === 0) {
    return (
      <EmptyState
        icon={<Heart className="h-9 w-9" />}
        title="Sevimli sitterlar hali qo'shilmagan"
        description="Yoqtirgan sitterlaringizni tez topish uchun ularni sevimlilarga saqlab qo'ying."
        action={<Link href="/search"><Button size="sm">Sitterlarni ko&apos;rish</Button></Link>}
      />
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {favorites.map((fav) => (
        <Card key={fav.id} className="p-5 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-slate-900">{fav.sitterProfile.user.fullName}</div>
            <div className="mt-1 text-xs text-slate-500">
              {fav.sitterProfile.user.city}
              {fav.sitterProfile.user.district ? `, ${fav.sitterProfile.user.district}` : ""} · ★{" "}
              {fav.sitterProfile.averageRating.toFixed(1)}
            </div>
            {fav.sitterProfile.listings[0] && (
              <Link href={`/sitters/${fav.sitterProfile.listings[0].id}`} className="mt-2 inline-block text-xs font-semibold text-teal-700 hover:underline">
                {fav.sitterProfile.listings[0].title} →
              </Link>
            )}
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              await apiFetch(`/api/favorites/${fav.sitterProfileId}`, { method: "DELETE" });
              await load();
            }}
          >
            Olib tashlash
          </Button>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Owner Payments & Transactions                                    */
/* ------------------------------------------------------------------ */

export function OwnerPaymentsView() {
  const [bookings, setBookings] = useState<OwnerBooking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ bookings: OwnerBooking[] }>("/api/bookings?role=owner")
      .then((d) => setBookings(d.bookings.filter((b) => b.payment || b.priceBreakdown)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-40" />;

  if (bookings.length === 0) {
    return (
      <EmptyState
        icon={<CreditCard className="h-9 w-9" />}
        title="Hozircha to'lovlar tarixi yo'q"
        description="Bandlov yaratganingizda barcha to'lovlar va xizmat haqlari shu yerda ko'rinadi."
      />
    );
  }

  const totalSpent = bookings
    .filter((b) => b.status === "COMPLETED")
    .reduce((sum, b) => sum + (b.priceBreakdown?.totalPayableUzs || 0), 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <div className="text-xs text-slate-500">Yakunlangan bandlovlar bo&apos;yicha jami</div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{formatUzs(totalSpent)}</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-slate-500">Tranzaksiyalar soni</div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{bookings.length}</div>
        </Card>
      </div>

      <Card className="p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Tranzaksiyalar ro&apos;yxati</h2>
        {bookings.map((b) => (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-slate-200/80 p-4 text-sm">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900">{b.bookingNumber}</span>
                <Badge variant={b.payment?.status === "PAID" || b.payment?.status === "PAID_DEMO" ? "success" : "warning"}>
                  {b.payment?.status || b.status}
                </Badge>
                {b.payment?.isDemo && <Badge variant="demo">Demo to&apos;lov</Badge>}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {b.listing.title} · Sitter: {b.sitter.fullName} · Ref: {b.payment?.externalReference || "—"}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-semibold text-slate-900">
                {formatUzs(b.payment?.amountUzs ?? b.priceBreakdown?.totalPayableUzs ?? 0)}
              </span>
              <Link href={`/bookings/${b.id}`}>
                <Button size="sm" variant="outline">Bandlov</Button>
              </Link>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
