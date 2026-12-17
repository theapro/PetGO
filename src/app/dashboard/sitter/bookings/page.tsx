"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SitterBookingsView } from "@/components/dashboard/sitter-views";

export default function SitterBookingsPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Buyurtmalar"
      description="Kiruvchi bandlov so'rovlari, tasdiqlangan va yakunlangan parvarish xizmatlari."
    >
      <SitterBookingsView />
    </DashboardLayout>
  );
}
