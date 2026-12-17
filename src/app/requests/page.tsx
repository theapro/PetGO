"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, ClipboardList, MapPin, MessageSquare, Plus, Send } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import {
  AlertBox,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";
import {
  CARE_REQUEST_STATUS_LABELS,
  CITIES,
  DISTRICTS_BY_CITY,
  PET_SPECIES_LABELS,
} from "@/shared/constants";
import { formatDateUz, formatUzs } from "@/shared/format";

interface CareRequestItem {
  id: string;
  title: string;
  description: string;
  species: string;
  city: string;
  district: string;
  startDate: string;
  endDate: string;
  budgetUzs: number | null;
  status: string;
  isDemo: boolean;
  category: { id: string; nameUz: string };
  owner: { id: string; fullName: string; city: string; district: string | null };
  responses: Array<{
    id: string;
    proposedPriceUzs: number;
    message: string;
    status: string;
    sitter: {
      id: string;
      fullName: string;
      city: string;
      district: string | null;
      sitterProfile: { verificationStatus: string; averageRating: number; yearsExperience: number } | null;
    };
  }>;
}

export default function OwnerRequestsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [requests, setRequests] = useState<CareRequestItem[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; nameUz: string }>>([]);
  const [pets, setPets] = useState<Array<{ id: string; name: string; species: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [cityFilter, setCityFilter] = useState("");
  const [speciesFilter, setSpeciesFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [species, setSpecies] = useState("DOG");
  const [petIds, setPetIds] = useState<string[]>([]);
  const [city, setCity] = useState<string>(CITIES[0]);
  const [district, setDistrict] = useState("Chilonzor");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [budgetUzs, setBudgetUzs] = useState("300000");

  const [activeRespondId, setActiveRespondId] = useState<string | null>(null);
  const [proposedPriceUzs, setProposedPriceUzs] = useState("280000");
  const [responseMsg, setResponseMsg] = useState("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (cityFilter) sp.set("city", cityFilter);
      if (speciesFilter) sp.set("species", speciesFilter);
      const [reqData, homeData] = await Promise.all([
        apiFetch<{ requests: CareRequestItem[] }>(`/api/care-requests?${sp.toString()}`),
        apiFetch<{ categories: Array<{ id: string; nameUz: string }> }>("/api/public/home"),
      ]);
      setRequests(reqData.requests);
      setCategories(homeData.categories);
      if (homeData.categories.length > 0 && !categoryId) {
        setCategoryId(homeData.categories[0].id);
      }
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [cityFilter, speciesFilter, categoryId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ pets: Array<{ id: string; name: string; species: string }> }>("/api/pets")
      .then((d) => {
        setPets(d.pets);
        if (d.pets.length > 0) {
          setPetIds((prev) => (prev.length === 0 ? [d.pets[0].id] : prev));
        }
      })
      .catch(() => {});
  }, [user]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch("/api/care-requests", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          title,
          description,
          petIds,
          species,
          city,
          district,
          startDate,
          endDate,
          budgetUzs: budgetUzs ? Number(budgetUzs) : null,
        }),
      });
      setShowCreate(false);
      setTitle("");
      setDescription("");
      setFeedback({ type: "success", text: "Parvarish so'rovingiz muvaffaqiyatli e'lon qilindi." });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiClientError ? err.message : "So'rov yaratib bo'lmadi.",
      });
    }
  };

  const handleRespond = async (requestId: string) => {
    setFeedback(null);
    try {
      await apiFetch(`/api/care-requests/${requestId}/responses`, {
        method: "POST",
        body: JSON.stringify({
          proposedPriceUzs: Number(proposedPriceUzs),
          message: responseMsg,
        }),
      });
      setActiveRespondId(null);
      setResponseMsg("");
      setFeedback({
        type: "success",
        text: "Taklifingiz yuborildi va egasi bilan xavfsiz chat ochildi.",
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiClientError ? err.message : "Taklif yuborilmadi.",
      });
    }
  };

  const handleResponseDecision = async (
    requestId: string,
    responseId: string,
    status: "SHORTLISTED" | "ACCEPTED" | "DECLINED"
  ) => {
    try {
      await apiFetch(`/api/care-requests/${requestId}/responses/${responseId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setFeedback({ type: "success", text: "Taklif holati yangilandi." });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiClientError ? err.message : "Holat yangilanmadi.",
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="warning">Egalar so&apos;rovlari taxtasi</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Pet egalarining parvarish so&apos;rovlari
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Bu bo&apos;limda uy hayvonlari egalari o&apos;z ehtiyojlarini joylaydi, sitterlar esa taklif
            yuboradi. Shaxsiy telefon raqamlar oshkor qilinmaydi — aloqa faqat PetGO chat orqali.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/search">
            <Button variant="outline">Sitter e&apos;lonlarini ko&apos;rish</Button>
          </Link>
          <Button
            onClick={() => {
              if (!user) router.push("/login");
              else setShowCreate((p) => !p);
            }}
          >
            <Plus className="h-4 w-4" />
            So&apos;rov joylash
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="mt-4">
          <AlertBox variant={feedback.type}>{feedback.text}</AlertBox>
        </div>
      )}

      {showCreate && user && (
        <Card className="mt-6 p-6 border-teal-200">
          <h2 className="text-lg font-bold text-slate-900">Yangi parvarish so&apos;rovi joylash</h2>
          <form onSubmit={handleCreateRequest} className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Sarlavha</label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masalan: 3 kunga mushugimga qarovchi kerak"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Xizmat turi</label>
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameUz}
                  </option>
                ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Batafsil tavsif</label>
              <Textarea
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Hayvon odatlari, ovqatlanish va parvarish talablarini yozing..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Uy hayvoni</label>
              {pets.length === 0 ? (
                <p className="text-xs text-red-600">
                  Avval kabinetdan kamida bitta hayvon profili yarating.
                </p>
              ) : (
                <Select
                  value={petIds[0] || ""}
                  onChange={(e) => {
                    const selected = pets.find((p) => p.id === e.target.value);
                    setPetIds(e.target.value ? [e.target.value] : []);
                    if (selected) setSpecies(selected.species);
                  }}
                >
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({PET_SPECIES_LABELS[p.species] || p.species})
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Byudjet (UZS)</label>
              <Input
                type="number"
                value={budgetUzs}
                onChange={(e) => setBudgetUzs(e.target.value)}
                placeholder="300000"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Shahar</label>
                <Select
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setDistrict((DISTRICTS_BY_CITY[e.target.value] || ["Markaz"])[0]);
                  }}
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tuman</label>
                <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
                  {(DISTRICTS_BY_CITY[city] || ["Markaz"]).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Boshlanish</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tugash</label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Bekor qilish
              </Button>
              <Button type="submit" disabled={petIds.length === 0}>
                E&apos;lon qilish
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filters */}
      <div className="mt-6 flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <Select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="w-44"
        >
          <option value="">Barcha shaharlar</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select
          value={speciesFilter}
          onChange={(e) => setSpeciesFilter(e.target.value)}
          className="w-44"
        >
          <option value="">Barcha hayvonlar</option>
          {Object.entries(PET_SPECIES_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </div>

      {/* Request Cards */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="h-40 animate-pulse rounded-xl bg-slate-200/70" />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-10 w-10" />}
            title="Hozircha faol so'rovlar yo'q"
            description="Birinchi bo'lib uy hayvoningiz uchun parvarish so'rovini joylang."
          />
        ) : (
          requests.map((reqItem) => {
            const isOwner = user?.id === reqItem.owner.id;
            return (
              <Card key={reqItem.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="info">{reqItem.category.nameUz}</Badge>
                      <Badge variant="default">
                        {PET_SPECIES_LABELS[reqItem.species] || reqItem.species}
                      </Badge>
                      <Badge variant={reqItem.status === "OPEN" ? "success" : "warning"}>
                        {CARE_REQUEST_STATUS_LABELS[reqItem.status] || reqItem.status}
                      </Badge>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900">{reqItem.title}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span>Egasi: {reqItem.owner.fullName}</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {reqItem.city}, {reqItem.district}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDateUz(reqItem.startDate)} – {formatDateUz(reqItem.endDate)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Taxminiy byudjet</div>
                    <div className="text-lg font-bold text-teal-700">
                      {reqItem.budgetUzs ? formatUzs(reqItem.budgetUzs) : "Kelishiladi"}
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-sm text-slate-700">{reqItem.description}</p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="text-xs text-slate-500">
                    Kelib tushgan takliflar: <strong>{reqItem.responses.length}</strong>
                  </div>

                  {!isOwner && (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          if (!user) router.push("/login");
                          else setActiveRespondId(activeRespondId === reqItem.id ? null : reqItem.id);
                        }}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Taklif yuborish
                      </Button>
                    </div>
                  )}
                </div>

                {activeRespondId === reqItem.id && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Taklif narxi (UZS)
                        </label>
                        <Input
                          type="number"
                          value={proposedPriceUzs}
                          onChange={(e) => setProposedPriceUzs(e.target.value)}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Xabar (egasi bilan ichki chatga ham tushadi)
                        </label>
                        <Input
                          value={responseMsg}
                          onChange={(e) => setResponseMsg(e.target.value)}
                          placeholder="Tajribangiz va shartlaringizni yozing..."
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => setActiveRespondId(null)}>
                        Bekor
                      </Button>
                      <Button size="sm" onClick={() => handleRespond(reqItem.id)}>
                        Taklifni yuborish
                      </Button>
                    </div>
                  </div>
                )}

                {reqItem.responses.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {reqItem.responses.map((resp) => (
                      <div
                        key={resp.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {resp.sitter.fullName} • {formatUzs(resp.proposedPriceUzs)}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">{resp.message}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge>{resp.status}</Badge>
                          {isOwner && resp.status === "PENDING" && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleResponseDecision(reqItem.id, resp.id, "SHORTLISTED")}
                              >
                                Saralash
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleResponseDecision(reqItem.id, resp.id, "ACCEPTED")}
                              >
                                Qabul qilish
                              </Button>
                            </>
                          )}
                          {isOwner && (
                            <Link href="/messages">
                              <Button size="sm" variant="ghost">
                                <MessageSquare className="h-3.5 w-3.5" />
                                Chat
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
