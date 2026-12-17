"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth-provider";

export function DemoBanner() {
  const router = useRouter();
  const { user, logout } = useAuth();

  if (!user || !user.isDemo) return null;

  const roleText =
    user.role === "SUPER_ADMIN" || user.role === "ADMIN" || user.role === "MODERATOR"
      ? "Administrator"
      : user.activeMode === "SITTER"
      ? "Pet-sitter"
      : "Pet egasi";

  const handleExit = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="bg-butter-soft/80 text-amber-900">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 text-[12px] sm:px-6 lg:px-8">
        <p className="flex items-center gap-2 text-amber-800/90">
          <span className="rounded-full bg-butter px-2 py-0.5 text-[11px] font-semibold text-amber-800">Demo</span>
          <span>
            {user.fullName} · {roleText}. Haqiqiy pul yechilmaydi.
          </span>
        </p>
        <div className="flex items-center gap-4">
          {user.role === "USER" && (
            <Link
              href="/login"
              className="inline-flex items-center gap-1 font-medium text-amber-800 transition hover:text-amber-950"
            >
              <RefreshCw className="h-3 w-3" />
              Boshqa demo rol
            </Link>
          )}
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1 font-medium text-amber-800 transition hover:text-red-700"
          >
            <LogOut className="h-3 w-3" />
            Demo&apos;dan chiqish
          </button>
        </div>
      </div>
    </div>
  );
}
