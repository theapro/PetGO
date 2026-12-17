"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { Button, EmptyState, Input, Modal, Select } from "@/components/ui/primitives";
import { ListingCard, ListingCardSkeleton, type ListingCardData } from "@/components/ui/listing-card";
import { apiFetch } from "@/lib/api";
import { CITIES, DISTRICTS_BY_CITY, PET_SIZE_LABELS, PET_SPECIES_LABELS } from "@/shared/constants";

interface ListingItem extends ListingCardData {
  description: string;
  acceptedSizes: string[];
  sitterProfile: ListingCardData["sitterProfile"] & { id: string; yearsExperience: number };
}

interface SearchResponse {
  items: ListingItem[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="mb-1.5 block text-xs font-medium text-slate-500">{children}</label>;
}

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [city, setCity] = useState(searchParams.get("city") || "");
  const [district, setDistrict] = useState(searchParams.get("district") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "");
  const [species, setSpecies] = useState(searchParams.get("species") || "");
  const [size, setSize] = useState(searchParams.get("size") || "");
  const [startDate, setStartDate] = useState(searchParams.get("startDate") || "");
  const [endDate, setEndDate] = useState(searchParams.get("endDate") || "");
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [minRating, setMinRating] = useState(searchParams.get("minRating") || "");
  const [verifiedOnly, setVerifiedOnly] = useState(searchParams.get("verifiedOnly") === "true");
  const [sort, setSort] = useState(searchParams.get("sort") || "recommended");
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [page, setPage] = useState(Number(searchParams.get("page") || 1));
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Array<{ slug: string; nameUz: string }>>([]);

  useEffect(() => {
    apiFetch<{ categories: Array<{ slug: string; nameUz: string }> }>("/api/public/home")
      .then((d) => setCategories(d.categories))
      .catch(() => {});
  }, []);

  const fetchResults = useCallback(async (paramsString: string) => {
    setLoading(true);
    try {
      const data = await apiFetch<SearchResponse>(`/api/public/listings?${paramsString}`);
      setResults(data);
    } catch {
      setResults({ items: [], pagination: { total: 0, page: 1, limit: 12, totalPages: 1 } });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(searchParams.toString());
    void fetchResults(sp.toString());
  }, [searchParams, fetchResults]);

  const applyFilters = (nextPage = 1) => {
    const params = new URLSearchParams();
    if (city) params.set("city", city);
    if (district) params.set("district", district);
    if (category) params.set("category", category);
    if (species) params.set("species", species);
    if (size) params.set("size", size);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (minRating) params.set("minRating", minRating);
    if (verifiedOnly) params.set("verifiedOnly", "true");
    if (sort && sort !== "recommended") params.set("sort", sort);
    if (q.trim()) params.set("q", q.trim());
    if (nextPage > 1) params.set("page", String(nextPage));
    setPage(nextPage);
    setFiltersOpen(false);
    router.push(`/search?${params.toString()}`);
  };

  const resetFilters = () => {
    setCity("");
    setDistrict("");
    setCategory("");
    setSpecies("");
    setSize("");
    setStartDate("");
    setEndDate("");
    setMinPrice("");
    setMaxPrice("");
    setMinRating("");
    setVerifiedOnly(false);
    setSort("recommended");
    setQ("");
    setPage(1);
    setFiltersOpen(false);
    router.push("/search");
  };

  const districts = city ? DISTRICTS_BY_CITY[city] || [] : [];

  const activeCount = [city, district, category, species, size, startDate, endDate, minPrice, maxPrice, minRating, q.trim()].filter(Boolean).length + (verifiedOnly ? 1 : 0);

  const filterFields = (
    <div className="space-y-5">
      <div>
        <FieldLabel>Qidiruv so&apos;zi</FieldLabel>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyFilters(1)}
            placeholder="Sitter ismi, tuman..."
            className="pl-10"
          />
        </div>
      </div>

      <div>
        <FieldLabel>Xizmat turi</FieldLabel>
        <Select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Barcha xizmatlar</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.nameUz}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-3">
        <div>
          <FieldLabel>Shahar</FieldLabel>
          <Select
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setDistrict("");
            }}
          >
            <option value="">Barcha shaharlar</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
        {districts.length > 0 && (
          <div className="animate-fade-up">
            <FieldLabel>Tuman</FieldLabel>
            <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">Barcha tumanlar</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel>Hayvon turi</FieldLabel>
          <Select value={species} onChange={(e) => setSpecies(e.target.value)}>
            <option value="">Barchasi</option>
            {Object.entries(PET_SPECIES_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <FieldLabel>O&apos;lchami</FieldLabel>
          <Select value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="">Barchasi</option>
            {Object.entries(PET_SIZE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.split(" ")[0]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-3">
        <div>
          <FieldLabel>Boshlanish</FieldLabel>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div>
          <FieldLabel>Tugash</FieldLabel>
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      </div>

      <div>
        <FieldLabel>Narx oralig&apos;i (UZS)</FieldLabel>
        <div className="grid grid-cols-2 gap-3">
          <Input type="number" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="Dan 50 000" />
          <Input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Gacha 300 000" />
        </div>
      </div>

      <div>
        <FieldLabel>Minimal reyting</FieldLabel>
        <Select value={minRating} onChange={(e) => setMinRating(e.target.value)}>
          <option value="">Istalgan reyting</option>
          <option value="4.5">4.5+ yulduz</option>
          <option value="4.0">4.0+ yulduz</option>
        </Select>
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[16px] bg-mint/70 px-4 py-3 text-sm font-medium text-teal-900 transition hover:bg-mint">
        Faqat tasdiqlangan sitterlar
        <input
          type="checkbox"
          checked={verifiedOnly}
          onChange={(e) => setVerifiedOnly(e.target.checked)}
          className="h-[18px] w-[18px] rounded-md"
        />
      </label>

      <div className="space-y-2 pt-1">
        <Button className="w-full" size="lg" onClick={() => applyFilters(1)}>
          <Search className="h-4 w-4" />
          Natijalarni ko&apos;rish
        </Button>
        <button
          type="button"
          onClick={resetFilters}
          className="flex w-full items-center justify-center gap-1.5 rounded-[14px] py-2.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Filtrlarni tozalash
        </button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-8 pt-8 sm:px-6 lg:px-8 lg:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-[28px] font-semibold text-slate-900 sm:text-4xl">
            Uy hayvoningiz uchun mehribon sitter toping
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-slate-500">
            Faqat tasdiqlangan va chop etilgan xizmat e&apos;lonlari ko&apos;rsatiladi.
          </p>
        </div>
        <Link
          href="/requests"
          className="group inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 transition hover:text-teal-800"
        >
          Egalar parvarish so&apos;rovlari
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        {/* Filters (desktop) */}
        <aside className="hidden rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-soft lg:sticky lg:top-24 lg:block">
          <div className="mb-5 flex items-center gap-2 text-[15px] font-semibold text-slate-900">
            <SlidersHorizontal className="h-4 w-4 text-teal-700" />
            Filtrlar
            {activeCount > 0 && (
              <span className="rounded-full bg-mint px-2 py-0.5 text-xs font-medium text-teal-800">{activeCount}</span>
            )}
          </div>
          {filterFields}
        </aside>

        {/* Results */}
        <div className="min-w-0 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm text-slate-500">
              <span className="font-semibold text-slate-900">{results?.pagination.total ?? 0}</span> ta xizmat e&apos;loni
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setFiltersOpen(true)}>
                <SlidersHorizontal className="h-4 w-4" />
                Filtrlar{activeCount > 0 ? ` · ${activeCount}` : ""}
              </Button>
              <Select
                aria-label="Saralash"
                value={sort}
                onChange={(e) => {
                  const nextSort = e.target.value;
                  setSort(nextSort);
                  const params = new URLSearchParams(searchParams.toString());
                  params.set("sort", nextSort);
                  router.push(`/search?${params.toString()}`);
                }}
                className="h-9 w-44 rounded-[12px] text-[13px]"
              >
                <option value="recommended">Tavsiya etilgan</option>
                <option value="rating_desc">Yuqori reyting</option>
                <option value="price_asc">Arzon narx avval</option>
                <option value="price_desc">Qimmat narx avval</option>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <ListingCardSkeleton key={i} />
              ))}
            </div>
          ) : !results || results.items.length === 0 ? (
            <EmptyState
              title="Mos sitter topilmadi"
              description="Tanlangan filtrlar bo'yicha hozircha faol e'lon topilmadi. Filtrlarni yumshatib qayta urinib ko'ring."
              action={
                <Button variant="outline" onClick={resetFilters}>
                  Barcha filtrlarni tozalash
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2">
                {results.items.map((item, i) => (
                  <div key={item.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}>
                    <ListingCard item={item} className="h-full" />
                  </div>
                ))}
              </div>

              {results.pagination.totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-6">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => applyFilters(page - 1)}>
                    <ChevronLeft className="h-4 w-4" />
                    Oldingi
                  </Button>
                  <span className="text-sm text-slate-500">
                    {page} / {results.pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= results.pagination.totalPages}
                    onClick={() => applyFilters(page + 1)}
                  >
                    Keyingi
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Filters (mobile drawer) */}
      <Modal open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtrlar">
        <div className="pb-4">{filterFields}</div>
      </Modal>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto grid max-w-[1240px] gap-6 p-8 sm:grid-cols-2">
          <ListingCardSkeleton />
          <ListingCardSkeleton />
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
