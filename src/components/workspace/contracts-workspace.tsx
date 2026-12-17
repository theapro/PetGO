"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileSignature, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { apiFetch, peekApiCache } from "@/lib/api";
import { CONTRACT_STATUS_LABELS } from "@/shared/constants";
import { formatDateUz } from "@/shared/format";

interface ContractRow {
  id: string;
  contractNumber: string;
  versionNo: number;
  status: string;
  isDraftTemplate: boolean;
  booking: {
    id: string;
    bookingNumber: string;
    startDate: string;
    endDate: string;
    owner: { fullName: string };
    sitter: { fullName: string };
    listing: { title: string };
  };
  acceptances: Array<{ userId: string; role: string; decision: string }>;
}

export function ContractsWorkspace({ role }: { role: "owner" | "sitter" | "all" }) {
  const { user } = useAuth();
  const cached = peekApiCache<{ contracts: ContractRow[] }>(`/api/contracts?role=${role}`);
  const [contracts, setContracts] = useState<ContractRow[]>(cached?.contracts || []);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    if (!user) return;
    if (!peekApiCache(`/api/contracts?role=${role}`)) setLoading(true);
    apiFetch<{ contracts: ContractRow[] }>(`/api/contracts?role=${role}`)
      .then((d) => setContracts(d.contracts))
      .catch(() => setContracts([]))
      .finally(() => setLoading(false));
  }, [user, role]);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  if (contracts.length === 0) {
    return (
      <EmptyState
        icon={<FileSignature className="h-9 w-9" />}
        title="Hozircha shartnomalar yo'q"
        description="Bandlov tasdiqlangach shartnomalar shu yerda ko'rinadi."
      />
    );
  }

  return (
    <div className="space-y-3.5">
      {contracts.map((c) => {
        const iSigned = c.acceptances.some((a) => a.userId === user?.id && a.decision === "ACCEPTED");
        const needsMySignature =
          ["SENT", "OWNER_ACCEPTED", "SITTER_ACCEPTED"].includes(c.status) && !iSigned;

        return (
          <Card key={c.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900">{c.contractNumber}</span>
                <Badge
                  variant={
                    c.status === "FULLY_SIGNED"
                      ? "success"
                      : c.status === "DECLINED" || c.status === "EXPIRED"
                      ? "danger"
                      : "warning"
                  }
                >
                  {c.status === "FULLY_SIGNED" && <ShieldCheck className="h-3 w-3" />}
                  {CONTRACT_STATUS_LABELS[c.status] || c.status}
                </Badge>
                <Badge variant="default">v{c.versionNo}</Badge>
                {c.isDraftTemplate && <Badge variant="default">Qoralama</Badge>}
                {needsMySignature && <Badge variant="demo">Imzolash kerak</Badge>}
              </div>
              <div className="text-sm text-slate-700">{c.booking.listing.title}</div>
              <div className="text-xs text-slate-500">
                Bandlov {c.booking.bookingNumber} · Egasi: {c.booking.owner.fullName} · Sitter:{" "}
                {c.booking.sitter.fullName} · {formatDateUz(c.booking.startDate)} —{" "}
                {formatDateUz(c.booking.endDate)}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a href={`/api/contracts/${c.id}/pdf`} target="_blank" rel="noreferrer">
                <Button size="sm" variant="outline">
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </Button>
              </a>
              <Link href={`/contracts/${c.id}`}>
                <Button size="sm">{needsMySignature ? "Tasdiqlash" : "Ko'rish"}</Button>
              </Link>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
