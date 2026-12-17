"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileSignature, Plus, Shield, ShieldAlert } from "lucide-react";
import { AlertBox, Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";
import {
  CONTRACT_STATUS_LABELS,
  INCIDENT_KIND_LABELS,
  LEGAL_DOC_STATUS_LABELS,
} from "@/shared/constants";
import { formatDateTimeUz } from "@/shared/format";

interface LegalTemplateRow {
  id: string;
  key: string;
  titleUz: string;
  description: string | null;
  versions: Array<{
    id: string;
    versionNumber: number;
    title: string;
    body: string;
    status: string;
    contentHash: string;
    changeNotes: string | null;
    updatedAt: string;
  }>;
}

interface AdminContractRow {
  id: string;
  contractNumber: string;
  versionNo: number;
  status: string;
  isDraftTemplate: boolean;
  createdAt: string;
  booking: {
    id: string;
    bookingNumber: string;
    status: string;
    owner: { fullName: string };
    sitter: { fullName: string };
  };
  acceptances: Array<{ role: string; decision: string; method: string; user: { fullName: string } }>;
}

interface ContractAuditRow {
  id: string;
  seq: number;
  contractId: string | null;
  event: string;
  hash: string;
  createdAt: string;
}

interface AdminIncidentRow {
  id: string;
  kind: string;
  severity: string;
  isEmergency: boolean;
  description: string;
  status: string;
  adminDecision: string | null;
  createdAt: string;
  booking: { id: string; bookingNumber: string; owner: { fullName: string }; sitter: { fullName: string } };
  reporter: { fullName: string };
}

interface PrivacyOverview {
  consents: Array<{
    id: string;
    purpose: string;
    consentTextVersion: string;
    grantedAt: string;
    withdrawnAt: string | null;
    user: { fullName: string; email: string | null };
  }>;
  requests: Array<{
    id: string;
    type: string;
    status: string;
    details: string | null;
    resolutionNote: string | null;
    createdAt: string;
    user: { fullName: string; email: string | null };
  }>;
  sensitiveLogs: Array<{
    id: string;
    userId: string;
    bookingId: string;
    scope: string;
    createdAt: string;
  }>;
  compliance: {
    driver: string;
    region: string;
    privateStorageLocalized: boolean;
    lawReference: string;
  };
}

const NEXT_LEGAL_ACTIONS: Record<string, Array<{ to: string; label: string }>> = {
  DRAFT: [{ to: "UNDER_REVIEW", label: "Tekshiruvga o'tkazish" }],
  UNDER_REVIEW: [
    { to: "APPROVED", label: "Tasdiqlash" },
    { to: "DRAFT", label: "Qoralamaga qaytarish" },
  ],
  APPROVED: [
    { to: "PUBLISHED", label: "E'lon qilish (Publish)" },
    { to: "ARCHIVED", label: "Arxivlash" },
  ],
  PUBLISHED: [{ to: "ARCHIVED", label: "Arxivlash" }],
  ARCHIVED: [],
};

export function AdminContractsLegalPanel({ mode = "all" }: { mode?: "contracts" | "legal" | "all" }) {
  const [templates, setTemplates] = useState<LegalTemplateRow[]>([]);
  const [contracts, setContracts] = useState<AdminContractRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<ContractAuditRow[]>([]);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [newVerTemplateId, setNewVerTemplateId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const load = useCallback(async () => {
    const [tRes, cRes, aRes] = await Promise.all([
      apiFetch<{ templates: LegalTemplateRow[] }>("/api/admin/legal/templates"),
      apiFetch<{ contracts: AdminContractRow[] }>("/api/admin/contracts"),
      apiFetch<{ logs: ContractAuditRow[] }>("/api/admin/contracts/audit-logs"),
    ]);
    setTemplates(tRes.templates);
    setContracts(cRes.contracts);
    setAuditLogs(aRes.logs);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const changeDocStatus = async (versionId: string, status: string) => {
    setFeedback(null);
    try {
      await apiFetch(`/api/admin/legal/versions/${versionId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: "success", text: `Huquqiy hujjat holati "${status}" ga o'tkazildi.` });
      await load();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Xatolik." });
    }
  };

  const createVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVerTemplateId) return;
    setFeedback(null);
    try {
      await apiFetch(`/api/admin/legal/templates/${newVerTemplateId}/versions`, {
        method: "POST",
        body: JSON.stringify({ title: newTitle, body: newBody, changeNotes: newNotes || undefined }),
      });
      setNewVerTemplateId(null);
      setNewTitle("");
      setNewBody("");
      setNewNotes("");
      setFeedback({ type: "success", text: "Yangi qoralama (DRAFT) versiya yaratildi." });
      await load();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Versiya yaratilmadi." });
    }
  };

  return (
    <div className="space-y-6">
      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

      {/* Generated Booking Contracts */}
      {(mode === "all" || mode === "contracts") && (
      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <FileSignature className="h-4 w-4 text-teal-700" />
          Tuzilgan bandlov shartnomalari ({contracts.length})
        </h2>
        {contracts.length === 0 ? (
          <p className="text-sm text-slate-500">Hozircha tuzilgan elektron shartnomalar yo&apos;q.</p>
        ) : (
          <div className="space-y-3">
            {contracts.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-slate-200/80 p-4 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{c.contractNumber}</span>
                    <Badge variant={c.status === "FULLY_SIGNED" ? "success" : "warning"}>
                      {CONTRACT_STATUS_LABELS[c.status] || c.status}
                    </Badge>
                    <Badge variant="default">v{c.versionNo}</Badge>
                    {c.isDraftTemplate && <Badge variant="warning">Qoralama shablon</Badge>}
                  </div>
                  <div className="text-slate-600">
                    Bandlov {c.booking.bookingNumber} · Egasi: {c.booking.owner.fullName} · Sitter: {c.booking.sitter.fullName}
                  </div>
                  <div className="text-slate-400">
                    Tasdiqlashlar: {c.acceptances.map((a) => `${a.role}:${a.decision}`).join(", ") || "hali yo'q"}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a href={`/api/contracts/${c.id}/pdf`} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline">
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </Button>
                  </a>
                  <Link href={`/contracts/${c.id}`}>
                    <Button size="sm" variant="secondary">Ko&apos;rish</Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      )}

      {/* Legal Templates & Approval Workflow */}
      {(mode === "all" || mode === "legal") && (
      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Huquqiy hujjat shablonlari (DRAFT → PUBLISHED)</h2>
          <p className="mt-1 text-xs text-slate-500">
            Imzolangan shartnomalar hech qachon yashirin tahrirlanmaydi. Matnni yangilash uchun yangi DRAFT versiya yarating va tasdiqlash bosqichlaridan o&apos;tkazing.
          </p>
        </div>

        <div className="space-y-4">
          {templates.map((tpl) => {
            const latest = tpl.versions[0];
            return (
              <div key={tpl.id} className="rounded-[18px] border border-slate-200/80 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">{tpl.titleUz}</div>
                    <div className="text-xs text-slate-500">Kalit: <code>{tpl.key}</code> · {tpl.description}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setNewVerTemplateId(tpl.id);
                      setNewTitle(latest?.title || tpl.titleUz);
                      setNewBody(latest?.body || "");
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Yangi versiya
                  </Button>
                </div>

                <div className="space-y-2">
                  {tpl.versions.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-slate-50 px-3.5 py-2.5 text-xs">
                      <div>
                        <span className="font-semibold text-slate-800">v{v.versionNumber}</span>{" "}
                        <Badge variant={v.status === "PUBLISHED" ? "success" : v.status === "ARCHIVED" ? "default" : "warning"}>
                          {LEGAL_DOC_STATUS_LABELS[v.status] || v.status}
                        </Badge>
                        <span className="ml-2 text-slate-400">#{v.contentHash.slice(0, 10)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(NEXT_LEGAL_ACTIONS[v.status] || []).map((act) => (
                          <Button
                            key={act.to}
                            size="sm"
                            variant={act.to === "PUBLISHED" ? "primary" : "outline"}
                            onClick={() => changeDocStatus(v.id, act.to)}
                          >
                            {act.label}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {newVerTemplateId && (
          <form onSubmit={createVersion} className="rounded-[20px] border border-teal-200 bg-mint/30 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Yangi qoralama (DRAFT) versiya yaratish</h3>
            <Input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Hujjat sarlavhasi" />
            <Textarea required rows={8} value={newBody} onChange={(e) => setNewBody(e.target.value)} />
            <Input value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="O'zgarishlar izohi" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setNewVerTemplateId(null)}>Bekor qilish</Button>
              <Button type="submit" size="sm">DRAFT sifatida saqlash</Button>
            </div>
          </form>
        )}
      </Card>
      )}

      {/* Contract Audit Chain */}
      {(mode === "all" || mode === "contracts") && (
      <Card className="p-6 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">Shartnoma audit jurnali (Append-Only Hash Chain)</h3>
        <div className="max-h-64 overflow-y-auto space-y-1.5 text-xs">
          {auditLogs.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <span className="font-mono font-medium text-teal-800">#{l.seq} {l.event}</span>
              <span className="font-mono text-[10px] text-slate-400">{l.hash.slice(0, 22)}…</span>
              <span className="text-slate-500">{formatDateTimeUz(l.createdAt)}</span>
            </div>
          ))}
        </div>
      </Card>
      )}
    </div>
  );
}

export function AdminIncidentsPanel() {
  const [incidents, setIncidents] = useState<AdminIncidentRow[]>([]);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await apiFetch<{ incidents: AdminIncidentRow[] }>("/api/admin/incidents");
    setIncidents(res.incidents);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, status: "UNDER_REVIEW" | "RESOLVED" | "ESCALATED") => {
    setFeedback(null);
    try {
      await apiFetch(`/api/admin/incidents/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          adminDecision: notes[id] || `Administrator qarori: ${status}`,
        }),
      });
      setFeedback({ type: "success", text: "Hodisa bo'yicha ma'muriy qaror saqlandi." });
      await load();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Xatolik." });
    }
  };

  return (
    <div className="space-y-4">
      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}
      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-600" />
          Bandlov hodisalari va favqulodda murojaatlar ({incidents.length})
        </h2>
        {incidents.length === 0 ? (
          <p className="text-sm text-slate-500">Hozircha qayd etilgan hodisalar yo&apos;q.</p>
        ) : (
          incidents.map((inc) => (
            <div key={inc.id} className="rounded-[18px] border border-slate-200 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{INCIDENT_KIND_LABELS[inc.kind] || inc.kind}</span>
                  {inc.isEmergency && <Badge variant="danger">FAVQULODDA</Badge>}
                  <Badge variant="warning">{inc.status}</Badge>
                </div>
                <Link href={`/bookings/${inc.booking.id}`} className="text-teal-700 font-semibold hover:underline">
                  Bandlov {inc.booking.bookingNumber} →
                </Link>
              </div>
              <p className="text-slate-700 text-sm">{inc.description}</p>
              <div className="text-slate-500">
                Xabar berdi: {inc.reporter.fullName} · Egasi: {inc.booking.owner.fullName} · Sitter: {inc.booking.sitter.fullName}
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <Input
                  value={notes[inc.id] ?? inc.adminDecision ?? ""}
                  onChange={(e) => setNotes((p) => ({ ...p, [inc.id]: e.target.value }))}
                  placeholder="Ma'muriy qaror izohi..."
                  className="max-w-md h-9 text-xs"
                />
                <Button size="sm" variant="outline" onClick={() => decide(inc.id, "UNDER_REVIEW")}>Tekshiruvda</Button>
                <Button size="sm" onClick={() => decide(inc.id, "RESOLVED")}>Hal qilindi</Button>
                <Button size="sm" variant="danger" onClick={() => decide(inc.id, "ESCALATED")}>Eskalatsiya</Button>
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

export function AdminPrivacyPanel() {
  const [data, setData] = useState<PrivacyOverview | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<PrivacyOverview>("/api/admin/privacy/overview");
    setData(res);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resolveRequest = async (id: string, status: "IN_PROGRESS" | "COMPLETED" | "REJECTED") => {
    setFeedback(null);
    try {
      await apiFetch(`/api/admin/privacy/requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, resolutionNote: `O'RQ-547 bo'yicha ko'rib chiqildi: ${status}` }),
      });
      setFeedback({ type: "success", text: "Maxfiylik so'rovi yangilandi." });
      await load();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Xatolik." });
    }
  };

  if (!data) return <Card className="p-6 text-sm text-slate-500">Yuklanmoqda...</Card>;

  return (
    <div className="space-y-6">
      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

      <AlertBox variant="info" title={`Saqlash muvofiqligi (${data.compliance.lawReference})`}>
        Saqlash drayveri: <strong>{data.compliance.driver}</strong> · Hudud: <strong>{data.compliance.region}</strong> · Yopiq shaxsiy hujjatlar mahalliy saqlanadi.
      </AlertBox>

      <Card className="p-6 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Shield className="h-4 w-4 text-teal-700" />
          Maxfiylik so&apos;rovlari ({data.requests.length})
        </h2>
        {data.requests.length === 0 ? (
          <p className="text-sm text-slate-500">Hozircha maxfiylik so&apos;rovlari yo&apos;q.</p>
        ) : (
          data.requests.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-slate-200 p-3.5 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{r.user.fullName} · {r.type}</div>
                <div className="text-slate-500">{r.details || "Izohsiz"} · {formatDateTimeUz(r.createdAt)}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={r.status === "COMPLETED" ? "success" : "warning"}>{r.status}</Badge>
                {r.status !== "COMPLETED" && (
                  <Button size="sm" onClick={() => resolveRequest(r.id, "COMPLETED")}>Bajarildi</Button>
                )}
              </div>
            </div>
          ))
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900">Rozilik yozuvlari ({data.consents.length})</h3>
          <div className="max-h-60 overflow-y-auto space-y-2 text-xs">
            {data.consents.map((c) => (
              <div key={c.id} className="rounded-lg bg-slate-50 p-2.5">
                <div className="flex justify-between font-medium">
                  <span>{c.user.fullName}</span>
                  <Badge variant={c.withdrawnAt ? "danger" : "success"}>
                    {c.withdrawnAt ? "Qaytarib olingan" : "Faol"}
                  </Badge>
                </div>
                <div className="text-slate-500">{c.purpose} ({c.consentTextVersion})</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900">Cheklangan ma&apos;lumotlarga kirish jurnali ({data.sensitiveLogs.length})</h3>
          <div className="max-h-60 overflow-y-auto space-y-2 text-xs">
            {data.sensitiveLogs.map((s) => (
              <div key={s.id} className="rounded-lg bg-slate-50 p-2.5 flex justify-between">
                <span>{s.scope}</span>
                <span className="text-slate-400">{formatDateTimeUz(s.createdAt)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
