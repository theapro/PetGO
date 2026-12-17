"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertBox, Badge, Card, Skeleton } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { LEGAL_DOC_STATUS_LABELS } from "@/shared/constants";

interface LegalDocDetail {
  template: { id: string; key: string; titleUz: string; description: string | null };
  version: {
    id: string;
    versionNumber: number;
    title: string;
    body: string;
    status: string;
    isDraft: boolean;
    contentHash: string;
    publishedAt: string | null;
    updatedAt: string;
  };
}

export function LegalDocumentViewer({ docKey }: { docKey: string }) {
  const [data, setData] = useState<LegalDocDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<LegalDocDetail>(`/api/legal/documents/${docKey}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [docKey]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 space-y-4">
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <AlertBox variant="error">Huquqiy hujjat topilmadi.</AlertBox>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/legal" className="text-xs font-medium text-teal-700 hover:underline">
          ← Barcha huquqiy hujjatlar
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant={data.version.isDraft ? "warning" : "success"}>
            {LEGAL_DOC_STATUS_LABELS[data.version.status] || data.version.status}
          </Badge>
          <Badge variant="default">v{data.version.versionNumber}</Badge>
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">{data.version.title}</h1>
        {data.template.description && (
          <p className="mt-1.5 text-sm text-slate-500">{data.template.description}</p>
        )}
      </div>

      {data.version.isDraft && (
        <AlertBox variant="warning" title="Qoralama (DRAFT) hujjat">
          Ushbu hujjat hozircha qoralama maqomida bo&apos;lib, yakuniy huquqiy ekspertiza va tasdiqlashdan o&apos;tganidan so&apos;ng rasmiy kuchga kiradi.
        </AlertBox>
      )}

      <Card className="p-6 sm:p-8">
        <pre className="whitespace-pre-wrap font-sans text-sm leading-7 text-slate-800">
          {data.version.body}
        </pre>
        <div className="mt-6 border-t border-slate-100 pt-4 text-[11px] text-slate-400 flex flex-wrap justify-between gap-2">
          <span>SHA-256: {data.version.contentHash.slice(0, 24)}…</span>
          <span>Yangilangan: {new Date(data.version.updatedAt).toLocaleString("uz-UZ")}</span>
        </div>
      </Card>
    </div>
  );
}
