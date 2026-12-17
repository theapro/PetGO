"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, FileText, ShieldCheck } from "lucide-react";
import { LegalDocumentViewer } from "@/components/legal-document-viewer";
import { AlertBox, Button, Card } from "@/components/ui/primitives";

export default function SafetyPage() {
  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-4xl px-4 pt-8 sm:px-6 lg:px-8 space-y-4">
        <AlertBox variant="warning" title="Muhim xavfsizlik eslatmasi">
          PetGO veterinariya davolash, litsenziyalangan sug&apos;urta yoki shoshilinch qutqaruv xizmati ko&apos;rsatmaydi. Hayvon hayotiga xavf tug&apos;ilganda darhol veterinariya klinikasiga murojaat qiling va bandlov sahifasida favqulodda hodisa qayd eting.
        </AlertBox>

        <div className="grid gap-3 sm:grid-cols-3">
          <Link href="/legal/cancellation_refund_policy">
            <Card className="p-4 hover:shadow-md transition">
              <FileText className="h-4 w-4 text-teal-700" />
              <div className="mt-2 text-sm font-semibold text-slate-900">Bekor qilish qoidalari</div>
              <div className="mt-0.5 text-xs text-slate-500">Muddatlar va qaytarish tartibi</div>
            </Card>
          </Link>
          <Link href="/legal/owner_declaration">
            <Card className="p-4 hover:shadow-md transition">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              <div className="mt-2 text-sm font-semibold text-slate-900">Egasi deklaratsiyasi</div>
              <div className="mt-0.5 text-xs text-slate-500">Hayvon ma&apos;lumotlari haqqoniyligi</div>
            </Card>
          </Link>
          <Link href="/legal/insurance_terms">
            <Card className="p-4 hover:shadow-md transition">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <div className="mt-2 text-sm font-semibold text-slate-900">Sug&apos;urta holati</div>
              <div className="mt-0.5 text-xs text-slate-500">Hozircha faol emas (namoyish)</div>
            </Card>
          </Link>
        </div>

        <div className="flex justify-end">
          <Link href="/legal">
            <Button variant="outline" size="sm">Barcha 8 ta huquqiy hujjatni ko&apos;rish</Button>
          </Link>
        </div>
      </div>

      <LegalDocumentViewer docKey="emergency_incident_protocol" />
    </div>
  );
}
