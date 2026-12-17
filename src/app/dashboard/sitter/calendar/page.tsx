"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SitterCalendarView } from "@/components/dashboard/sitter-views";

export default function SitterCalendarPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Taqvim va mavjudlik"
      description="Ish kunlaringizni va band sanalaringizni boshqaring."
    >
      <SitterCalendarView />
    </DashboardLayout>
  );
}
