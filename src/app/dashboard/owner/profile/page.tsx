"use client";

import React, { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SettingsWorkspace } from "@/components/workspace/settings-workspace";
import { Skeleton } from "@/components/ui/primitives";

export default function OwnerProfilePage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Mening profilim"
      description="Shaxsiy ma'lumotlaringiz, profil rasmingiz va umumiy parvarish istaklaringiz."
    >
      <Suspense fallback={<Skeleton className="h-64" />}>
        <SettingsWorkspace />
      </Suspense>
    </DashboardLayout>
  );
}
