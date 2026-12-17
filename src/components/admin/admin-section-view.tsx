"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, CreditCard, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { AdminLayout } from "@/components/layout/admin-layout";
import {
  AdminContractsLegalPanel,
  AdminIncidentsPanel,
  AdminPrivacyPanel,
} from "@/components/admin/compliance-panels";
import { AlertBox, Badge, Button, Card, Input, Skeleton } from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";
import {
  BOOKING_STATUS_LABELS,
  LISTING_STATUS_LABELS,
  REPORT_STATUS_LABELS,
  VERIFICATION_STATUS_LABELS,
} from "@/shared/constants";
import { formatDateTimeUz, formatUzs } from "@/shared/format";

export type AdminSectionKey =
  | "overview"
  | "users"
  | "verifications"
  | "listings"
  | "bookings"
  | "contracts"
  | "payments"
  | "reviews"
  | "reports"
  | "legal"
  | "notifications"
  | "settings"
  | "audit";

const SECTION_META: Record<AdminSectionKey, { title: string; description: string }> = {
  overview: { title: "Umumiy ko'rinish", description: "Platforma ko'rsatkichlari, moderatsiya navbati va so'nggi harakatlar." },
  users: { title: "Foydalanuvchilar", description: "Hisob holati, faol rejimlar va Owner/Sitter imkoniyatlarini boshqarish." },
  verifications: { title: "Sitter verifikatsiyasi", description: "Yopiq hujjatlarni ko'rish va verifikatsiya bo'yicha qaror qabul qilish." },
  listings: { title: "Xizmat e'lonlari", description: "Sitter e'lonlarini moderatsiya qilish va nashr etish." },
  bookings: { title: "Bandlovlar", description: "Barcha bandlovlar, bog'langan shartnomalar va nizoli holatlar." },
  contracts: { title: "Shartnomalar", description: "Tuzilgan elektron shartnomalar, PDF fayllar va append-only audit zanjiri." },
  payments: { title: "To'lovlar", description: "Bandlov to'lovlari, xizmat haqi va komissiya hisoboti." },
  reviews: { title: "Sharhlar", description: "Mijoz sharhlari moderatsiyasi." },
  reports: { title: "Shikoyatlar va hodisalar", description: "Foydalanuvchi shikoyatlari hamda bandlovdagi favqulodda hodisalar." },
  legal: { title: "Huquqiy hujjatlar", description: "8 ta huquqiy hujjat shablonini DRAFT → PUBLISHED bosqichlarida boshqarish." },
  notifications: { title: "Maxfiylik va bildirishnomalar (O'RQ-547)", description: "Foydalanuvchi roziliklari, maxfiylik so'rovlari va cheklangan kirish jurnali." },
  settings: { title: "Platforma sozlamalari", description: "Komissiya stavkalari, xizmat turlari va sayt sozlamalari." },
  audit: { title: "Audit jurnali", description: "Barcha ma'muriy harakatlarning to'liq jurnali." },
};

export function AdminSectionView({ section }: { section: AdminSectionKey }) {
  const { user } = useAuth();
  const isAdmin = Boolean(user && ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(user.role));
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const [overview, setOverview] = useState<{
    metrics: {
      totalUsers: number;
      demoUsers: number;
      realUsers: number;
      sitterCount: number;
      ownerWithPetsCount: number;
      pendingVerifications: number;
      pendingListings: number;
      openReports: number;
      completedGrossUzs: number;
      completedCommissionUzs: number;
    };
    recentAudits: Array<{ id: string; action: string; entityType: string; entityId: string; createdAt: string; actor: { fullName: string; role: string } }>;
  } | null>(null);

  const [usersList, setUsersList] = useState<Array<{
    id: string;
    fullName: string;
    email: string | null;
    role: string;
    status: string;
    activeMode?: string;
    isDemo: boolean;
    city: string;
    capabilities?: Array<{ mode: "OWNER" | "SITTER"; disabledAt: string | null }>;
    counts: { pets: number; bookingsAsOwner: number; bookingsAsSitter: number };
  }>>([]);
  const [userSearch, setUserSearch] = useState("");

  const [verifications, setVerifications] = useState<Array<{
    id: string;
    status: string;
    legalFullName: string | null;
    documentType: string | null;
    documentNumberMasked: string | null;
    documents: Array<{ id: string; originalFilename: string }>;
    sitterProfile: { user: { fullName: string; isDemo: boolean } };
  }>>([]);

  const [listings, setListings] = useState<Array<{
    id: string;
    title: string;
    city: string;
    district: string;
    pricePerUnitUzs: number;
    status: string;
    category: { nameUz: string };
    sitterProfile: { user: { fullName: string } };
  }>>([]);

  const [bookings, setBookings] = useState<Array<{
    id: string;
    bookingNumber: string;
    status: string;
    isDemo: boolean;
    owner: { fullName: string };
    sitter: { fullName: string };
    listing: { title: string };
    priceBreakdown: { totalPayableUzs: number; platformCommissionUzs: number; ownerServiceFeeUzs: number } | null;
    payment: { status: string; provider: string; externalReference: string | null } | null;
    contracts?: Array<{ id: string; contractNumber: string; status: string }>;
  }>>([]);

  const [reviews, setReviews] = useState<Array<{
    id: string;
    rating: number;
    comment: string;
    status: string;
    author: { fullName: string };
    targetSitter: { fullName: string };
  }>>([]);

  const [reports, setReports] = useState<Array<{
    id: string;
    targetType: string;
    targetId: string;
    reason: string;
    details: string | null;
    status: string;
    reporter: { fullName: string };
  }>>([]);

  const [auditLogs, setAuditLogs] = useState<Array<{
    id: string;
    action: string;
    actorRole: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    actor: { fullName: string };
  }>>([]);

  // Settings
  const [ownerFeeBps, setOwnerFeeBps] = useState("500");
  const [sitterCommBps, setSitterCommBps] = useState("1200");
  const [commNotes, setCommNotes] = useState("");
  const [categories, setCategories] = useState<Array<{ id: string; slug: string; nameUz: string; isActive: boolean }>>([]);
  const [newCatSlug, setNewCatSlug] = useState("");
  const [newCatName, setNewCatName] = useState("");

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    if (["contracts", "legal", "notifications"].includes(section)) return;
    setLoading(true);
    try {
      if (section === "overview") {
        setOverview(await apiFetch("/api/admin/overview"));
      } else if (section === "users") {
        const res = await apiFetch<{ users: typeof usersList }>(`/api/admin/users?q=${encodeURIComponent(userSearch)}`);
        setUsersList(res.users);
      } else if (section === "verifications") {
        const res = await apiFetch<{ verifications: typeof verifications }>("/api/admin/verifications");
        setVerifications(res.verifications);
      } else if (section === "listings") {
        const res = await apiFetch<{ listings: typeof listings }>("/api/admin/listings");
        setListings(res.listings);
      } else if (section === "bookings" || section === "payments") {
        const res = await apiFetch<{ bookings: typeof bookings }>("/api/admin/bookings");
        setBookings(res.bookings);
      } else if (section === "reviews") {
        const res = await apiFetch<{ reviews: typeof reviews }>("/api/admin/reviews");
        setReviews(res.reviews);
      } else if (section === "reports") {
        const res = await apiFetch<{ reports: typeof reports }>("/api/admin/reports");
        setReports(res.reports);
      } else if (section === "settings") {
        const res = await apiFetch<{
          commission: { ownerFeeBps: number; sitterCommissionBps: number; notes: string | null } | null;
          categories: typeof categories;
        }>("/api/admin/settings");
        if (res.commission) {
          setOwnerFeeBps(String(res.commission.ownerFeeBps));
          setSitterCommBps(String(res.commission.sitterCommissionBps));
          setCommNotes(res.commission.notes || "");
        }
        setCategories(res.categories);
      } else if (section === "audit") {
        const res = await apiFetch<{ logs: typeof auditLogs }>("/api/admin/audit-logs");
        setAuditLogs(res.logs);
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin, section, userSearch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const runAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: "success", text: okMsg });
      await loadData();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Amal bajarilmadi." });
    }
  };

  const meta = SECTION_META[section];

  return (
    <AdminLayout title={meta.title} description={meta.description}>
      <div className="space-y-6">
        {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

        {loading ? (
          <Skeleton className="h-56" />
        ) : (
          <>
            {/* OVERVIEW */}
            {section === "overview" && overview && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Card className="p-5">
                    <div className="text-xs text-slate-500">Jami foydalanuvchilar</div>
                    <div className="mt-1.5 text-2xl font-semibold text-slate-900">{overview.metrics.totalUsers}</div>
                    <div className="mt-1 text-xs text-slate-400">Demo: {overview.metrics.demoUsers} · Haqiqiy: {overview.metrics.realUsers}</div>
                  </Card>
                  <Card className="p-5">
                    <div className="text-xs text-slate-500">Kutilayotgan moderatsiya</div>
                    <div className="mt-1.5 text-2xl font-semibold text-amber-700">
                      {overview.metrics.pendingVerifications + overview.metrics.pendingListings}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      Verifikatsiya: {overview.metrics.pendingVerifications} · E&apos;lonlar: {overview.metrics.pendingListings}
                    </div>
                  </Card>
                  <Card className="p-5">
                    <div className="text-xs text-slate-500">Yakunlangan aylanma</div>
                    <div className="mt-1.5 text-xl font-semibold text-teal-700">{formatUzs(overview.metrics.completedGrossUzs)}</div>
                    <div className="mt-1 text-xs text-slate-400">Komissiya: {formatUzs(overview.metrics.completedCommissionUzs)}</div>
                  </Card>
                  <Card className="p-5">
                    <div className="text-xs text-slate-500">Ochiq shikoyatlar</div>
                    <div className="mt-1.5 text-2xl font-semibold text-red-700">{overview.metrics.openReports}</div>
                    <div className="mt-1 text-xs text-slate-400">Sitterlar: {overview.metrics.sitterCount} · Egalar: {overview.metrics.ownerWithPetsCount}</div>
                  </Card>
                </div>

                <Card className="p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">So&apos;nggi ma&apos;muriy harakatlar</h2>
                    <Link href="/admin/audit" className="text-xs font-semibold text-teal-700 hover:underline">Barchasi →</Link>
                  </div>
                  {overview.recentAudits.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-slate-50 px-4 py-2.5 text-xs">
                      <span><strong>{a.actor.fullName}</strong> · <code className="text-teal-800">{a.action}</code> ({a.entityType})</span>
                      <span className="text-slate-400">{formatDateTimeUz(a.createdAt)}</span>
                    </div>
                  ))}
                </Card>
              </div>
            )}

            {/* USERS */}
            {section === "users" && (
              <div className="space-y-4">
                <Input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Ism, email yoki telefon bo'yicha qidirish..." className="max-w-sm" />
                {usersList.map((u) => (
                  <Card key={u.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{u.fullName}</span>
                        <Badge>{u.role}</Badge>
                        <Badge variant={u.status === "ACTIVE" ? "success" : "danger"}>{u.status}</Badge>
                        {u.isDemo && <Badge variant="demo">Demo</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {u.email || "—"} · {u.city} · Rejim: {u.activeMode || "OWNER"} · Hayvonlar: {u.counts.pets} · Bandlovlar: {u.counts.bookingsAsOwner + u.counts.bookingsAsSitter}
                      </p>
                    </div>
                    {u.id !== user?.id && (
                      <div className="flex flex-wrap gap-2">
                        {u.role === "USER" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const cap = u.capabilities?.find((c) => c.mode === "SITTER");
                              const enabled = !cap || cap.disabledAt === null;
                              void runAction(
                                () => apiFetch(`/api/admin/users/${u.id}/capability`, {
                                  method: "PATCH",
                                  body: JSON.stringify({ mode: "SITTER", enabled: !enabled, reason: enabled ? "Sitter rejimi cheklandi" : "Sitter rejimi tiklandi" }),
                                }),
                                enabled ? "Sitter imkoniyati cheklandi." : "Sitter imkoniyati yoqildi."
                              );
                            }}
                          >
                            {u.capabilities?.find((c) => c.mode === "SITTER")?.disabledAt ? "Sitterni yoqish" : "Sitterni cheklash"}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={u.status === "ACTIVE" ? "danger" : "primary"}
                          onClick={() =>
                            runAction(
                              () => apiFetch(`/api/admin/users/${u.id}/status`, {
                                method: "PATCH",
                                body: JSON.stringify({
                                  status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                                  reason: u.status === "ACTIVE" ? "Admin tomonidan cheklandi" : "Admin tomonidan tiklandi",
                                }),
                              }),
                              "Foydalanuvchi holati yangilandi."
                            )
                          }
                        >
                          {u.status === "ACTIVE" ? "Bloklash" : "Tiklash"}
                        </Button>
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            )}

            {/* VERIFICATIONS */}
            {section === "verifications" && (
              <div className="space-y-4">
                {verifications.map((v) => (
                  <Card key={v.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{v.sitterProfile.user.fullName}</span>
                        <Badge variant={v.status === "VERIFIED" ? "success" : "warning"}>
                          {VERIFICATION_STATUS_LABELS[v.status] || v.status}
                        </Badge>
                        {v.sitterProfile.user.isDemo && <Badge variant="demo">Demo</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Hujjat: {v.documentType || "—"} ({v.documentNumberMasked || "—"}) · F.I.Sh.: {v.legalFullName || "—"}
                      </p>
                      {v.documents.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {v.documents.map((d) => (
                            <a key={d.id} href={`/api/private-docs/${d.id}`} target="_blank" rel="noreferrer" className="text-xs font-medium text-teal-700 underline">
                              Yopiq hujjat: {d.originalFilename}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => runAction(() => apiFetch(`/api/admin/verifications/${v.id}/decision`, { method: "POST", body: JSON.stringify({ decision: "UNDER_REVIEW", notes: "Tekshiruv jarayonida" }) }), "Tekshiruvga o'tkazildi.")}>
                        Tekshiruvda
                      </Button>
                      <Button size="sm" onClick={() => runAction(() => apiFetch(`/api/admin/verifications/${v.id}/decision`, { method: "POST", body: JSON.stringify({ decision: "VERIFIED", notes: "Admin tomonidan tasdiqlandi" }) }), "Verifikatsiya tasdiqlandi.")}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Tasdiqlash
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => runAction(() => apiFetch(`/api/admin/verifications/${v.id}/decision`, { method: "POST", body: JSON.stringify({ decision: "RESUBMISSION_REQUIRED", notes: "Aniqroq hujjat yuklang" }) }), "Qayta topshirish so'raldi.")}>
                        Qayta so&apos;rash
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => runAction(() => apiFetch(`/api/admin/verifications/${v.id}/decision`, { method: "POST", body: JSON.stringify({ decision: "REJECTED", notes: "Talablarga mos emas" }) }), "Ariza rad etildi.")}>
                        Rad etish
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            {/* LISTINGS */}
            {section === "listings" && (
              <div className="space-y-4">
                {listings.map((l) => (
                  <Card key={l.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{l.title}</span>
                        <Badge variant={l.status === "PUBLISHED" ? "success" : "warning"}>{LISTING_STATUS_LABELS[l.status] || l.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Sitter: {l.sitterProfile.user.fullName} · {l.city}, {l.district} · {formatUzs(l.pricePerUnitUzs)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => runAction(() => apiFetch(`/api/admin/listings/${l.id}/moderate`, { method: "POST", body: JSON.stringify({ status: "PUBLISHED", reason: "Moderatsiyadan o'tdi" }) }), "E'lon chop etildi.")}>
                        Chop etish
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => runAction(() => apiFetch(`/api/admin/listings/${l.id}/moderate`, { method: "POST", body: JSON.stringify({ status: "HIDDEN", reason: "Vaqtincha yashirildi" }) }), "Yashirildi.")}>
                        Yashirish
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => runAction(() => apiFetch(`/api/admin/listings/${l.id}/moderate`, { method: "POST", body: JSON.stringify({ status: "REJECTED", reason: "Qoidalarga mos emas" }) }), "Rad etildi.")}>
                        Rad etish
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            {/* BOOKINGS */}
            {section === "bookings" && (
              <div className="space-y-4">
                {bookings.map((b) => (
                  <Card key={b.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{b.bookingNumber}</span>
                        <Badge variant={b.status === "CONFIRMED" || b.status === "COMPLETED" ? "success" : "warning"}>
                          {BOOKING_STATUS_LABELS[b.status] || b.status}
                        </Badge>
                        {b.contracts?.[0] && <Badge variant="info">{b.contracts[0].contractNumber}</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {b.listing.title} · Egasi: {b.owner.fullName} · Sitter: {b.sitter.fullName}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/bookings/${b.id}`}>
                        <Button size="sm" variant="outline">Tafsilotlar</Button>
                      </Link>
                      {b.contracts?.[0] && (
                        <Link href={`/contracts/${b.contracts[0].id}`}>
                          <Button size="sm" variant="secondary">Shartnoma</Button>
                        </Link>
                      )}
                      {b.status === "DISPUTED" && (
                        <Button size="sm" onClick={() => runAction(() => apiFetch(`/api/admin/bookings/${b.id}/action`, { method: "POST", body: JSON.stringify({ action: "RESOLVE_COMPLETE", note: "Nizo hal qilindi" }) }), "Nizo yopildi.")}>
                          Yakunlash
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}

            {/* PAYMENTS */}
            {section === "payments" && (
              <Card className="p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-teal-700" /> To&apos;lovlar va komissiyalar ({bookings.length})
                </h2>
                <div className="space-y-2.5">
                  {bookings.map((b) => (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-slate-200/80 p-3.5 text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">{b.bookingNumber}</span>{" "}
                        <Badge variant="default">{b.payment?.status || "—"}</Badge>{" "}
                        {b.isDemo && <Badge variant="demo">Demo</Badge>}
                        <div className="mt-1 text-slate-500">
                          {b.owner.fullName} → {b.sitter.fullName} · Ref: {b.payment?.externalReference || "—"}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-slate-900">{formatUzs(b.priceBreakdown?.totalPayableUzs || 0)}</div>
                        <div className="text-slate-400">
                          Komissiya: {formatUzs((b.priceBreakdown?.platformCommissionUzs || 0) + (b.priceBreakdown?.ownerServiceFeeUzs || 0))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* CONTRACTS */}
            {section === "contracts" && <AdminContractsLegalPanel mode="contracts" />}

            {/* LEGAL DOCUMENTS */}
            {section === "legal" && <AdminContractsLegalPanel mode="legal" />}

            {/* REVIEWS */}
            {section === "reviews" && (
              <div className="space-y-3">
                {reviews.map((r) => (
                  <Card key={r.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        {r.author.fullName} → {r.targetSitter.fullName} · ★ {r.rating}
                        <Badge variant={r.status === "VISIBLE" ? "success" : "warning"}>{r.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{r.comment}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => runAction(() => apiFetch(`/api/admin/reviews/${r.id}/moderate`, { method: "POST", body: JSON.stringify({ status: "VISIBLE", reason: "Ko'rsatildi" }) }), "Ko'rsatildi.")}>Ko&apos;rsatish</Button>
                      <Button size="sm" variant="danger" onClick={() => runAction(() => apiFetch(`/api/admin/reviews/${r.id}/moderate`, { method: "POST", body: JSON.stringify({ status: "HIDDEN", reason: "Yashirildi" }) }), "Yashirildi.")}>Yashirish</Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            {/* REPORTS + INCIDENTS */}
            {section === "reports" && (
              <div className="space-y-6">
                <Card className="p-6 space-y-3">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" /> Shikoyatlar ({reports.length})
                  </h2>
                  {reports.map((rep) => (
                    <div key={rep.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-slate-200 p-4 text-xs">
                      <div>
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          {rep.targetType} · {rep.reason}
                          <Badge variant={rep.status === "RESOLVED" ? "success" : "warning"}>{REPORT_STATUS_LABELS[rep.status] || rep.status}</Badge>
                        </div>
                        {rep.details && <p className="mt-1 text-slate-600">{rep.details}</p>}
                        <div className="mt-1 text-slate-400">Yubordi: {rep.reporter.fullName}</div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => runAction(() => apiFetch(`/api/admin/reports/${rep.id}`, { method: "PATCH", body: JSON.stringify({ status: "RESOLVED", resolutionNote: "Ko'rib chiqildi" }) }), "Shikoyat hal qilindi.")}>Hal qilindi</Button>
                        <Button size="sm" variant="outline" onClick={() => runAction(() => apiFetch(`/api/admin/reports/${rep.id}`, { method: "PATCH", body: JSON.stringify({ status: "DISMISSED", resolutionNote: "Asossiz deb topildi" }) }), "Rad etildi.")}>Rad etish</Button>
                      </div>
                    </div>
                  ))}
                </Card>

                <AdminIncidentsPanel />
              </div>
            )}

            {/* PRIVACY & NOTIFICATIONS */}
            {section === "notifications" && <AdminPrivacyPanel />}

            {/* SETTINGS */}
            {section === "settings" && (
              <div className="grid gap-6 md:grid-cols-2">
                <Card className="p-6 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900">Komissiya stavkalari (bps)</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">Egasi xizmat haqi (bps)</label>
                      <Input type="number" value={ownerFeeBps} onChange={(e) => setOwnerFeeBps(e.target.value)} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">Sitter komissiyasi (bps)</label>
                      <Input type="number" value={sitterCommBps} onChange={(e) => setSitterCommBps(e.target.value)} />
                    </div>
                  </div>
                  <Input value={commNotes} onChange={(e) => setCommNotes(e.target.value)} placeholder="Izoh" />
                  <Button
                    size="sm"
                    onClick={() =>
                      runAction(
                        () => apiFetch("/api/admin/settings/commission", {
                          method: "PUT",
                          body: JSON.stringify({ ownerFeeBps: Number(ownerFeeBps), sitterCommissionBps: Number(sitterCommBps), notes: commNotes }),
                        }),
                        "Komissiya sozlamalari yangilandi."
                      )
                    }
                  >
                    Saqlash
                  </Button>
                </Card>

                <Card className="p-6 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900">Xizmat kategoriyalari</h2>
                  <div className="space-y-2 text-xs">
                    {categories.map((c) => (
                      <div key={c.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                        <span><strong>{c.nameUz}</strong> ({c.slug})</span>
                        <Badge variant={c.isActive ? "success" : "default"}>{c.isActive ? "Faol" : "Nofaol"}</Badge>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input value={newCatSlug} onChange={(e) => setNewCatSlug(e.target.value)} placeholder="slug" />
                    <Input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="Nomi" />
                    <Button
                      size="sm"
                      onClick={() =>
                        runAction(
                          async () => {
                            await apiFetch("/api/admin/settings/categories", {
                              method: "POST",
                              body: JSON.stringify({ slug: newCatSlug, nameUz: newCatName }),
                            });
                            setNewCatSlug("");
                            setNewCatName("");
                          },
                          "Kategoriya qo'shildi."
                        )
                      }
                    >
                      Qo&apos;shish
                    </Button>
                  </div>
                </Card>
              </div>
            )}

            {/* AUDIT */}
            {section === "audit" && (
              <Card className="p-6">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4">Vaqt</th>
                        <th className="py-2 pr-4">Ijrochi</th>
                        <th className="py-2 pr-4">Rol</th>
                        <th className="py-2 pr-4">Harakat</th>
                        <th className="py-2">Ob&apos;ekt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="border-b border-slate-100">
                          <td className="py-2.5 pr-4 text-slate-500">{formatDateTimeUz(log.createdAt)}</td>
                          <td className="py-2.5 pr-4 font-medium text-slate-900">{log.actor.fullName}</td>
                          <td className="py-2.5 pr-4">{log.actorRole}</td>
                          <td className="py-2.5 pr-4 font-mono text-teal-800">{log.action}</td>
                          <td className="py-2.5 text-slate-600">{log.entityType} ({log.entityId})</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
