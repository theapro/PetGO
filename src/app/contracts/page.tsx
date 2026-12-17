"use client";

import React from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth-provider";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ContractsWorkspace } from "@/components/workspace/contracts-workspace";
import { Button } from "@/components/ui/primitives";

export default function ContractsPage() {
  const { user } = useAuth();
  const role = user?.activeMode === "SITTER" ? "sitter" : "owner";
  return (
    <DashboardLayout
      title="Elektron shartnomalar"
      description="Bandlovlar bo'yicha tuzilgan ikki tomonlama elektron xizmat shartnomalari va PDF nusxalar."
      actions={<Link href="/legal"><Button size="sm" variant="outline">Huquqiy hujjatlar</Button></Link>}
    >
      <ContractsWorkspace role={role} />
    </DashboardLayout>
  );
}
