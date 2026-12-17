"use client";

import React, { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { MessagesWorkspace } from "@/components/workspace/messages-workspace";
import { Skeleton } from "@/components/ui/primitives";

export default function SitterMessagesPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Xabarlar"
      description="Uy hayvonlari egalari bilan barcha chat yozishmalari."
    >
      <Suspense fallback={<Skeleton className="h-96" />}>
        <MessagesWorkspace />
      </Suspense>
    </DashboardLayout>
  );
}
