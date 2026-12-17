"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  PawPrint,
  Shield,
  ShieldCheck,
  User,
  UserCog,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Avatar, Button, cn } from "@/components/ui/primitives";

const PUBLIC_NAV = [
  { href: "/search", label: "Sitter topish" },
  { href: "/requests", label: "Egalar so'rovlari" },
  { href: "/safety", label: "Xavfsizlik" },
  { href: "/help", label: "Yordam" },
];

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" className={cn("group flex items-center gap-2.5", className)} aria-label="PetGO bosh sahifa">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] bg-teal-700 text-white shadow-[0_6px_14px_-6px_rgba(24,125,112,0.55)] transition-transform duration-300 group-hover:-rotate-6">
        <PawPrint className="h-[17px] w-[17px]" strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="text-[18px] font-semibold tracking-tight text-slate-900">
          Pet<span className="text-teal-700">GO</span>
        </span>
      )}
    </Link>
  );
}

/**
 * Clean horizontal navbar exclusively for Public Website pages.
 * Never crowds the top bar with private dashboard tabs.
 */
export function Navbar() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { user, unreadNotifications, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isAdminUser = Boolean(user && ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(user.role));
  const dashboardHref = isAdminUser
    ? "/admin"
    : user?.activeMode === "SITTER"
    ? "/dashboard/sitter"
    : "/dashboard/owner";
  const settingsBase = user?.activeMode === "SITTER" ? "/dashboard/sitter/settings" : "/dashboard/owner/settings";
  const profileHref = user?.activeMode === "SITTER" ? "/dashboard/sitter/profile" : "/dashboard/owner/profile";
  const safetyHref = user?.activeMode === "SITTER" ? "/dashboard/sitter/safety" : "/dashboard/owner/safety";

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    setMenuOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Sayt navigatsiyasi">
            {PUBLIC_NAV.map((n) => {
              const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn(
                    "rounded-[12px] px-3.5 py-2 text-sm font-medium transition-colors duration-200",
                    active ? "bg-mint text-teal-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <>
              <Link href={dashboardHref}>
                <Button size="sm" variant={isAdminUser ? "outline" : "primary"}>
                  {isAdminUser ? <ShieldCheck className="h-4 w-4 text-teal-700" /> : <LayoutDashboard className="h-4 w-4" />}
                  {isAdminUser ? "Admin panel" : `Kabinet (${user.activeMode === "SITTER" ? "Sitter" : "Egasi"})`}
                </Button>
              </Link>

              {!isAdminUser && (
                <Link
                  href="/notifications"
                  title="Bildirishnomalar"
                  aria-label="Bildirishnomalar"
                  className="relative flex h-10 w-10 items-center justify-center rounded-[14px] border border-slate-200/80 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                >
                  <Bell className="h-[18px] w-[18px]" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-semibold text-white ring-2 ring-cream">
                      {unreadNotifications}
                    </span>
                  )}
                </Link>
              )}

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  className="flex h-10 items-center gap-2 rounded-full border border-slate-200/80 bg-white py-1 pl-1 pr-3 transition hover:border-slate-300 hover:shadow-sm"
                >
                  <Avatar src={user.avatarUrl} name={user.fullName} size={32} />
                  <span className="max-w-[96px] truncate text-sm font-medium text-slate-800">
                    {user.fullName.split(" ")[0]}
                  </span>
                  <ChevronDown className={cn("h-3.5 w-3.5 text-slate-400 transition-transform", menuOpen && "rotate-180")} />
                </button>
                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 animate-pop-in rounded-[22px] border border-slate-200/80 bg-white p-2 shadow-lg"
                  >
                    <div className="px-3 pb-2.5 pt-2">
                      <div className="truncate text-sm font-semibold text-slate-900">{user.fullName}</div>
                      <div className="mt-1 inline-flex items-center rounded-full bg-mint px-2.5 py-0.5 text-[11px] font-medium text-teal-800">
                        {isAdminUser ? "Administrator" : user.activeMode === "SITTER" ? "Pet-sitter rejimi" : "Pet egasi rejimi"}
                      </div>
                    </div>
                    <div className="my-1 border-t border-slate-100" />
                    {!isAdminUser && (
                      <>
                        <Link href={profileHref} role="menuitem" className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                          <User className="h-4 w-4 text-slate-400" /> Mening profilim
                        </Link>
                        <Link href={`${settingsBase}?section=personal`} role="menuitem" className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                          <UserCog className="h-4 w-4 text-slate-400" /> Shaxsiy ma&apos;lumotlar
                        </Link>
                        <Link href={safetyHref} role="menuitem" className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                          <Shield className="h-4 w-4 text-slate-400" /> Xavfsizlik
                        </Link>
                        <Link href={`${settingsBase}?section=notifications`} role="menuitem" className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                          <Bell className="h-4 w-4 text-slate-400" /> Bildirishnomalar sozlamalari
                        </Link>
                        <Link href={`${settingsBase}?section=language`} role="menuitem" className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                          <Globe className="h-4 w-4 text-slate-400" /> Til sozlamalari
                        </Link>
                      </>
                    )}
                    <Link href="/help" role="menuitem" className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
                      <HelpCircle className="h-4 w-4 text-slate-400" /> Yordam
                    </Link>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" /> Chiqish
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link href="/login">
              <Button size="sm">Kirish / Ro&apos;yxatdan o&apos;tish</Button>
            </Link>
          )}
        </div>

        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-[14px] border border-slate-200/80 bg-white text-slate-700 md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Menyu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="animate-fade-up border-t border-slate-200/70 bg-cream md:hidden">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-1 px-4 py-4">
            {PUBLIC_NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-[14px] px-4 py-3 text-sm font-medium",
                  pathname === n.href ? "bg-mint text-teal-800" : "text-slate-700 hover:bg-slate-100"
                )}
              >
                {n.label}
              </Link>
            ))}
            <div className="my-2 border-t border-slate-200/70" />
            {user ? (
              <>
                <Link href={dashboardHref} onClick={() => setMobileOpen(false)}>
                  <Button className="w-full">{isAdminUser ? "Admin panel" : "Shaxsiy kabinet"}</Button>
                </Link>
                <Button variant="ghost" className="w-full justify-start text-red-700" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" /> Chiqish
                </Button>
              </>
            ) : (
              <Link href="/login" onClick={() => setMobileOpen(false)}>
                <Button className="w-full">Kirish / Demo sifatida kirish</Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
