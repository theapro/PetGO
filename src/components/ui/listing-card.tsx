import React from "react";
import Link from "next/link";
import { MapPin, ShieldCheck, Star } from "lucide-react";
import { Avatar, Button, cn } from "@/components/ui/primitives";
import { PET_SPECIES_LABELS, PRICE_UNIT_LABELS } from "@/shared/constants";
import { formatUzs } from "@/shared/format";

export interface ListingCardData {
  id: string;
  title: string;
  description?: string;
  city: string;
  district: string;
  pricePerUnitUzs: number;
  priceUnit: string;
  acceptedSpecies: string[];
  category: { nameUz: string; slug: string };
  photos: Array<{ url: string }>;
  sitterProfile: {
    verificationStatus: string;
    averageRating: number;
    reviewCount: number;
    user: { fullName: string; avatarUrl: string | null };
  };
}

function placeholderFor(slug: string) {
  if (/walk|sayr/i.test(slug)) return "/images/listing-walking.jpg";
  if (/daycare/i.test(slug)) return "/images/listing-daycare.jpg";
  if (/cat|mush|home-visit/i.test(slug)) return "/images/listing-cats.jpg";
  return "/images/listing-boarding.jpg";
}

export function ListingCard({
  item,
  cta = "Ko'rish va band qilish",
  className,
}: {
  item: ListingCardData;
  cta?: string;
  className?: string;
}) {
  const verified = item.sitterProfile.verificationStatus === "VERIFIED";
  const photo = item.photos[0]?.url || placeholderFor(item.category.slug);
  const rating = item.sitterProfile.averageRating;

  return (
    <article
      className={cn(
        "group flex flex-col rounded-[24px] border border-slate-200/80 bg-white p-2.5 shadow-soft transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lift",
        className
      )}
    >
      <Link href={`/sitters/${item.id}`} className="relative block overflow-hidden rounded-[20px] bg-slate-100" tabIndex={-1} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo}
          alt=""
          loading="lazy"
          className="aspect-[4/3] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm">
          {item.category.nameUz}
        </span>
      </Link>

      <div className="flex flex-1 flex-col px-3 pb-2 pt-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 text-[17px] font-semibold leading-snug text-slate-900">
            <Link href={`/sitters/${item.id}`} className="transition-colors hover:text-teal-700">
              {item.title}
            </Link>
          </h3>
          {rating > 0 && (
            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-slate-800">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {rating.toFixed(1)}
              <span className="font-normal text-slate-400">({item.sitterProfile.reviewCount})</span>
            </span>
          )}
        </div>

        {item.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-500">{item.description}</p>
        )}

        <div className="mt-4 flex items-center gap-2.5">
          <Avatar src={item.sitterProfile.user.avatarUrl} name={item.sitterProfile.user.fullName} size={32} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-medium text-slate-800">
                {item.sitterProfile.user.fullName}
              </span>
              {verified && (
                <span title="Tasdiqlangan sitter" className="inline-flex items-center gap-1 rounded-full bg-mint px-2 py-0.5 text-[11px] font-medium text-teal-800">
                  <ShieldCheck className="h-3 w-3" />
                  Tasdiqlangan
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="h-3 w-3 text-slate-400" />
              <span className="truncate">
                {item.city}, {item.district}
              </span>
            </div>
          </div>
        </div>

        {item.acceptedSpecies.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {item.acceptedSpecies.map((sp) => (
              <span key={sp} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                {PET_SPECIES_LABELS[sp] || sp}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            <div className="text-lg font-semibold leading-none text-slate-900">
              {formatUzs(item.pricePerUnitUzs)}
            </div>
            <div className="mt-1 text-xs text-slate-500">{PRICE_UNIT_LABELS[item.priceUnit] || ""}</div>
          </div>
          <Link href={`/sitters/${item.id}`}>
            <Button size="sm">{cta}</Button>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="rounded-[24px] border border-slate-200/80 bg-white p-2.5">
      <div className="skeleton aspect-[4/3] w-full rounded-[20px]" />
      <div className="space-y-3 px-3 pb-3 pt-4">
        <div className="skeleton h-5 w-3/4 rounded-lg" />
        <div className="skeleton h-4 w-full rounded-lg" />
        <div className="flex items-center gap-2.5 pt-2">
          <div className="skeleton h-8 w-8 rounded-full" />
          <div className="skeleton h-4 w-32 rounded-lg" />
        </div>
        <div className="skeleton mt-4 h-9 w-full rounded-xl" />
      </div>
    </div>
  );
}
