"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SafetyWorkspace } from "@/components/workspace/safety-workspace";

export default function OwnerSafetyPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Xavfsizlik"
      description="Favqulodda aloqa shaxslari, bloklangan foydalanuvchilar va hodisalar tarixi."
    >
      <SafetyWorkspace />
    </DashboardLayout>
  );
}
