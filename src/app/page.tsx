"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ClipboardList, Home, PawPrint, Search, ShieldCheck, Sparkles, Sun } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Button, Input, Select } from "@/components/ui/primitives";
import { ListingCard, ListingCardSkeleton, type ListingCardData } from "@/components/ui/listing-card";
import { apiFetch } from "@/lib/api";
import { CITIES, PET_SPECIES_LABELS } from "@/shared/constants";

interface HomePayload {
  demoMode: boolean;
  categories: Array<{ id: string; slug: string; nameUz: string; descriptionUz: string | null; icon: string }>;
  featuredListings: Array<ListingCardData & { id: string }>;
  stats: {
    publishedListings: number;
    verifiedSitters: number;
    completedBookings: number;
  };
}

const STEPS = [
  {
    n: "01",
    title: "Mos sitterni toping",
    text: "Tuman, sana, hayvon turi va narx bo'yicha qidiring yoki o'z parvarish so'rovingizni e'lon qiling.",
  },
  {
    n: "02",
    title: "Xavfsiz band qiling",
    text: "Sitter bilan platforma ichidagi chatda gaplashing, parvarish ko'rsatmalarini ulashing va shaffof narx bilan band qiling.",
  },
  {
    n: "03",
    title: "Xotirjam bo'ling",
    text: "Bandlov holatini kuzating, hisobotlar oling va xizmat yakunida halol baho qoldiring.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user, demoMode } = useAuth();
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [city, setCity] = useState("Toshkent");
  const [category, setCategory] = useState("");
  const [species, setSpecies] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    apiFetch<HomePayload>("/api/public/home")
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city) params.set("city", city);
    if (category) params.set("category", category);
    if (species) params.set("species", species);
    if (q.trim()) params.set("q", q.trim());
    router.push(`/search?${params.toString()}`);
  };

  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-[1240px] px-4 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <div className="animate-fade-up py-4 lg:py-10">
            <span className="inline-flex items-center gap-2 rounded-full bg-mint px-3.5 py-1.5 text-[13px] font-medium text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              Ishonchli pet-sitting xizmatlari bozori
            </span>
            <h1 className="mt-5 text-[34px] font-semibold leading-[1.12] text-slate-900 sm:text-5xl">
              Uy hayvoningiz siz yo&apos;qligingizda ham mehrli qo&apos;llarda bo&apos;lsin
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-500 sm:text-[17px]">
              PetGO — tekshirilgan pet-sitterlar, uyda parvarish, kundalik sayr va egalar so&apos;rovlarini birlashtiruvchi
              O&apos;zbekistondagi ishonchli xizmat platformasi.
            </p>

            <form
              onSubmit={handleSearch}
              className="mt-8 grid gap-2.5 rounded-[24px] border border-slate-200/80 bg-white p-3 shadow-soft sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]"
            >
              <Select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Shahar" className="border-transparent bg-slate-50">
                <option value="">Barcha shaharlar</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Xizmat turi" className="border-transparent bg-slate-50">
                <option value="">Barcha xizmatlar</option>
                {data?.categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.nameUz}
                  </option>
                ))}
              </Select>
              <Select value={species} onChange={(e) => setSpecies(e.target.value)} aria-label="Hayvon turi" className="border-transparent bg-slate-50">
                <option value="">Hayvon turi</option>
                {Object.entries(PET_SPECIES_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
              <Button type="submit" className="w-full sm:col-span-2 xl:col-span-1">
                <Search className="h-4 w-4" />
                Sitter topish
              </Button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {!user && demoMode && (
                <Link href="/login">
                  <Button variant="amber" size="lg">
                    <Sparkles className="h-4 w-4" />
                    Demo sifatida kirish
                  </Button>
                </Link>
              )}
              <Link href="/requests">
                <Button variant="outline" size="lg">
                  <ClipboardList className="h-4 w-4" />
                  Parvarish so&apos;rovi joylash
                </Button>
              </Link>
            </div>
          </div>

          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white p-2.5 shadow-lift">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero-pets.jpg"
                alt="PetGO parvarish platformasi"
                className="aspect-[8/7] w-full rounded-[22px] object-cover"
              />
            </div>
            <div className="mx-4 -mt-8 grid grid-cols-3 divide-x divide-slate-100 rounded-[20px] border border-slate-200/80 bg-white/95 py-4 shadow-md backdrop-blur sm:mx-8">
              {[
                { v: data?.stats.verifiedSitters ?? "2+", l: "Tasdiqlangan sitter" },
                { v: data?.stats.publishedListings ?? "3+", l: "Faol e'lon" },
                { v: "UZS", l: "Shaffof narxlar" },
              ].map((s) => (
                <div key={s.l} className="px-3 text-center">
                  <div className="text-xl font-semibold text-teal-700">{s.v}</div>
                  <div className="mt-0.5 text-[11px] leading-tight text-slate-500 sm:text-xs">{s.l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-[1240px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900 sm:text-[28px]">Mashhur xizmat turlari</h2>
            <p className="mt-1.5 text-[15px] text-slate-500">Uy hayvoningiz ehtiyojiga mos parvarish turini tanlang.</p>
          </div>
          <Link href="/search" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
            Barcha e&apos;lonlarni ko&apos;rish
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.categories || []).map((cat, i) => {
            const categoryPhoto =
              cat.slug === "walking"
                ? "/images/listing-walking.jpg"
                : cat.slug === "daycare"
                  ? "/images/listing-daycare.jpg"
                  : cat.slug === "home-visit"
                    ? "/images/listing-cats.jpg"
                    : "/images/listing-boarding.jpg";
            return (
              <Link
                key={cat.id}
                href={`/search?category=${cat.slug}`}
                className={`group overflow-hidden rounded-[24px] border border-slate-200/80 p-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift ${
                  i % 4 === 1 ? "bg-butter-soft" : i % 4 === 2 ? "bg-peach-soft" : "bg-white"
                } ${i % 4 === 0 ? "" : "border-transparent"}`}
              >
                <div className="relative overflow-hidden rounded-[18px] bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={categoryPhoto}
                    alt={cat.nameUz}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                  <div className="absolute bottom-2.5 left-2.5 flex h-9 w-9 items-center justify-center rounded-[12px] bg-white/95 text-teal-700 shadow-sm backdrop-blur">
                    {cat.icon === "home" ? (
                      <Home className="h-[17px] w-[17px]" />
                    ) : cat.icon === "sun" ? (
                      <Sun className="h-[17px] w-[17px]" />
                    ) : (
                      <PawPrint className="h-[17px] w-[17px]" />
                    )}
                  </div>
                </div>
                <div className="px-2 pb-2 pt-4">
                  <h3 className="font-semibold text-slate-900">{cat.nameUz}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{cat.descriptionUz}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto max-w-[1240px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900 sm:text-[28px]">Tavsiya etilgan sitterlar</h2>
            <p className="mt-1.5 text-[15px] text-slate-500">
              Moderatsiyadan o&apos;tgan va egalar tomonidan yuqori baholangan mutaxassislar.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && router.push(`/search?q=${encodeURIComponent(q)}`)}
              placeholder="Tuman yoki ism bo'yicha..."
              className="w-52"
            />
            <Button variant="outline" onClick={() => router.push(`/search?q=${encodeURIComponent(q)}`)}>
              Qidirish
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="mt-7 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <ListingCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="mt-7 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {(data?.featuredListings || []).map((item) => (
              <ListingCard key={item.id} item={item} cta="Batafsil" />
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-[1240px] px-4 pt-24 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-semibold text-slate-900 sm:text-[28px]">PetGO qanday ishlaydi?</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-[24px] border border-slate-200/80 bg-white p-7 shadow-soft">
              <div className="text-sm font-semibold tracking-wider text-teal-700">{s.n}</div>
              <h3 className="mt-3 text-lg font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{s.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col gap-5 rounded-[28px] bg-mint px-7 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Bir akkaunt — ikki imkoniyat (Egasi + Sitter)</h3>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
              Shaxsiy kabinetingizda Pet egasi va Pet-sitter rejimlarini bir bosishda almashtirishingiz mumkin.
            </p>
          </div>
          <Link href="/login" className="shrink-0">
            <Button size="lg">Hozir sinab ko&apos;rish</Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
