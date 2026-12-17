"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { OwnerPetsView } from "@/components/dashboard/owner-views";

export default function OwnerPetsPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Mening hayvonlarim"
      description="Uy hayvonlaringiz profili, tibbiy ma'lumotlari, allergiyalari va parvarish ko'rsatmalari."
    >
      <OwnerPetsView />
    </DashboardLayout>
  );
}
