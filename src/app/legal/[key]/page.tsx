"use client";

import React from "react";
import { useParams } from "next/navigation";
import { LegalDocumentViewer } from "@/components/legal-document-viewer";

export default function LegalDocDetailPage() {
  const params = useParams<{ key: string }>();
  return <LegalDocumentViewer docKey={params.key} />;
}
