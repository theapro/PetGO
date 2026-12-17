"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SitterServicesView } from "@/components/dashboard/sitter-views";

export default function SitterServicesPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Xizmatlarim"
      description="Pet-sitting e'lonlaringizni yaratish, tahrirlash, to'xtatish va boshqarish."
    >
      <SitterServicesView />
    </DashboardLayout>
  );
}
