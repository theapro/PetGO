"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatDateTimeUz } from "@/shared/format";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const { user, refreshAuth } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>("/api/notifications");
      setItems(res.notifications);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const markAllRead = async () => {
    await apiFetch("/api/notifications/read", { method: "POST", body: JSON.stringify({}) });
    await load();
    await refreshAuth();
  };

  return (
    <DashboardLayout
      title="Bildirishnomalar"
      description="Bandlovlar, shartnomalar, xabarlar va verifikatsiya yangiliklari."
      actions={
        <Button variant="outline" size="sm" onClick={markAllRead}>
          <CheckCheck className="h-4 w-4" />
          Barchasini o&apos;qilgan qilish
        </Button>
      }
    >
      {loading ? (
        <Skeleton className="h-36" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-10 w-10" />}
          title="Bildirishnomalar yo'q"
          description="Yangi bandlov, shartnoma yoki xabar kelganda shu yerda ko'rinadi."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.id}
              className={`p-4 flex flex-wrap items-center justify-between gap-4 ${
                !n.isRead ? "border-teal-200 bg-mint/30" : ""
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900">{n.title}</span>
                  {!n.isRead && <Badge variant="warning">Yangi</Badge>}
                </div>
                <p className="mt-1 text-sm text-slate-600">{n.body}</p>
                <span className="text-xs text-slate-400">{formatDateTimeUz(n.createdAt)}</span>
              </div>
              {n.linkUrl && (
                <Link href={n.linkUrl}>
                  <Button size="sm" variant="outline">Ko&apos;rish</Button>
                </Link>
              )}
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
