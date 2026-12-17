"use client";

import React, { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { MessagesWorkspace } from "@/components/workspace/messages-workspace";
import { Skeleton } from "@/components/ui/primitives";

export default function MessagesPage() {
  return (
    <DashboardLayout title="Xabarlar" description="Barcha bandlov va parvarish bo'yicha suhbatlar.">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <MessagesWorkspace />
      </Suspense>
    </DashboardLayout>
  );
}
