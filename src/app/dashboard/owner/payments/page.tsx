"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { OwnerPaymentsView } from "@/components/dashboard/owner-views";

export default function OwnerPaymentsPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="To'lovlar va tranzaksiyalar"
      description="Barcha buyurtmalar bo'yicha to'lov holati, xizmat haqi va tranzaksiyalar tarixi."
    >
      <OwnerPaymentsView />
    </DashboardLayout>
  );
}
