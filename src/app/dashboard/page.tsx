"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { Skeleton } from "@/components/ui/primitives";

function DashboardRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      router.replace("/admin");
      return;
    }

    const tab = searchParams.get("tab");
    if (user.activeMode === "SITTER") {
      const sitterMap: Record<string, string> = {
        bookings: "/dashboard/sitter/bookings",
        listings: "/dashboard/sitter/services",
        services: "/dashboard/sitter/services",
        calendar: "/dashboard/sitter/calendar",
        verification: "/dashboard/sitter/verification",
        earnings: "/dashboard/sitter/earnings",
        profile: "/dashboard/sitter/profile",
        sitter: "/dashboard/sitter/verification",
      };
      router.replace(tab && sitterMap[tab] ? sitterMap[tab] : "/dashboard/sitter");
    } else {
      const ownerMap: Record<string, string> = {
        pets: "/dashboard/owner/pets",
        bookings: "/dashboard/owner/bookings",
        favorites: "/dashboard/owner/favorites",
        contracts: "/dashboard/owner/contracts",
        payments: "/dashboard/owner/payments",
      };
      router.replace(tab && ownerMap[tab] ? ownerMap[tab] : "/dashboard/owner");
    }
  }, [loading, user, searchParams, router]);

  return (
    <div className="mx-auto max-w-[1160px] w-full p-8 space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-44 w-full" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-8"><Skeleton className="h-40 w-full" /></div>}>
      <DashboardRedirect />
    </Suspense>
  );
}
