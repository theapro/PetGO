"use client";

import React from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ContractsWorkspace } from "@/components/workspace/contracts-workspace";
import { Button } from "@/components/ui/primitives";

export default function OwnerContractsPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Shartnomalar"
      description="Buyurtmalaringiz bo'yicha tuzilgan elektron xizmat shartnomalari va PDF nusxalar."
      actions={<Link href="/legal"><Button size="sm" variant="outline">Huquqiy hujjatlar</Button></Link>}
    >
      <ContractsWorkspace role="owner" />
    </DashboardLayout>
  );
}
