"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { LEGAL_DOC_STATUS_LABELS } from "@/shared/constants";

interface LegalDocSummary {
  id: string;
  key: string;
  titleUz: string;
  description: string | null;
  activeVersion: {
    versionNumber: number;
    status: string;
    isDraft: boolean;
  } | null;
}

export default function LegalIndexPage() {
  const [docs, setDocs] = useState<LegalDocSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ documents: LegalDocSummary[] }>("/api/legal/documents")
      .then((d) => setDocs(d.documents))
      .catch(() => setDocs([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">Huquqiy hujjatlar va siyosatlar</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Barcha huquqiy shablonlar ma&apos;lumotlar bazasida versiyalanadi. Hali tasdiqlanmagan hujjatlar aniq &ldquo;Qoralama&rdquo; sifatida belgilangan.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {docs.map((doc) => (
            <Link key={doc.id} href={`/legal/${doc.key}`}>
              <Card className="h-full p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-mint text-teal-700">
                    <FileText className="h-4 w-4" />
                  </span>
                  {doc.activeVersion && (
                    <div className="flex items-center gap-1.5">
                      <Badge variant={doc.activeVersion.isDraft ? "warning" : "success"}>
                        {LEGAL_DOC_STATUS_LABELS[doc.activeVersion.status] || doc.activeVersion.status}
                      </Badge>
                      <Badge variant="default">v{doc.activeVersion.versionNumber}</Badge>
                    </div>
                  )}
                </div>
                <h2 className="mt-3 font-semibold text-slate-900">{doc.titleUz}</h2>
                {doc.description && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{doc.description}</p>
                )}
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
