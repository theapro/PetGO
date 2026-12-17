"use client";

import React from "react";
import { useParams, useRouter } from "next/navigation";
import { AdminSectionView, type AdminSectionKey } from "@/components/admin/admin-section-view";

const VALID_SECTIONS: AdminSectionKey[] = [
  "overview",
  "users",
  "verifications",
  "listings",
  "bookings",
  "contracts",
  "payments",
  "reviews",
  "reports",
  "legal",
  "notifications",
  "settings",
  "audit",
];

export default function AdminDynamicSectionPage() {
  const params = useParams<{ section: string }>();
  const router = useRouter();
  const raw = params.section as AdminSectionKey;

  if (!VALID_SECTIONS.includes(raw)) {
    router.replace("/admin");
    return null;
  }

  return <AdminSectionView section={raw} />;
}
