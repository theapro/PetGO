"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Ban, PhoneCall, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { AlertBox, Badge, Button, Card, Input, Skeleton } from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";
import { INCIDENT_KIND_LABELS } from "@/shared/constants";
import { formatDateTimeUz } from "@/shared/format";

interface ContactRow {
  id: string;
  name: string;
  phone: string;
  relation: string | null;
}

interface BlockRow {
  id: string;
  blockedId: string;
  blocked: { id: string; fullName: string; city: string };
}

interface IncidentRow {
  id: string;
  kind: string;
  isEmergency: boolean;
  description: string;
  status: string;
  adminDecision: string | null;
  createdAt: string;
  booking: { id: string; bookingNumber: string };
}

export function SafetyWorkspace() {
  const [loading, setLoading] = useState(true);
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [blocks, setBlocks] = useState<BlockRow[]>([]);
  const [incidents, setIncidents] = useState<IncidentRow[]>([]);
  const [ecName, setEcName] = useState("");
  const [ecPhone, setEcPhone] = useState("");
  const [ecRel, setEcRel] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, bRes, iRes] = await Promise.all([
        apiFetch<{ contacts: ContactRow[] }>("/api/safety/emergency-contacts"),
        apiFetch<{ blocks: BlockRow[] }>("/api/safety/blocks"),
        apiFetch<{ incidents: IncidentRow[] }>("/api/safety/incidents"),
      ]);
      setContacts(cRes.contacts);
      setBlocks(bRes.blocks);
      setIncidents(iRes.incidents);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/safety/emergency-contacts", {
        method: "POST",
        body: JSON.stringify({ name: ecName, phone: ecPhone, relation: ecRel || null, isPrimary: contacts.length === 0 }),
      });
      setEcName("");
      setEcPhone("");
      setEcRel("");
      setFeedback({ type: "success", text: "Favqulodda aloqa qo'shildi." });
      await load();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof ApiClientError ? err.message : "Xatolik." });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AlertBox variant="warning" title="Favqulodda holatlar bo'yicha eslatma">
        PetGO veterinariya klinikasi yoki shoshilinch qutqaruv xizmati emas. Hayvon hayotiga xavf tug&apos;ilganda darhol veterinariya klinikasiga murojaat qiling va bandlov sahifasida favqulodda hodisa qayd eting.{" "}
        <Link href="/safety" className="font-semibold underline">
          Favqulodda protokolni o&apos;qish →
        </Link>
      </AlertBox>

      {feedback && <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>}

      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <PhoneCall className="h-4 w-4 text-teal-700" />
          Favqulodda aloqa shaxslari
        </h2>
        {contacts.length > 0 && (
          <div className="space-y-2">
            {contacts.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-[14px] bg-slate-50 px-4 py-3 text-sm">
                <div>
                  <span className="font-semibold text-slate-900">{c.name}</span>
                  {c.relation && <span className="ml-2 text-xs text-slate-500">({c.relation})</span>}
                  <div className="text-xs text-slate-600">{c.phone}</div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await apiFetch(`/api/safety/emergency-contacts/${c.id}`, { method: "DELETE" });
                    await load();
                  }}
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={addContact} className="grid gap-3 sm:grid-cols-4 items-end">
          <Input required value={ecName} onChange={(e) => setEcName(e.target.value)} placeholder="Ism familiya" />
          <Input required value={ecPhone} onChange={(e) => setEcPhone(e.target.value)} placeholder="+99890..." />
          <Input value={ecRel} onChange={(e) => setEcRel(e.target.value)} placeholder="Aloqasi" />
          <Button type="submit" variant="outline">
            <Plus className="h-4 w-4" /> Qo&apos;shish
          </Button>
        </form>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            Hodisalar tarixi ({incidents.length})
          </h2>
          {incidents.length === 0 ? (
            <p className="text-sm text-slate-500">Qayd etilgan hodisalar yo&apos;q.</p>
          ) : (
            <div className="space-y-2.5">
              {incidents.map((inc) => (
                <div key={inc.id} className="rounded-[14px] border border-slate-200/80 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {INCIDENT_KIND_LABELS[inc.kind] || inc.kind}
                    </span>
                    <div className="flex gap-1.5">
                      {inc.isEmergency && <Badge variant="danger"><AlertTriangle className="h-3 w-3" /> Favqulodda</Badge>}
                      <Badge variant="warning">{inc.status}</Badge>
                    </div>
                  </div>
                  <p className="text-slate-600">{inc.description}</p>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>{formatDateTimeUz(inc.createdAt)}</span>
                    <Link href={`/bookings/${inc.booking.id}`} className="font-medium text-teal-700 hover:underline">
                      Bandlov {inc.booking.bookingNumber} →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Ban className="h-4 w-4 text-slate-500" />
            Bloklangan foydalanuvchilar ({blocks.length})
          </h2>
          {blocks.length === 0 ? (
            <p className="text-sm text-slate-500">Hozircha bloklangan foydalanuvchilar yo&apos;q.</p>
          ) : (
            <div className="space-y-2">
              {blocks.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-[14px] bg-slate-50 px-4 py-2.5 text-sm">
                  <span>{b.blocked.fullName} ({b.blocked.city})</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await apiFetch(`/api/safety/blocks/${b.blockedId}`, { method: "DELETE" });
                      await load();
                    }}
                  >
                    Blokdan chiqarish
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
