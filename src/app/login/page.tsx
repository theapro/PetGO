"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dog, HeartHandshake, Lock, Sparkles, UserCheck } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { AlertBox, Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { ApiClientError, apiFetch, setCsrfToken } from "@/lib/api";
import { CITIES } from "@/shared/constants";

export default function LoginPage() {
  const router = useRouter();
  const { demoMode, loginDemo, refreshAuth } = useAuth();
  const [chooserOpen, setChooserOpen] = useState(false);
  const [busyRole, setBusyRole] = useState<"owner" | "sitter" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState<string>(CITIES[0]);
  const [consentCore, setConsentCore] = useState(false);
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleDemoSelect = async (role: "owner" | "sitter") => {
    setError(null);
    setBusyRole(role);
    try {
      await loginDemo(role);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo kirishda xatolik yuz berdi.");
    } finally {
      setBusyRole(null);
    }
  };

  const handleNormalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (authTab === "login") {
        const res = await apiFetch<{ csrfToken: string }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ identifier, password }),
        });
        setCsrfToken(res.csrfToken);
      } else {
        if (!consentCore) {
          setError("Ro'yxatdan o'tish uchun shaxsga doir ma'lumotlarni qayta ishlashga rozilik belgilashingiz kerak.");
          setSubmitting(false);
          return;
        }
        const res = await apiFetch<{ csrfToken: string }>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            fullName,
            email,
            phone,
            password,
            city,
            consents: {
              PERSONAL_DATA_CORE: consentCore,
              MARKETING_UPDATES: consentMarketing,
            },
          }),
        });
        setCsrfToken(res.csrfToken);
      }
      await refreshAuth();
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Kirish amalga oshmadi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 text-center">
        <Badge variant="info">PetGO — O&apos;zbekiston pet-sitting platformasi</Badge>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
          Platformaga kirish
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Taqdimot va sinov uchun login/parol kiritmasdan darhol demo akkaunt orqali kiring.
        </p>
      </div>

      {error && (
        <div className="mb-6">
          <AlertBox variant="error" title="Xatolik">
            {error}
          </AlertBox>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Prominent Demo Access Card */}
        <Card className="border-2 border-teal-600/30 bg-white p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Badge variant="demo">Tavsiya etiladi • Tezkor ko&apos;rib chiqish</Badge>
              <h2 className="mt-3 text-xl font-bold text-slate-900">
                Bir bosishda demo rejimiga kiring
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Haqiqiy ma&apos;lumotlar bazasida saqlangan demo akkauntga avtomatik ulanadi.
                Sessiya sahifani yangilaganda ham saqlanib qoladi.
              </p>
            </div>
            <Sparkles className="h-7 w-7 shrink-0 text-amber-500" />
          </div>

          {!demoMode ? (
            <div className="mt-6">
              <AlertBox variant="warning" title="Demo rejimi o'chirilgan">
                Serverda <code>DEMO_MODE=false</code> sozlangan. Oddiy kirish formasidan foydalaning.
              </AlertBox>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <Button
                type="button"
                variant="amber"
                size="lg"
                className="w-full"
                onClick={() => setChooserOpen(true)}
                data-testid="enter-demo-btn"
              >
                <Sparkles className="h-5 w-5" />
                Demo sifatida kirish
              </Button>

              <div
                className={`grid gap-3 pt-2 sm:grid-cols-2 transition-all ${
                  chooserOpen ? "ring-2 ring-amber-400/70 rounded-xl p-3 bg-amber-50/40" : ""
                }`}
              >
                <button
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => handleDemoSelect("owner")}
                  data-testid="demo-owner-btn"
                  className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-teal-600 hover:shadow-sm disabled:opacity-60"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                      <Dog className="h-5 w-5" />
                    </span>
                    <Badge variant="default">Demo egasi</Badge>
                  </div>
                  <div className="mt-3 font-semibold text-slate-900">
                    {busyRole === "owner" ? "Kirilmoqda..." : "Pet egasi sifatida"}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Aziza Karimova • Rex va Momiq profili, sitter qidirish, bandlov va sharh qoldirish.
                  </p>
                </button>

                <button
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => handleDemoSelect("sitter")}
                  data-testid="demo-sitter-btn"
                  className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-teal-600 hover:shadow-sm disabled:opacity-60"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
                      <HeartHandshake className="h-5 w-5" />
                    </span>
                    <Badge variant="success">Tasdiqlangan sitter</Badge>
                  </div>
                  <div className="mt-3 font-semibold text-slate-900">
                    {busyRole === "sitter" ? "Kirilmoqda..." : "Pet-sitter sifatida"}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Sardor Rahimov • E&apos;lonlar, bandlov so&apos;rovlari, kalendar va demo daromad.
                  </p>
                </button>
              </div>

              <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 flex items-center justify-between">
                <span>Administrator panelini ko&apos;rmoqchimisiz?</span>
                <Link href="/admin/login" className="font-semibold text-teal-700 hover:underline">
                  Admin kirish sahifasi →
                </Link>
              </div>
            </div>
          )}
        </Card>

        {/* Standard Auth Form */}
        <Card className="p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-slate-900">
            <Lock className="h-4 w-4 text-teal-700" />
            <h2 className="text-lg font-semibold">Oddiy kirish / Ro&apos;yxatdan o&apos;tish</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Doimiy foydalanuvchilar uchun email yoki telefon orqali kirish.
          </p>

          <div className="mt-4 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm">
            <button
              type="button"
              onClick={() => setAuthTab("login")}
              className={`rounded-md py-1.5 font-medium ${
                authTab === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Kirish
            </button>
            <button
              type="button"
              onClick={() => setAuthTab("register")}
              className={`rounded-md py-1.5 font-medium ${
                authTab === "register" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Ro&apos;yxatdan o&apos;tish
            </button>
          </div>

          <form onSubmit={handleNormalSubmit} className="mt-4 space-y-3">
            {authTab === "register" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">To&apos;liq ism</label>
                  <Input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Masalan: Dilnoza Alimova"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.uz"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Telefon</label>
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+998901234567"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Shahar</label>
                  <Select value={city} onChange={(e) => setCity(e.target.value)}>
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
              </>
            )}

            {authTab === "login" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Email yoki telefon
                </label>
                <Input
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="+99890... yoki email"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Parol</label>
              <Input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kamida 8 ta belgi"
              />
            </div>

            {authTab === "register" && (
              <div className="space-y-2 rounded-[16px] bg-slate-50 p-3.5 text-xs text-slate-700">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentCore}
                    onChange={(e) => setConsentCore(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <Link href="/legal/personal_data_consent" className="font-semibold text-teal-700 underline">
                      Shaxsga doir ma&apos;lumotlarni qayta ishlashga
                    </Link>{" "}
                    (O&apos;RQ-547) va{" "}
                    <Link href="/terms" className="font-semibold text-teal-700 underline">
                      Foydalanish shartlariga
                    </Link>{" "}
                    roziman (majburiy).
                  </span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer text-slate-500">
                  <input
                    type="checkbox"
                    checked={consentMarketing}
                    onChange={(e) => setConsentMarketing(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>Yangiliklar va foydali takliflar olishga roziman (ixtiyoriy).</span>
                </label>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              <UserCheck className="h-4 w-4" />
              {submitting
                ? "Bajarilmoqda..."
                : authTab === "login"
                ? "Tizimga kirish"
                : "Hisob yaratish"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
