"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSignature,
  MessageSquare,
  ShieldAlert,
  Star,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { WorkspaceFrame } from "@/components/layout/workspace-frame";
import {
  AlertBox,
  Badge,
  Button,
  Card,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";
import {
  BOOKING_STATUS_LABELS,
  CANCELLATION_POLICY_LABELS,
  CONTRACT_STATUS_LABELS,
  HANDOVER_TYPE_LABELS,
  INCIDENT_KIND_LABELS,
  PET_SPECIES_LABELS,
} from "@/shared/constants";
import { formatDateTimeUz, formatDateUz, formatUzs } from "@/shared/format";

interface BookingDetailPayload {
  sensitiveAccessRestricted?: boolean;
  booking: {
    id: string;
    bookingNumber: string;
    ownerId: string;
    sitterId: string;
    startDate: string;
    endDate: string;
    unitsCount: number;
    handoverType: string;
    handoverAddress: string | null;
    specialInstructions: string | null;
    selectedAddOns: Array<{ id: string; label: string; priceUzs: number }> | null;
    status: string;
    isDemo: boolean;
    insuranceSimulated: boolean;
    listing: { id: string; title: string; category: { nameUz: string } };
    owner: {
      id: string;
      fullName: string;
      city: string;
      district: string | null;
      phone: string | null;
      emergencyContacts?: Array<{ id: string; name: string; phone: string; relation: string | null }>;
    };
    sitter: { id: string; fullName: string; city: string; district: string | null; phone: string | null };
    pets: Array<{
      pet: {
        id: string;
        name: string;
        species: string;
        breed: string | null;
        feedingInstructions: string | null;
        healthNotes: string | null;
        medicationInstructions: string | null;
        allergies: string | null;
        vaccinations: string | null;
        behaviorRisks: string | null;
        emergencyVetName: string | null;
        emergencyVetPhone: string | null;
      };
    }>;
    priceBreakdown: {
      unitPriceUzs: number;
      unitsCount: number;
      subtotalUzs: number;
      addOnsUzs: number;
      insuranceUzs: number;
      ownerServiceFeeUzs: number;
      platformCommissionUzs: number;
      sitterPayoutUzs: number;
      totalPayableUzs: number;
      cancellationPolicySnapshot: string;
      isDemoTransaction: boolean;
    } | null;
    statusHistory: Array<{
      id: string;
      fromStatus: string | null;
      toStatus: string;
      reason: string | null;
      createdAt: string;
      changedBy: { fullName: string };
    }>;
    payment: {
      provider: string;
      status: string;
      amountUzs: number;
      externalReference: string | null;
      isDemo: boolean;
    } | null;
    contracts: Array<{
      id: string;
      contractNumber: string;
      versionNo: number;
      status: string;
      isDraftTemplate: boolean;
      expiresAt: string;
      acceptances: Array<{ userId: string; role: string; decision: string }>;
    }>;
    incidents: Array<{
      id: string;
      kind: string;
      severity: string;
      isEmergency: boolean;
      description: string;
      status: string;
      adminDecision: string | null;
      createdAt: string;
      reporter: { fullName: string };
    }>;
    checklists: Array<{
      id: string;
      phase: string;
      items: Array<{ key: string; label: string; checked: boolean }>;
      notes: string | null;
      createdAt: string;
    }>;
    insurancePackage: { nameUz: string; coverageLimitUzs: number } | null;
    review: { id: string; rating: number; comment: string; createdAt: string } | null;
    conversations: Array<{ id: string }>;
  };
}

const DEFAULT_CHECKLIST_ITEMS = [
  { key: "food", label: "Ozuqa va ovqatlantirish ko'rsatmalari topshirildi", checked: false },
  { key: "meds", label: "Dori-darmon va tibbiy eslatmalar tekshirildi", checked: false },
  { key: "leash", label: "Tasma, tashish qutisi yoki sevimli o'yinchoqlar berildi", checked: false },
  { key: "emergency", label: "Favqulodda aloqa va veterinar raqamlari tasdiqlandi", checked: false },
];

export default function BookingDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading, refreshAuth } = useAuth();
  const [data, setData] = useState<BookingDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Incident state
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [incKind, setIncKind] = useState("PET_INJURY");
  const [incEmergency, setIncEmergency] = useState(false);
  const [incDesc, setIncDesc] = useState("");

  // Checklist state
  const [checkPhase, setCheckPhase] = useState<"CHECK_IN" | "CHECK_OUT">("CHECK_IN");
  const [checkItems, setCheckItems] = useState(DEFAULT_CHECKLIST_ITEMS);
  const [checkNotes, setCheckNotes] = useState("");

  const loadBooking = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<BookingDetailPayload>(`/api/bookings/${params.id}`);
      setData(res);
      const existing = res.booking.checklists.find((c) => c.phase === checkPhase);
      if (existing) {
        setCheckItems(existing.items);
        setCheckNotes(existing.notes || "");
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Bandlov topilmadi.");
    } finally {
      setLoading(false);
    }
  }, [params.id, checkPhase]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
      return;
    }
    if (user) void loadBooking();
  }, [authLoading, user, router, loadBooking]);

  const transition = async (
    toStatus: "CONTRACT_PENDING" | "DECLINED" | "CANCELLED" | "IN_PROGRESS" | "COMPLETED" | "DISPUTED"
  ) => {
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ contract?: { id: string } | null }>(`/api/bookings/${params.id}/transition`, {
        method: "POST",
        body: JSON.stringify({ toStatus }),
      });
      await refreshAuth();
      if (toStatus === "CONTRACT_PENDING" && res.contract?.id) {
        router.push(`/contracts/${res.contract.id}`);
        return;
      }
      setFeedback("Holat yangilandi.");
      await loadBooking();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Holat o'zgarmadi.");
    } finally {
      setSubmitting(false);
    }
  };

  const prepareContractNow = async () => {
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ contractId?: string }>(`/api/bookings/${params.id}/demo-advance`, {
        method: "POST",
        body: JSON.stringify({ target: "CONTRACT_PENDING" }),
      });
      await refreshAuth();
      if (res.contractId) {
        router.push(`/contracts/${res.contractId}`);
        return;
      }
      await loadBooking();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Shartnoma tuzilmadi.");
    } finally {
      setSubmitting(false);
    }
  };

  const demoAdvance = async () => {
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/bookings/${params.id}/demo-advance`, { method: "POST" });
      setFeedback("Keyingi bosqichga o'tkazildi.");
      await loadBooking();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Amal bajarilmadi.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/bookings/${params.id}/review`, {
        method: "POST",
        body: JSON.stringify({ rating: Number(rating), comment }),
      });
      setFeedback("Sharhingiz saqlandi. Rahmat!");
      setComment("");
      await loadBooking();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Sharh yuborilmadi.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ disclaimerUz: string }>(`/api/safety/bookings/${params.id}/incidents`, {
        method: "POST",
        body: JSON.stringify({
          kind: incKind,
          severity: incEmergency ? "CRITICAL" : "MEDIUM",
          isEmergency: incEmergency,
          description: incDesc,
        }),
      });
      setFeedback(`Hodisa qayd etildi. ${res.disclaimerUz}`);
      setIncDesc("");
      setIncidentOpen(false);
      await loadBooking();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Hodisa yuborilmadi.");
    } finally {
      setSubmitting(false);
    }
  };

  const saveChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/safety/bookings/${params.id}/checklists`, {
        method: "PUT",
        body: JSON.stringify({ phase: checkPhase, items: checkItems, notes: checkNotes || null }),
      });
      setFeedback("Topshirish/qabul qilish cheklisti saqlandi.");
      await loadBooking();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Cheklist saqlanmadi.");
    } finally {
      setSubmitting(false);
    }
  };

  const blockCounterparty = async (otherId: string) => {
    setError(null);
    try {
      await apiFetch("/api/safety/blocks", {
        method: "POST",
        body: JSON.stringify({ blockedUserId: otherId, reason: "Bandlov sahifasidan bloklandi" }),
      });
      setFeedback("Foydalanuvchi bloklandi (Sozlamalar bo'limidan boshqarishingiz mumkin).");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Bloklab bo'lmadi.");
    }
  };

  if (loading) {
    return (
      <WorkspaceFrame title="Bandlov tafsilotlari">
        <Skeleton className="h-64 w-full" />
      </WorkspaceFrame>
    );
  }

  if (!data) {
    return (
      <WorkspaceFrame title="Bandlov topilmadi">
        <AlertBox variant="error">{error || "Bandlov topilmadi."}</AlertBox>
      </WorkspaceFrame>
    );
  }

  const b = data.booking;
  const isOwner = user?.id === b.ownerId;
  const isSitter = user?.id === b.sitterId;
  const otherUserId = isOwner ? b.sitterId : b.ownerId;
  const latestContract = b.contracts[0] || null;
  const policy = b.priceBreakdown
    ? CANCELLATION_POLICY_LABELS[b.priceBreakdown.cancellationPolicySnapshot]
    : null;

  return (
    <WorkspaceFrame
      title={`Bandlov ${b.bookingNumber}`}
      description={`${b.listing.title} · ${formatDateUz(b.startDate)} — ${formatDateUz(b.endDate)}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={b.status === "CONFIRMED" || b.status === "COMPLETED" ? "success" : b.status === "CANCELLED" || b.status === "DECLINED" ? "danger" : "warning"}>
            {BOOKING_STATUS_LABELS[b.status] || b.status}
          </Badge>
          {b.conversations[0] && (
            <Link href="/messages">
              <Button size="sm" variant="outline">
                <MessageSquare className="h-4 w-4" />
                Chat
              </Button>
            </Link>
          )}
          <Button size="sm" variant="ghost" onClick={() => setIncidentOpen((v) => !v)}>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Hodisa / Favqulodda
          </Button>
          <Button size="sm" variant="ghost" onClick={() => blockCounterparty(otherUserId)} title="Foydalanuvchini bloklash">
            <Ban className="h-4 w-4 text-slate-500" />
          </Button>
        </div>
      }
    >
      <div className="space-y-6">

      {error && <AlertBox variant="error">{error}</AlertBox>}
      {feedback && <AlertBox variant="success">{feedback}</AlertBox>}

      {/* Electronic Contract Card */}
      {latestContract ? (
        <Card className="p-5 border-teal-200 bg-mint/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-white text-teal-700 shadow-sm">
              <FileSignature className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Shartnoma {latestContract.contractNumber}
                </span>
                <Badge variant={latestContract.status === "FULLY_SIGNED" ? "success" : "warning"}>
                  {CONTRACT_STATUS_LABELS[latestContract.status] || latestContract.status}
                </Badge>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a href={`/api/contracts/${latestContract.id}/pdf`} target="_blank" rel="noreferrer">
              <Button size="sm" variant="outline">
                <Download className="h-3.5 w-3.5" />
                PDF
              </Button>
            </a>
            <Link href={`/contracts/${latestContract.id}`}>
              <Button size="sm">
                {latestContract.status === "FULLY_SIGNED" ? "Ko'rish" : "Shartnomani tasdiqlash"}
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        b.status === "REQUESTED" && (
          <Card className="p-5 border-teal-200/80 bg-mint/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white text-teal-700 shadow-sm">
                <FileSignature className="h-4 w-4" />
              </span>
              <span className="text-sm font-medium text-slate-800">
                {isSitter ? "So'rovni qabul qilib shartnoma tuzing" : "Sitter tasdiqlashi kutilmoqda"}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {isSitter && (
                <Button size="sm" disabled={submitting} onClick={() => transition("CONTRACT_PENDING")}>
                  Qabul qilish va shartnoma tuzish
                </Button>
              )}
              {isOwner && b.isDemo && user?.isDemo && (
                <Button size="sm" disabled={submitting} onClick={prepareContractNow}>
                  <FileSignature className="h-4 w-4" />
                  Shartnomani hozir tuzish
                </Button>
              )}
            </div>
          </Card>
        )
      )}

      {/* Actions */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {isSitter && b.status === "REQUESTED" && (
            <>
              <Button size="sm" disabled={submitting} onClick={() => transition("CONTRACT_PENDING")}>
                Qabul qilish
              </Button>
              <Button size="sm" variant="outline" disabled={submitting} onClick={() => transition("DECLINED")}>
                Rad etish
              </Button>
            </>
          )}
          {isSitter && b.status === "CONFIRMED" && (
            <Button size="sm" disabled={submitting} onClick={() => transition("IN_PROGRESS")}>
              Parvarishni boshlash
            </Button>
          )}
          {(isOwner || isSitter) && b.status === "IN_PROGRESS" && (
            <>
              <Button size="sm" disabled={submitting} onClick={() => transition("COMPLETED")}>
                Xizmatni yakunlash
              </Button>
              <Button size="sm" variant="outline" disabled={submitting} onClick={() => transition("DISPUTED")}>
                <ShieldAlert className="h-4 w-4" />
                Nizo ochish
              </Button>
            </>
          )}
          {(isOwner || isSitter) && ["REQUESTED", "ACCEPTED", "CONTRACT_PENDING", "CONFIRMED"].includes(b.status) && (
            <Button variant="danger" size="sm" disabled={submitting} onClick={() => transition("CANCELLED")}>
              Bekor qilish
            </Button>
          )}
        </div>

        {b.isDemo && user?.isDemo && ["CONTRACT_PENDING", "CONFIRMED", "IN_PROGRESS"].includes(b.status) && (
          <Button size="sm" variant="amber" disabled={submitting} onClick={demoAdvance}>
            Keyingi bosqich →
          </Button>
        )}
      </Card>

      {/* Emergency / Incident Form */}
      {incidentOpen && (
        <Card className="p-6 border-amber-200 bg-butter-soft/60 space-y-4">
          <div className="flex items-start gap-2.5 text-sm font-semibold text-amber-900">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <div>Hodisa yoki favqulodda holat haqida xabar berish</div>
              <p className="mt-1 text-xs font-normal text-amber-800">
                DIQQAT: PetGO veterinariya klinikasi yoki shoshilinch qutqaruv xizmati emas. Hayvon hayotiga xavf bo&apos;lsa, darhol veterinarga murojaat qiling.
              </p>
            </div>
          </div>
          <form onSubmit={submitIncident} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Select value={incKind} onChange={(e) => setIncKind(e.target.value)}>
                {Object.entries(INCIDENT_KIND_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </Select>
              <label className="flex items-center gap-2 rounded-[14px] bg-white px-3.5 py-2.5 text-xs font-semibold text-red-700 border border-red-100">
                <input type="checkbox" checked={incEmergency} onChange={(e) => setIncEmergency(e.target.checked)} />
                Bu FAVQULODDA holat (shoshilinch e&apos;tibor talab qiladi)
              </label>
            </div>
            <Textarea
              required
              rows={3}
              value={incDesc}
              onChange={(e) => setIncDesc(e.target.value)}
              placeholder="Nima sodir bo'lganini va qanday choralar ko'rilganini batafsil yozing..."
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIncidentOpen(false)}>Bekor qilish</Button>
              <Button type="submit" variant="danger" size="sm" disabled={submitting}>Hodisani qayd etish</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Main Details Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Pets & Sensitive Medical Info */}
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Uy hayvoni va parvarish ko&apos;rsatmalari</h2>
            {data.sensitiveAccessRestricted && (
              <AlertBox variant="info">
                Maxfiylik himoyasi: bandlov yakunlangani/bekor qilingani sababli tibbiy va favqulodda aloqa ma&apos;lumotlariga kirish cheklangan.
              </AlertBox>
            )}
            <div className="space-y-3">
              {b.pets.map(({ pet }) => (
                <div key={pet.id} className="rounded-[18px] bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
                  <div className="text-sm font-semibold text-slate-900">
                    {pet.name} ({PET_SPECIES_LABELS[pet.species] || pet.species}
                    {pet.breed ? `, ${pet.breed}` : ""})
                  </div>
                  {pet.feedingInstructions && <div><strong>Ovqatlantirish:</strong> {pet.feedingInstructions}</div>}
                  {pet.allergies && <div><strong>Allergiyalar:</strong> {pet.allergies}</div>}
                  {pet.vaccinations && <div><strong>Emlashlar:</strong> {pet.vaccinations}</div>}
                  {pet.healthNotes && <div><strong>Tibbiy eslatma:</strong> {pet.healthNotes}</div>}
                  {pet.medicationInstructions && <div><strong>Dori-darmon:</strong> {pet.medicationInstructions}</div>}
                  {pet.behaviorRisks && <div><strong>Xulq-atvor xatarlari:</strong> {pet.behaviorRisks}</div>}
                  {(pet.emergencyVetName || pet.emergencyVetPhone) && (
                    <div><strong>Veterinar:</strong> {pet.emergencyVetName} {pet.emergencyVetPhone}</div>
                  )}
                </div>
              ))}
            </div>

            {b.owner.emergencyContacts && b.owner.emergencyContacts.length > 0 && (
              <div className="rounded-[16px] border border-teal-100 bg-mint/40 p-3.5 text-xs">
                <div className="font-semibold text-teal-900 mb-1">Egasining favqulodda kontaktlari:</div>
                {b.owner.emergencyContacts.map((ec) => (
                  <div key={ec.id} className="text-slate-700">
                    {ec.name}{ec.relation ? ` (${ec.relation})` : ""}: <strong>{ec.phone}</strong>
                  </div>
                ))}
              </div>
            )}

            <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
              <div><strong>Topshirish turi:</strong> {HANDOVER_TYPE_LABELS[b.handoverType] || b.handoverType}</div>
              {b.handoverAddress && <div><strong>Manzil:</strong> {b.handoverAddress}</div>}
              {b.specialInstructions && <div><strong>Maxsus ko&apos;rsatmalar:</strong> {b.specialInstructions}</div>}
            </div>
          </Card>

          {/* Pet Handover Checklist (collapsible for clean layout) */}
          <Card className="p-5">
            <details open={b.status === "IN_PROGRESS"}>
              <summary className="flex cursor-pointer select-none items-center justify-between text-sm font-semibold text-slate-900">
                <span className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-teal-700" />
                  Topshirish cheklisti
                </span>
                <span className="text-xs font-normal text-slate-400">Ochish / yopish</span>
              </summary>
              <div className="mt-4 space-y-4">
                <div className="flex gap-1.5">
                  <Button size="sm" variant={checkPhase === "CHECK_IN" ? "primary" : "outline"} onClick={() => setCheckPhase("CHECK_IN")}>
                    Topshirish
                  </Button>
                  <Button size="sm" variant={checkPhase === "CHECK_OUT" ? "primary" : "outline"} onClick={() => setCheckPhase("CHECK_OUT")}>
                    Qaytarish
                  </Button>
                </div>
                <form onSubmit={saveChecklist} className="space-y-3">
                  {checkItems.map((item, idx) => (
                    <label key={item.key} className="flex items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) =>
                          setCheckItems((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, checked: e.target.checked } : it))
                          )
                        }
                      />
                      {item.label}
                    </label>
                  ))}
                  <Textarea
                    rows={2}
                    value={checkNotes}
                    onChange={(e) => setCheckNotes(e.target.value)}
                    placeholder="Qo'shimcha izoh..."
                  />
                  <Button size="sm" type="submit" disabled={submitting}>Saqlash</Button>
                </form>
              </div>
            </details>
          </Card>

          {/* Incident history */}
          {b.incidents.length > 0 && (
            <Card className="p-6 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">Hodisalar tarixi ({b.incidents.length})</h2>
              {b.incidents.map((inc) => (
                <div key={inc.id} className="rounded-[16px] border border-slate-200 p-4 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {INCIDENT_KIND_LABELS[inc.kind] || inc.kind}
                    </span>
                    <div className="flex gap-1.5">
                      {inc.isEmergency && <Badge variant="danger">FAVQULODDA</Badge>}
                      <Badge variant="warning">{inc.status}</Badge>
                    </div>
                  </div>
                  <p className="text-slate-700">{inc.description}</p>
                  <div className="text-slate-400">
                    Xabar berdi: {inc.reporter.fullName} · {formatDateTimeUz(inc.createdAt)}
                  </div>
                  {inc.adminDecision && (
                    <div className="mt-1 rounded-lg bg-mint/60 p-2 text-teal-900">
                      <strong>Ma&apos;muriyat qarori:</strong> {inc.adminDecision}
                    </div>
                  )}
                </div>
              ))}
            </Card>
          )}

          {/* Review */}
          {isOwner && b.status === "COMPLETED" && !b.review && (
            <Card className="p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Sitter haqida sharh qoldirish</h2>
              <form onSubmit={submitReview} className="space-y-3">
                <Select value={rating} onChange={(e) => setRating(e.target.value)}>
                  <option value="5">5 yulduz — A&apos;lo</option>
                  <option value="4">4 yulduz — Yaxshi</option>
                  <option value="3">3 yulduz — O&apos;rtacha</option>
                  <option value="2">2 yulduz — Qoniqarsiz</option>
                  <option value="1">1 yulduz — Yomon</option>
                </Select>
                <Textarea
                  required
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tajribangiz haqida yozing (kamida 10 ta belgi)..."
                />
                <Button type="submit" disabled={submitting}>Sharh yuborish</Button>
              </form>
            </Card>
          )}

          {b.review && (
            <Card className="p-5 flex items-start gap-3">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-slate-900">Qoldirilgan baho: {b.review.rating} / 5</div>
                <p className="mt-1 text-sm text-slate-600">{b.review.comment}</p>
              </div>
            </Card>
          )}
        </div>

        {/* Right column: Pricing & Activity Timeline */}
        <div className="space-y-6">
          {b.priceBreakdown && (
            <Card className="p-5 space-y-3 text-sm">
              <h3 className="font-semibold text-slate-900">Narx va hisob-kitob</h3>
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Asosiy xizmat</span>
                  <span>{formatUzs(b.priceBreakdown.subtotalUzs)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Qo&apos;shimchalar</span>
                  <span>{formatUzs(b.priceBreakdown.addOnsUzs)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Platforma xizmat haqi</span>
                  <span>{formatUzs(b.priceBreakdown.ownerServiceFeeUzs)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-semibold text-slate-900">
                  <span>Jami</span>
                  <span>{formatUzs(b.priceBreakdown.totalPayableUzs)}</span>
                </div>
                {isSitter && (
                  <div className="flex justify-between text-teal-800 font-semibold pt-1">
                    <span>Sitter sof daromadi</span>
                    <span>{formatUzs(b.priceBreakdown.sitterPayoutUzs)}</span>
                  </div>
                )}
              </div>
              {policy && (
                <div className="rounded-[12px] bg-slate-50 p-3 text-xs text-slate-600">
                  <strong>Bekor qilish: {policy.label}</strong>
                  <div className="mt-0.5">{policy.description}</div>
                </div>
              )}
            </Card>
          )}

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-700" />
              Bandlov faoliyat tarixi
            </h3>
            <div className="space-y-2.5">
              {b.statusHistory.map((h) => (
                <div key={h.id} className="border-l-2 border-teal-200 pl-3 text-xs">
                  <div className="font-semibold text-slate-800">
                    {BOOKING_STATUS_LABELS[h.toStatus] || h.toStatus}
                  </div>
                  {h.reason && <div className="text-slate-600">{h.reason}</div>}
                  <div className="text-[11px] text-slate-400">
                    {h.changedBy.fullName} · {formatDateTimeUz(h.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
      </div>
    </WorkspaceFrame>
  );
}
