"use client";

import React, { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SettingsWorkspace } from "@/components/workspace/settings-workspace";
import { Skeleton } from "@/components/ui/primitives";

export default function SettingsPage() {
  return (
    <DashboardLayout
      title="Sozlamalar"
      description="Shaxsiy ma'lumotlar, faol sessiyalar, bildirishnomalar, til va maxfiylik (O'RQ-547)."
    >
      <Suspense fallback={<Skeleton className="h-64" />}>
        <SettingsWorkspace />
      </Suspense>
    </DashboardLayout>
  );
}
