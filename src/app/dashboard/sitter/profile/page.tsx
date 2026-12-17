"use client";

import React from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { SitterProfileView } from "@/components/dashboard/sitter-views";

export default function SitterProfilePage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Sitter profilim"
      description="Tajribangiz, parvarish sharoitingiz, xizmat hududingiz va qabul qilinadigan hayvonlar."
    >
      <SitterProfileView />
    </DashboardLayout>
  );
}
