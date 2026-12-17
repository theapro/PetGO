"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SafetyWorkspace } from "@/components/workspace/safety-workspace";

export default function SitterSafetyPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Xavfsizlik"
      description="Favqulodda aloqa shaxslari, hodisalar tarixi va bloklangan foydalanuvchilar."
    >
      <SafetyWorkspace />
    </DashboardLayout>
  );
}
