"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ReviewsWorkspace } from "@/components/workspace/reviews-workspace";

export default function SitterReviewsPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Sharhlar"
      description="Mijozlar tomonidan xizmatlaringizga berilgan baho va sharhlar."
    >
      <ReviewsWorkspace mode="sitter" />
    </DashboardLayout>
  );
}
