"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatDateUz } from "@/shared/format";

interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  author?: { fullName: string };
  targetSitter?: { fullName: string };
  booking: { id: string; bookingNumber: string; listing: { title: string } };
}

export function ReviewsWorkspace({ mode }: { mode: "owner" | "sitter" }) {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ authored: ReviewItem[]; received: ReviewItem[] }>("/api/me/reviews")
      .then((d) => setItems(mode === "owner" ? d.authored : d.received))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [mode]);

  if (loading) return <Skeleton className="h-36" />;

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Star className="h-9 w-9" />}
        title={mode === "owner" ? "Hali sharh qoldirmagansiz" : "Hozircha mijoz sharhlari yo'q"}
        description={
          mode === "owner"
            ? "Yakunlangan bandlov sahifasidan sitterning xizmatiga baho qoldirishingiz mumkin."
            : "Yakunlangan parvarish xizmatlaridan so'ng egalar qoldirgan baholar shu yerda ko'rinadi."
        }
      />
    );
  }

  const avg = items.reduce((s, r) => s + r.rating, 0) / items.length;

  return (
    <div className="space-y-4">
      <Card className="p-5 flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-500">
            {mode === "owner" ? "Qoldirilgan sharhlar" : "O'rtacha reyting"}
          </div>
          <div className="mt-1 flex items-center gap-2 text-2xl font-semibold text-slate-900">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            {avg.toFixed(1)}
            <span className="text-sm font-normal text-slate-500">({items.length} ta sharh)</span>
          </div>
        </div>
      </Card>

      <div className="space-y-3">
        {items.map((r) => (
          <Card key={r.id} className="p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-slate-900">
                {mode === "owner" ? `Sitter: ${r.targetSitter?.fullName}` : `Mijoz: ${r.author?.fullName}`}
              </div>
              <div className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {r.rating}.0
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">{r.comment}</p>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{r.booking.listing.title} ({r.booking.bookingNumber}) · {formatDateUz(r.createdAt)}</span>
              <Link href={`/bookings/${r.booking.id}`} className="text-teal-700 font-medium hover:underline">
                Bandlov →
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
