"use client";

import React from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ContractsWorkspace } from "@/components/workspace/contracts-workspace";
import { Button } from "@/components/ui/primitives";

export default function SitterContractsPage() {
  return (
    <DashboardLayout
      expectedMode="SITTER"
      title="Shartnomalar"
      description="Xizmat buyurtmalaringiz bo'yicha elektron shartnomalar va yuklab olinadigan PDF nusxalar."
      actions={<Link href="/legal"><Button size="sm" variant="outline">Huquqiy hujjatlar</Button></Link>}
    >
      <ContractsWorkspace role="sitter" />
    </DashboardLayout>
  );
}
