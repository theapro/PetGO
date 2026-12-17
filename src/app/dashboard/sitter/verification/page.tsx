"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SitterVerificationView } from "@/components/dashboard/sitter-views";

export default function SitterVerificationPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Verifikatsiya"
      description="Shaxsingizni tasdiqlash holati, hujjat yuklash va moderator natijalari."
    >
      <SitterVerificationView />
    </DashboardLayout>
  );
}
