"use client";

import React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { OwnerOverviewView } from "@/components/dashboard/owner-views";
import { Button } from "@/components/ui/primitives";

export default function OwnerOverviewPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Umumiy ko'rinish"
      description="Faol buyurtmalaringiz, uy hayvonlaringiz, kutilayotgan shartnomalar va so'nggi xabarlar."
      breadcrumbs={[{ label: "Pet egasi" }, { label: "Umumiy" }]}
      actions={
        <>
          <Link href="/search">
            <Button size="sm"><Search className="h-4 w-4" /> Sitter topish</Button>
          </Link>
          <Link href="/requests">
            <Button size="sm" variant="outline">So&apos;rov joylash</Button>
          </Link>
        </>
      }
    >
      <OwnerOverviewView />
    </DashboardLayout>
  );
}
