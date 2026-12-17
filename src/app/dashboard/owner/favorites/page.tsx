"use client";

import React from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { OwnerFavoritesView } from "@/components/dashboard/owner-views";
import { Button } from "@/components/ui/primitives";

export default function OwnerFavoritesPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Sevimli sitterlar"
      description="Saqlab qo'ygan ishonchli pet-sitterlaringiz ro'yxati."
      actions={<Link href="/search"><Button size="sm" variant="outline">Sitter qidirish</Button></Link>}
    >
      <OwnerFavoritesView />
    </DashboardLayout>
  );
}
