"use client";

import React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { OwnerBookingsView } from "@/components/dashboard/owner-views";
import { Button } from "@/components/ui/primitives";

export default function OwnerBookingsPage() {
  return (
    <DashboardLayout
      expectedMode="OWNER"
      title="Buyurtmalarim"
      description="Barcha faol parvarish bandlovlaringiz va yakunlangan buyurtmalar tarixi."
      actions={<Link href="/search"><Button size="sm"><Search className="h-4 w-4" /> Yangi bandlov</Button></Link>}
    >
      <OwnerBookingsView />
    </DashboardLayout>
  );
}
