"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MessageSquare, RefreshCw, Send } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Badge, Button, Card, EmptyState, Input, cn } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatDateTimeUz } from "@/shared/format";

interface ConvoItem {
  id: string;
  subject: string | null;
  booking: { id: string; bookingNumber: string; status: string } | null;
  careRequest: { id: string; title: string; status: string } | null;
  otherUser: { id: string; fullName: string; avatarUrl: string | null; city: string } | null;
  lastMessage: { body: string; createdAt: string } | null;
  unread: boolean;
}

interface MessageItem {
  id: string;
  senderId: string;
  body: string;
  isSystem: boolean;
  createdAt: string;
  sender: { id: string; fullName: string };
}

export function MessagesWorkspace() {
  const searchParams = useSearchParams();
  const { user, refreshAuth } = useAuth();

  const [convos, setConvos] = useState<ConvoItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("conversationId"));
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const loadConvos = useCallback(async () => {
    const res = await apiFetch<{ conversations: ConvoItem[] }>("/api/conversations");
    setConvos(res.conversations);
    setSelectedId((prev) => prev || res.conversations[0]?.id || null);
  }, []);

  const loadMessages = useCallback(
    async (convoId: string, syncBadges = false) => {
      const res = await apiFetch<{ messages: MessageItem[] }>(`/api/conversations/${convoId}/messages`, {
        cache: "no-store",
      });
      setMessages(res.messages);
      if (syncBadges) await refreshAuth();
    },
    [refreshAuth]
  );

  useEffect(() => {
    if (user) void loadConvos();
  }, [user, loadConvos]);

  useEffect(() => {
    if (!user || !selectedId) return;
    void loadMessages(selectedId, true);
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void loadMessages(selectedId, false);
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [user, selectedId, loadMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !body.trim()) return;
    setSending(true);
    try {
      await apiFetch(`/api/conversations/${selectedId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: body.trim() }),
      });
      setBody("");
      await loadMessages(selectedId);
      await loadConvos();
    } finally {
      setSending(false);
    }
  };

  const selected = convos.find((c) => c.id === selectedId) || null;

  if (convos.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquare className="h-9 w-9" />}
        title="Hozircha suhbatlar yo'q"
        description="Bandlov yaratganingizda yoki sitter bilan muloqot boshlaganingizda barcha yozishmalar shu yerda ko'rinadi."
      />
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <Card className="p-3 lg:col-span-4 space-y-1.5 max-h-[600px] overflow-y-auto">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-xs font-semibold text-slate-500">Suhbatlar ({convos.length})</span>
          <button
            type="button"
            onClick={() => void loadConvos()}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Yangilash"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
        {convos.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedId(c.id)}
            className={cn(
              "w-full rounded-[16px] p-3 text-left transition",
              c.id === selectedId ? "bg-mint text-teal-900" : "hover:bg-slate-50 text-slate-700"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold">{c.otherUser?.fullName || c.subject || "Suhbat"}</span>
              {c.unread && <Badge variant="warning">Yangi</Badge>}
            </div>
            {c.subject && <div className="mt-0.5 truncate text-[11px] text-slate-500">{c.subject}</div>}
            {c.lastMessage && (
              <div className="mt-1 truncate text-xs text-slate-500">{c.lastMessage.body}</div>
            )}
          </button>
        ))}
      </Card>

      <Card className="flex flex-col lg:col-span-8 h-[600px] overflow-hidden">
        {selected ? (
          <>
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  {selected.otherUser?.fullName || selected.subject}
                </div>
                {selected.booking && (
                  <Link href={`/bookings/${selected.booking.id}`} className="text-xs text-teal-700 hover:underline">
                    Bandlov {selected.booking.bookingNumber} →
                  </Link>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/40">
              {messages.map((m) => {
                const mine = m.senderId === user?.id;
                if (m.isSystem) {
                  return (
                    <div key={m.id} className="text-center text-xs text-slate-400 py-1">
                      {m.body}
                    </div>
                  );
                }
                return (
                  <div key={m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
                    <div
                      className={cn(
                        "max-w-[78%] rounded-[18px] px-4 py-2.5 text-sm leading-relaxed",
                        mine ? "bg-teal-700 text-white" : "bg-white border border-slate-200/80 text-slate-800"
                      )}
                    >
                      {m.body}
                    </div>
                    <span className="mt-1 px-1 text-[10px] text-slate-400">
                      {formatDateTimeUz(m.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-100 p-3.5 bg-white">
              <Input
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Xabar yozing..."
                className="flex-1"
              />
              <Button type="submit" disabled={sending || !body.trim()}>
                <Send className="h-4 w-4" />
                Yuborish
              </Button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
            Suhbatni tanlang
          </div>
        )}
      </Card>
    </div>
  );
}
