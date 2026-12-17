"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ReviewsWorkspace } from "@/components/workspace/reviews-workspace";

export default function OwnerReviewsPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Sharhlarim"
      description="Yakunlangan parvarish xizmatlari bo'yicha qoldirgan baho va fikrlaringiz."
    >
      <ReviewsWorkspace mode="owner" />
    </DashboardLayout>
  );
}
