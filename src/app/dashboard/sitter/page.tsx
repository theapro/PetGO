"use client";

import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SitterOverviewView } from "@/components/dashboard/sitter-views";
import { Button } from "@/components/ui/primitives";

export default function SitterOverviewPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Sitter umumiy ko'rinish"
      description="Faol xizmatlaringiz, yangi buyurtmalar, taqvim, daromadlar va verifikatsiya holati."
      breadcrumbs={[{ label: "Pet-sitter" }, { label: "Umumiy" }]}
      actions={
        <Link href="/dashboard/sitter/services">
          <Button size="sm"><Plus className="h-4 w-4" /> Xizmat e&apos;lonlari</Button>
        </Link>
      }
    >
      <SitterOverviewView />
    </DashboardLayout>
  );
}
