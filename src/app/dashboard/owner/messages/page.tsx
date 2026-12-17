"use client";

import React, { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { MessagesWorkspace } from "@/components/workspace/messages-workspace";
import { Skeleton } from "@/components/ui/primitives";

export default function OwnerMessagesPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Xabarlar"
      description="Pet-sitterlar bilan barcha muloqot va bandlov chatlari."
    >
      <Suspense fallback={<Skeleton className="h-96" />}>
        <MessagesWorkspace />
      </Suspense>
    </DashboardLayout>
  );
}
