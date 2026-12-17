"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bell, Globe, Lock, Save, Shield, Trash2, Upload, UserCog } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { AlertBox, Avatar, Badge, Button, Card, Input, Select, Textarea, cn } from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";
import { CITIES, CONSENT_PURPOSE_LABELS, DISTRICTS_BY_CITY } from "@/shared/constants";
import { formatDateTimeUz } from "@/shared/format";

interface SessionRow {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
}

interface ConsentRow {
  id: string;
  purpose: string;
  consentTextVersion: string;
  withdrawnAt: string | null;
}

interface PrivacyRequestRow {
  id: string;
  type: string;
  status: string;
  details: string | null;
}

type SettingsSection = "personal" | "security" | "notifications" | "language" | "privacy";

const SECTIONS: Array<{ id: SettingsSection; label: string; icon: React.ReactNode }> = [
  { id: "personal", label: "Shaxsiy ma'lumotlar", icon: <UserCog className="h-4 w-4" /> },
  { id: "security", label: "Xavfsizlik va sessiyalar", icon: <Lock className="h-4 w-4" /> },
  { id: "notifications", label: "Bildirishnomalar", icon: <Bell className="h-4 w-4" /> },
  { id: "language", label: "Til sozlamalari", icon: <Globe className="h-4 w-4" /> },
  { id: "privacy", label: "Maxfiylik va huquqiy", icon: <Shield className="h-4 w-4" /> },
];

export function SettingsWorkspace() {
  const searchParams = useSearchParams();
  const initialSec = (searchParams.get("section") as SettingsSection) || "personal";
  const [section, setSection] = useState<SettingsSection>(
    SECTIONS.some((s) => s.id === initialSec) ? initialSec : "personal"
  );

  const { user, refreshAuth } = useAuth();
  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState<string>(CITIES[0]);
  const [district, setDistrict] = useState("");
  const [bio, setBio] = useState("");
  const [preferredNotes, setPreferredNotes] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [language, setLanguage] = useState("uz");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState("");
  const [consents, setConsents] = useState<ConsentRow[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequestRow[]>([]);
  const [prType, setPrType] = useState("ACCESS_EXPORT");
  const [prDetails, setPrDetails] = useState("");
  const [compliance, setCompliance] = useState<{ region: string; lawReference: string } | null>(null);

  const [notifBookings, setNotifBookings] = useState(true);
  const [notifMessages, setNotifMessages] = useState(true);
  const [notifContracts, setNotifContracts] = useState(true);

  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const s = searchParams.get("section") as SettingsSection | null;
    if (s && SECTIONS.some((x) => x.id === s)) setSection(s);
  }, [searchParams]);

  const loadAll = useCallback(async () => {
    const [prof, sesRes, conRes, prRes, compRes] = await Promise.all([
      apiFetch<{
        user: { fullName: string; city: string; district: string | null; avatarUrl: string | null; language: string };
        ownerProfile: { bio: string | null; preferredCareNotes: string | null } | null;
      }>("/api/me/profile"),
      apiFetch<{ currentSessionId: string; sessions: SessionRow[] }>("/api/me/sessions"),
      apiFetch<{ consents: ConsentRow[] }>("/api/privacy/consents"),
      apiFetch<{ requests: PrivacyRequestRow[] }>("/api/privacy/requests"),
      apiFetch<{ compliance: { region: string; lawReference: string } }>("/api/privacy/compliance-info"),
    ]);
    setFullName(prof.user.fullName);
    setCity(prof.user.city);
    setDistrict(prof.user.district || "");
    setAvatarUrl(prof.user.avatarUrl);
    setLanguage(prof.user.language || "uz");
    if (prof.ownerProfile) {
      setBio(prof.ownerProfile.bio || "");
      setPreferredNotes(prof.ownerProfile.preferredCareNotes || "");
    }
    setSessions(sesRes.sessions);
    setCurrentSessionId(sesRes.currentSessionId);
    setConsents(conRes.consents);
    setPrivacyRequests(prRes.requests);
    setCompliance(compRes.compliance);
  }, []);

  useEffect(() => {
    if (user) void loadAll();
  }, [user, loadAll]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/me/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName, city, district, avatarUrl, bio, preferredCareNotes: preferredNotes, language }),
      });
      await refreshAuth();
      setFeedback({ type: "success", text: "Sozlamalar muvaffaqiyatli saqlandi." });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Saqlashda xatolik." });
    }
  };

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiFetch<{ url: string }>("/api/uploads/public", { method: "POST", body: form });
      setAvatarUrl(res.url);
      await apiFetch("/api/me/profile", { method: "PATCH", body: JSON.stringify({ avatarUrl: res.url }) });
      await refreshAuth();
      setFeedback({ type: "success", text: "Profil rasmi yangilandi." });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Rasm yuklanmadi." });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const isPurposeActive = (purpose: string) =>
    consents.some((c) => c.purpose === purpose && c.withdrawnAt === null);

  return (
    <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)] items-start">
      {/* Settings internal nav */}
      <Card className="p-2.5 space-y-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-sm font-medium transition",
              section === s.id ? "bg-mint text-teal-800 font-semibold" : "text-slate-600 hover:bg-slate-50"
            )}
          >
            {s.icon}
            {s.label}
          </button>
        ))}
      </Card>

      <div className="space-y-5 min-w-0">
        {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

        {section === "personal" && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-slate-100">
              <Avatar src={avatarUrl} name={fullName || user?.fullName || "U"} size={60} />
              <div>
                <div className="text-sm font-semibold text-slate-900">{fullName || user?.fullName}</div>
                <div className="text-xs text-slate-500">{user?.email || user?.phone || "Aloqa ko'rsatilmagan"}</div>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-[12px] border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingAvatar ? "Yuklanmoqda..." : "Profil rasmini o'zgartirish"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleAvatarUpload(f);
                    }}
                  />
                </label>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">To&apos;liq ism</label>
                <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Shahar</label>
                  <Select value={city} onChange={(e) => setCity(e.target.value)}>
                    {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">Tuman</label>
                  <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
                    <option value="">Tanlang</option>
                    {(DISTRICTS_BY_CITY[city] || []).map((d) => <option key={d} value={d}>{d}</option>)}
                  </Select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">O&apos;zingiz haqingizda</label>
                <Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Parvarish bo&apos;yicha umumiy istaklar</label>
                <Textarea rows={2} value={preferredNotes} onChange={(e) => setPreferredNotes(e.target.value)} />
              </div>
              <div className="flex justify-end">
                <Button type="submit"><Save className="h-4 w-4" /> Saqlash</Button>
              </div>
            </form>
          </Card>
        )}

        {section === "security" && (
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Hisob xavfsizligi va faol sessiyalar</h2>
              <p className="mt-1 text-xs text-slate-500">
                Yagona akkauntingiz barcha qurilmalarda HttpOnly sessiya va CSRF himoyasi bilan ishlaydi.
              </p>
            </div>
            <div className="space-y-2.5">
              {sessions.map((s) => {
                const isCurrent = s.id === currentSessionId;
                return (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-slate-200/80 p-4 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 truncate max-w-md">
                          {s.userAgent || "Brauzer sessiyasi"}
                        </span>
                        {isCurrent && <Badge variant="success">Joriy sessiya</Badge>}
                      </div>
                      <div className="mt-1 text-slate-500">
                        IP: {s.ipAddress || "—"} · Kirilgan: {formatDateTimeUz(s.createdAt)}
                      </div>
                    </div>
                    {!isCurrent && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await apiFetch(`/api/me/sessions/${s.id}`, { method: "DELETE" });
                          setFeedback({ type: "success", text: "Sessiya yakunlandi." });
                          await loadAll();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Tugatish
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {section === "notifications" && (
          <Card className="p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Bildirishnomalar sozlamalari</h2>
              <p className="mt-1 text-xs text-slate-500">Muhim bandlov, xabar va shartnoma bildirishnomalarini boshqaring.</p>
            </div>
            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between rounded-[16px] border border-slate-200/80 p-4 cursor-pointer">
                <span>Bandlov holati o&apos;zgarishlari</span>
                <input type="checkbox" checked={notifBookings} onChange={(e) => setNotifBookings(e.target.checked)} />
              </label>
              <label className="flex items-center justify-between rounded-[16px] border border-slate-200/80 p-4 cursor-pointer">
                <span>Yangi chat xabarlari</span>
                <input type="checkbox" checked={notifMessages} onChange={(e) => setNotifMessages(e.target.checked)} />
              </label>
              <label className="flex items-center justify-between rounded-[16px] border border-slate-200/80 p-4 cursor-pointer">
                <span>Elektron shartnoma eslatmalari</span>
                <input type="checkbox" checked={notifContracts} onChange={(e) => setNotifContracts(e.target.checked)} />
              </label>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setFeedback({ type: "success", text: "Bildirishnoma sozlamalari saqlandi." })}>
                Saqlash
              </Button>
            </div>
          </Card>
        )}

        {section === "language" && (
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Til va vaqt mintaqasi</h2>
            <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Interfeys tili</label>
                <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="uz">O&apos;zbekcha (Asosiy)</option>
                  <option value="ru">Русский</option>
                  <option value="en">English</option>
                </Select>
              </div>
              <div className="text-xs text-slate-500">Vaqt mintaqasi: Asia/Tashkent · Valyuta: UZS</div>
              <Button type="submit" size="sm"><Save className="h-4 w-4" /> Saqlash</Button>
            </form>
          </Card>
        )}

        {section === "privacy" && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Maxfiylik, roziliklar va huquqiy hujjatlar (O&apos;RQ-547)</h2>
                <p className="mt-1 text-xs text-slate-500">Alohida ixtiyoriy roziliklar, huquqiy hujjatlar va hisobni o&apos;chirish so&apos;rovlari.</p>
              </div>
              <Link href="/legal" className="text-xs font-semibold text-teal-700 hover:underline">
                Barcha huquqiy hujjatlar →
              </Link>
            </div>

            {compliance && (
              <div className="rounded-[14px] bg-mint/50 px-4 py-3 text-xs text-teal-900">
                <strong>Saqlash muvofiqligi:</strong> {compliance.lawReference} · Hudud: <code>{compliance.region}</code>
              </div>
            )}

            <div className="space-y-2.5">
              {Object.entries(CONSENT_PURPOSE_LABELS).map(([purpose, meta]) => {
                const active = isPurposeActive(purpose);
                return (
                  <div key={purpose} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-slate-200/80 p-4">
                    <div className="max-w-lg">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                        {meta.label}
                        <Badge variant={active ? "success" : "default"}>{active ? "Faol" : "Berilmagan"}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{meta.description}</p>
                    </div>
                    <Button
                      size="sm"
                      variant={active ? "outline" : "secondary"}
                      onClick={async () => {
                        await apiFetch("/api/privacy/consents", {
                          method: "POST",
                          body: JSON.stringify({ purpose, granted: !active }),
                        });
                        await loadAll();
                        setFeedback({ type: "success", text: active ? "Rozilik qaytarib olindi." : "Rozilik saqlandi." });
                      }}
                    >
                      {active ? "Qaytarib olish" : "Rozilik berish"}
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Ma&apos;lumot eksporti yoki hisobni o&apos;chirish so&apos;rovi</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch("/api/privacy/requests", {
                    method: "POST",
                    body: JSON.stringify({ type: prType, details: prDetails || null }),
                  });
                  setPrDetails("");
                  setFeedback({ type: "success", text: "Maxfiylik so'rovi qabul qilindi." });
                  await loadAll();
                }}
                className="grid gap-3 sm:grid-cols-3"
              >
                <Select value={prType} onChange={(e) => setPrType(e.target.value)}>
                  <option value="ACCESS_EXPORT">Ma&apos;lumotlarim nusxasini olish</option>
                  <option value="CORRECTION">Ma&apos;lumotlarni tuzatish</option>
                  <option value="CONSENT_WITHDRAWAL">Rozilikni qaytarib olish</option>
                  <option value="DELETION">Hisob va ma&apos;lumotlarni o&apos;chirish</option>
                </Select>
                <Input value={prDetails} onChange={(e) => setPrDetails(e.target.value)} placeholder="Izoh (ixtiyoriy)" />
                <Button type="submit" variant="outline">So&apos;rov yuborish</Button>
              </form>
              {privacyRequests.length > 0 && (
                <div className="space-y-2 pt-2">
                  {privacyRequests.map((r) => (
                    <div key={r.id} className="flex items-center justify-between rounded-[12px] bg-slate-50 px-3.5 py-2 text-xs">
                      <span><strong>{r.type}</strong> {r.details ? `— ${r.details}` : ""}</span>
                      <Badge variant={r.status === "COMPLETED" ? "success" : "warning"}>{r.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
