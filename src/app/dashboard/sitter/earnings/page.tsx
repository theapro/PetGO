"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SitterEarningsView } from "@/components/dashboard/sitter-views";

export default function SitterEarningsPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Daromadlar"
      description="Yakunlangan va kutilayotgan daromadlaringiz, komissiya va tranzaksiyalar tarixi."
    >
      <SitterEarningsView />
    </DashboardLayout>
  );
}
