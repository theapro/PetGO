"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { AlertBox, Badge, Button, Card, Input } from "@/components/ui/primitives";
import { ApiClientError, apiFetch, setCsrfToken } from "@/lib/api";

export default function AdminLoginPage() {
  const router = useRouter();
  const { demoMode, loginAdminDemo, refreshAuth } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdminDemo = async () => {
    setError(null);
    setBusy(true);
    try {
      await loginAdminDemo();
      router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin demo kirishda xatolik.");
    } finally {
      setBusy(false);
    }
  };

  const handleStandardAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ user: { role: string }; csrfToken: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      setCsrfToken(res.csrfToken);
      await refreshAuth();
      if (!["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(res.user.role)) {
        setError("Bu akkauntda administrator ruxsati mavjud emas.");
        return;
      }
      router.push("/admin");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Kirish amalga oshmadi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="mb-6 text-center">
        <Badge variant="info">Himoyalangan boshqaruv hududi</Badge>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">PetGO Admin Panelga kirish</h1>
        <p className="mt-1 text-sm text-slate-600">
          Administrator va moderatorlar uchun alohida kirish nuqtasi.
        </p>
      </div>

      {error && (
        <div className="mb-4">
          <AlertBox variant="error">{error}</AlertBox>
        </div>
      )}

      <Card className="p-6 space-y-6">
        {demoMode ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <ShieldCheck className="h-5 w-5 text-teal-700" />
                Admin demo kirish
              </div>
              <Badge variant="demo">SUPER_ADMIN (Demo)</Badge>
            </div>
            <p className="text-xs text-slate-600">
              Bazadagi haqiqiy demo administrator (Kamola Nazarova) sifatida server sessiyasini
              boshlaydi.
            </p>
            <Button
              variant="amber"
              className="w-full"
              disabled={busy}
              onClick={handleAdminDemo}
              data-testid="admin-demo-btn"
            >
              <Sparkles className="h-4 w-4" />
              {busy ? "Kirilmoqda..." : "Admin demo"}
            </Button>
          </div>
        ) : (
          <AlertBox variant="warning">
            Serverda <code>DEMO_MODE=false</code>. Admin demo kirish o&apos;chirilgan.
          </AlertBox>
        )}

        <form onSubmit={handleStandardAdminLogin} className="space-y-3 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Lock className="h-4 w-4 text-slate-500" />
            Oddiy administrator kirishi
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
            <Input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="admin@petgo.uz"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Parol</label>
            <Input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" className="w-full" disabled={busy}>
            Admin sifatida kirish
          </Button>
        </form>

        <div className="text-center text-xs text-slate-500">
          <Link href="/login" className="text-teal-700 hover:underline">
            ← Foydalanuvchi kirish sahifasiga qaytish
          </Link>
        </div>
      </Card>
    </div>
  );
}
