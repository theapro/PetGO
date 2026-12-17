import React from "react";
import Link from "next/link";
import { Logo } from "@/components/layout/navbar";

const linkClass = "text-slate-600 transition-colors hover:text-teal-700";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200/70 bg-white/60">
      <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-500">
              O&apos;zbekistonda uy hayvonlari egalari va ishonchli pet-sitterlarni bog&apos;lovchi
              xizmatlar bozori. Hayvon sotish platformasi emas.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Platforma</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/search" className={linkClass}>Sitterlarni qidirish</Link></li>
              <li><Link href="/requests" className={linkClass}>Egalar parvarish so&apos;rovlari</Link></li>
              <li><Link href="/login" className={linkClass}>Demo sifatida kirish</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Xavfsizlik va huquqiy</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/safety" className={linkClass}>Xavfsizlik va bekor qilish</Link></li>
              <li><Link href="/terms" className={linkClass}>Foydalanish shartlari</Link></li>
              <li><Link href="/privacy" className={linkClass}>Maxfiylik siyosati</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Aloqa va boshqaruv</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/help" className={linkClass}>Yordam / Savollar</Link></li>
              <li><Link href="/admin/login" className={linkClass}>Admin panelga kirish</Link></li>
              <li className="text-xs text-slate-400">Asia/Tashkent · UZS</li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-slate-200/70 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 PetGO. Barcha huquqlar himoyalangan.</span>
          <span>Demo rejim: haqiqiy to&apos;lovlar, SMS yoki sug&apos;urta rasmiylashtirilmaydi.</span>
        </div>
      </div>
    </footer>
  );
}
