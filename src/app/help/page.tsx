"use client";

import React, { useState } from "react";
import { HelpCircle, Send } from "lucide-react";
import { AlertBox, Button, Card, Input, Textarea } from "@/components/ui/primitives";
import { ApiClientError, apiFetch } from "@/lib/api";

const FAQS = [
  {
    q: "PetGO hayvon sotish platformasimi?",
    a: "Yo'q. PetGO faqat uy hayvonlarini parvarish qilish, sayr qildirish va vaqtinchalik uy mehmonxonasi xizmatlari uchun bozor.",
  },
  {
    q: "Bitta akkauntda ham egasi, ham sitter bo'la olamanmi?",
    a: "Ha! Shaxsiy kabinetingizda Pet egasi va Pet-sitter rejimlarini bir bosishda almashtirishingiz mumkin.",
  },
  {
    q: "Demo rejimida haqiqiy pul yechiladimi?",
    a: "Yo'q. Demo rejimida barcha to'lovlar, SMS xabarnomalar va sug'urta paketlari sandbox/sinov tarzida ishlaydi.",
  },
  {
    q: "Sitterlar qanday tekshiriladi?",
    a: "Har bir sitter shaxsiy hujjat va manzil verifikatsiyasidan o'tadi. Tasdiqlanmagan sitterlar 'Tasdiqlangan' belgisini olmaydi.",
  },
];

export default function HelpPage() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/api/public/support", {
        method: "POST",
        body: JSON.stringify({ name, contact, subject, message }),
      });
      setSent(true);
      setSubject("");
      setMessage("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Yuborishda xatolik.");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Yordam va Qo&apos;llab-quvvatlash</h1>
        <p className="mt-2 text-sm text-slate-600">
          Ko&apos;p so&apos;raladigan savollar va qo&apos;llab-quvvatlash xizmatiga murojaat.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {FAQS.map((item) => (
          <Card key={item.q} className="p-5">
            <div className="flex items-start gap-2 font-semibold text-slate-900">
              <HelpCircle className="h-5 w-5 shrink-0 text-teal-700 mt-0.5" />
              <span>{item.q}</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">{item.a}</p>
          </Card>
        ))}
      </div>

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-900">Qo&apos;llab-quvvatlash xizmatiga yozish</h2>
        {sent && (
          <div className="mt-3">
            <AlertBox variant="success">
              Murojaatingiz qabul qilindi! Tez orada javob beramiz.
            </AlertBox>
          </div>
        )}
        {error && (
          <div className="mt-3">
            <AlertBox variant="error">{error}</AlertBox>
          </div>
        )}
        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Ismingiz</label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Telefon yoki email</label>
            <Input required value={contact} onChange={(e) => setContact(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">Mavzu</label>
            <Input required value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">Xabar matni</label>
            <Textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <Button type="submit">
              <Send className="h-4 w-4" />
              Murojaat yuborish
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
