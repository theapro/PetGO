"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileSignature,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { WorkspaceFrame } from "@/components/layout/workspace-frame";
import { AlertBox, Badge, Button, Card, Input, Skeleton, Textarea, cn } from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";
import { CONTRACT_STATUS_LABELS, SIGN_METHOD_LABELS } from "@/shared/constants";
import { formatDateUz } from "@/shared/format";

interface ContractDetail {
  id: string;
  contractNumber: string;
  bookingId: string;
  versionNo: number;
  status: string;
  isDraftTemplate: boolean;
  renderedText: string;
  documentHash: string;
  expiresAt: string;
  fullySignedAt: string | null;
  createdAt: string;
  templateVersion: { id: string; versionNumber: number; status: string; title: string };
  booking: {
    id: string;
    bookingNumber: string;
    status: string;
    startDate: string;
    endDate: string;
    ownerId: string;
    sitterId: string;
    owner: { id: string; fullName: string; city: string; district: string | null };
    sitter: { id: string; fullName: string; city: string; district: string | null };
    listing: { title: string; category: { nameUz: string } };
  };
  acceptances: Array<{
    id: string;
    userId: string;
    role: string;
    decision: string;
    method: string;
    otpReference: string | null;
    ipAddress: string | null;
    declineReason: string | null;
    createdAt: string;
    user: { id: string; fullName: string };
  }>;
}

interface AuditEntry {
  id: string;
  seq: number;
  event: string;
  hash: string;
  prevHash: string | null;
  createdAt: string;
}

interface SignatureOptions {
  accountAcceptance: { enabled: boolean; legalNoticeUz: string };
  phoneOtp: { enabled: boolean; provider: string; simulated: boolean };
  qualifiedEsignature: { enabled: boolean; providerName: string; legalNoticeUz: string };
}

export default function ContractDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading, refreshAuth } = useAuth();

  const [contract, setContract] = useState<ContractDetail | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [sigOpts, setSigOpts] = useState<SignatureOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Explicit acceptance form (checkbox MUST default to false!)
  const [confirmedRead, setConfirmedRead] = useState(false);
  const [method, setMethod] = useState<"ACCOUNT_ACCEPTANCE" | "PHONE_OTP" | "QUALIFIED_ESIGNATURE">("ACCOUNT_ACCEPTANCE");
  const [otpCode, setOtpCode] = useState("");
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  const loadContract = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        contract: ContractDetail;
        auditLogs: AuditEntry[];
        signatureOptions: SignatureOptions;
      }>(`/api/contracts/${params.id}`);
      setContract(res.contract);
      setAuditLogs(res.auditLogs);
      setSigOpts(res.signatureOptions);
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Shartnoma yuklanmadi." });
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
    else if (user) void loadContract();
  }, [authLoading, user, router, loadContract]);

  const handleRequestOtp = async () => {
    if (!contract) return;
    setFeedback(null);
    try {
      const res = await apiFetch<{ reference: string; simulated: boolean; demoCode?: string }>(
        `/api/contracts/${contract.id}/otp/request`,
        { method: "POST", body: JSON.stringify({}) }
      );
      if (res.simulated && res.demoCode) {
        setDemoOtpHint(res.demoCode);
        setFeedback({
          type: "success",
          text: `Demo OTP yaratildi (haqiqiy SMS yuborilmaydi). Sinov kodi: ${res.demoCode}`,
        });
      } else {
        setFeedback({ type: "success", text: `Tasdiqlash kodi telefoningizga yuborildi (${res.reference}).` });
      }
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "OTP yuborilmadi." });
    }
  };

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract || !confirmedRead) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/contracts/${contract.id}/accept`, {
        method: "POST",
        body: JSON.stringify({
          confirmedRead: true,
          method,
          ...(method === "PHONE_OTP" ? { otpCode } : {}),
        }),
      });
      setConfirmedRead(false);
      setOtpCode("");
      setDemoOtpHint(null);
      setFeedback({ type: "success", text: "Elektron roziligingiz muvaffaqiyatli qayd etildi va audit jurnaliga yozildi." });
      await loadContract();
      await refreshAuth();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Tasdiqlash amalga oshmadi." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/contracts/${contract.id}/decline`, {
        method: "POST",
        body: JSON.stringify({ reason: declineReason }),
      });
      setDeclineOpen(false);
      setFeedback({ type: "success", text: "Shartnoma rad etildi va bandlov tasdiqlanmadi." });
      await loadContract();
      await refreshAuth();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Rad etishda xatolik." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegenerate = async () => {
    if (!contract) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ contract: { id: string } }>(
        `/api/contracts/booking/${contract.bookingId}/regenerate`,
        { method: "POST", body: JSON.stringify({ reason: "Yangi versiya so'raldi" }) }
      );
      router.push(`/contracts/${res.contract.id}`);
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Yangi versiya yaratilmadi." });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !contract) {
    return (
      <WorkspaceFrame title="Elektron shartnoma">
        <Skeleton className="h-96 w-full" />
      </WorkspaceFrame>
    );
  }

  const isParty = user && (contract.booking.ownerId === user.id || contract.booking.sitterId === user.id);
  const ownerAccepted = contract.acceptances.some((a) => a.role === "OWNER" && a.decision === "ACCEPTED");
  const sitterAccepted = contract.acceptances.some((a) => a.role === "SITTER" && a.decision === "ACCEPTED");
  const myAcceptance = user ? contract.acceptances.find((a) => a.userId === user.id) : null;
  const canSign =
    Boolean(isParty) &&
    !myAcceptance &&
    ["SENT", "OWNER_ACCEPTED", "SITTER_ACCEPTED"].includes(contract.status);

  const steps = [
    { label: "Shartnoma tuzildi", done: true },
    { label: "Pet egasi tasdiqladi", done: ownerAccepted },
    { label: "Pet-sitter tasdiqladi", done: sitterAccepted },
    { label: "To'liq imzolandi", done: contract.status === "FULLY_SIGNED" },
  ];

  return (
    <WorkspaceFrame
      title={`Shartnoma ${contract.contractNumber}`}
      description={`${contract.booking.listing.title} · ${formatDateUz(contract.booking.startDate)} — ${formatDateUz(contract.booking.endDate)}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/bookings/${contract.bookingId}`}>
            <Button variant="outline" size="sm">Bandlov</Button>
          </Link>
          <a href={`/api/contracts/${contract.id}/pdf`} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" />
              PDF
            </Button>
          </a>
          {isParty && ["EXPIRED", "FULLY_SIGNED", "SENT", "OWNER_ACCEPTED", "SITTER_ACCEPTED"].includes(contract.status) && (
            <Button variant="ghost" size="sm" disabled={submitting} onClick={handleRegenerate}>
              <RefreshCw className="h-3.5 w-3.5" />
              Yangi versiya
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

        {/* Compact Status & Progress */}
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  contract.status === "FULLY_SIGNED"
                    ? "success"
                    : ["DECLINED", "EXPIRED", "CANCELLED"].includes(contract.status)
                    ? "danger"
                    : "warning"
                }
              >
                {CONTRACT_STATUS_LABELS[contract.status] || contract.status}
              </Badge>
              {contract.isDraftTemplate && <Badge variant="default">Qoralama</Badge>}
              <span className="text-xs text-slate-500">
                {contract.booking.owner.fullName} ↔ {contract.booking.sitter.fullName}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              {formatDateUz(contract.expiresAt)} gacha
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4">
            {steps.map((s, idx) => (
              <div key={s.label} className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                    s.done ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-500"
                  )}
                >
                  {s.done ? "✓" : idx + 1}
                </span>
                <span className={cn("text-xs font-medium", s.done ? "text-slate-900" : "text-slate-500")}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Fast Electronic Acceptance Card right at the top */}
        {canSign && (
          <Card className="p-5 border-teal-200 bg-mint/30 space-y-4">
            <form onSubmit={handleAccept} className="space-y-4">
              <label className="flex cursor-pointer items-center gap-3 rounded-[14px] border border-slate-200 bg-white px-4 py-3">
                <input
                  type="checkbox"
                  checked={confirmedRead}
                  onChange={(e) => setConfirmedRead(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <span className="text-sm font-medium text-slate-800">
                  Shartnoma shartlari bilan tanishdim va roziman
                </span>
              </label>

              <details className="text-xs text-slate-600">
                <summary className="cursor-pointer select-none font-medium text-teal-800">
                  Tasdiqlash usuli: {SIGN_METHOD_LABELS[method] || "Akkaunt orqali"} (o&apos;zgartirish)
                </summary>
                <div className="mt-3 space-y-3">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => setMethod("ACCOUNT_ACCEPTANCE")}
                      className={cn(
                        "rounded-[14px] border px-3 py-2.5 text-left transition",
                        method === "ACCOUNT_ACCEPTANCE"
                          ? "border-teal-600 bg-white font-semibold text-teal-900"
                          : "border-slate-200 bg-white/70 text-slate-600"
                      )}
                    >
                      Akkaunt orqali
                    </button>
                    <button
                      type="button"
                      onClick={() => setMethod("PHONE_OTP")}
                      className={cn(
                        "rounded-[14px] border px-3 py-2.5 text-left transition",
                        method === "PHONE_OTP"
                          ? "border-teal-600 bg-white font-semibold text-teal-900"
                          : "border-slate-200 bg-white/70 text-slate-600"
                      )}
                    >
                      Telefon OTP
                    </button>
                    <button
                      type="button"
                      onClick={() => setMethod("QUALIFIED_ESIGNATURE")}
                      className={cn(
                        "rounded-[14px] border px-3 py-2.5 text-left transition",
                        method === "QUALIFIED_ESIGNATURE"
                          ? "border-teal-600 bg-white font-semibold text-teal-900"
                          : "border-slate-200 bg-white/70 text-slate-600"
                      )}
                    >
                      E-IMZO {sigOpts?.qualifiedEsignature.enabled ? "" : "(ulanmagan)"}
                    </button>
                  </div>

                  {method === "PHONE_OTP" && (
                    <div className="rounded-[14px] bg-white p-3.5 space-y-2.5 border border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <span>6 xonali kodni oling</span>
                        <Button type="button" size="sm" variant="outline" onClick={handleRequestOtp}>
                          Kod yuborish
                        </Button>
                      </div>
                      {demoOtpHint && (
                        <div className="font-medium text-teal-800 bg-mint rounded-lg px-3 py-1.5">
                          Sinov kodi: <strong>{demoOtpHint}</strong>
                        </div>
                      )}
                      <Input
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="OTP kod"
                        maxLength={6}
                      />
                    </div>
                  )}

                  {method === "QUALIFIED_ESIGNATURE" && (
                    <AlertBox variant="info">{sigOpts?.qualifiedEsignature.legalNoticeUz}</AlertBox>
                  )}
                </div>
              </details>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  type="submit"
                  size="lg"
                  disabled={
                    !confirmedRead ||
                    submitting ||
                    (method === "PHONE_OTP" && otpCode.length < 6) ||
                    (method === "QUALIFIED_ESIGNATURE" && !sigOpts?.qualifiedEsignature.enabled)
                  }
                >
                  <ShieldCheck className="h-4 w-4" />
                  Shartnomani qabul qilish
                </Button>
                <Button type="button" variant="outline" onClick={() => setDeclineOpen((v) => !v)}>
                  <XCircle className="h-4 w-4" />
                  Rad etish
                </Button>
              </div>
            </form>

            {declineOpen && (
              <form onSubmit={handleDecline} className="rounded-[16px] border border-red-200 bg-white p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-red-800">
                  <AlertTriangle className="h-4 w-4" />
                  Rad etish sababi
                </div>
                <Textarea
                  required
                  rows={2}
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="Sababni qisqacha yozing..."
                />
                <Button type="submit" variant="danger" size="sm" disabled={submitting}>
                  Rad etish
                </Button>
              </form>
            )}
          </Card>
        )}

        {/* Compact Scrollable Contract Document */}
        <Card className="p-5 sm:p-6 bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileSignature className="h-4 w-4 text-teal-700" />
              Shartnoma matni
            </div>
            <span className="text-xs text-slate-400">v{contract.versionNo}</span>
          </div>
          <pre className="max-h-[380px] overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-6 text-slate-700 pr-2">
            {contract.renderedText}
          </pre>
        </Card>

        {/* Collapsible Signatures & Audit Details */}
        <Card className="p-4">
          <details>
            <summary className="flex cursor-pointer select-none items-center justify-between text-sm font-semibold text-slate-800">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-teal-700" />
                Imzolar ({contract.acceptances.length}) va audit tarixi ({auditLogs.length})
              </span>
              <span className="text-xs font-normal text-slate-400">Batafsil</span>
            </summary>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">Tomonlar</div>
                {contract.acceptances.length === 0 ? (
                  <p className="text-xs text-slate-400">Hali imzolanmagan.</p>
                ) : (
                  contract.acceptances.map((a) => (
                    <div key={a.id} className="rounded-[12px] bg-slate-50 p-3 text-xs space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{a.user.fullName}</span>
                        <Badge variant={a.decision === "ACCEPTED" ? "success" : "danger"}>
                          {a.decision === "ACCEPTED" ? "Tasdiqladi" : "Rad etdi"}
                        </Badge>
                      </div>
                      <div className="text-slate-500">
                        {SIGN_METHOD_LABELS[a.method] || a.method} · {new Date(a.createdAt).toLocaleString("uz-UZ")}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>Audit jurnali</span>
                  <code className="text-[10px] font-normal text-slate-400">SHA-256: {contract.documentHash.slice(0, 14)}…</code>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="rounded-[10px] border border-slate-100 px-2.5 py-2 text-[11px] flex items-center justify-between">
                      <span className="font-medium text-slate-700">#{log.seq} · {log.event}</span>
                      <span className="text-slate-400">{formatDateUz(log.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </details>
        </Card>
      </div>
    </WorkspaceFrame>
  );
}
