"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Calendar,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  FileSignature,
  FileText,
  Home,
  LogOut,
  Menu,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Logo } from "@/components/layout/navbar";
import { Avatar, Badge, Skeleton, cn } from "@/components/ui/primitives";

interface AdminNavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  exact?: boolean;
  seniorOnly?: boolean;
}

const ADMIN_GROUPS: Array<{ title: string; items: AdminNavItem[] }> = [
  {
    title: "BOSHQARUV",
    items: [
      { label: "Umumiy", href: "/admin", icon: <Activity className="h-[18px] w-[18px]" />, exact: true },
      { label: "Foydalanuvchilar", href: "/admin/users", icon: <Users className="h-[18px] w-[18px]" /> },
      { label: "Sitter verifikatsiyasi", href: "/admin/verifications", icon: <ShieldCheck className="h-[18px] w-[18px]" /> },
      { label: "Xizmat e'lonlari", href: "/admin/listings", icon: <Home className="h-[18px] w-[18px]" /> },
      { label: "Bandlovlar", href: "/admin/bookings", icon: <Calendar className="h-[18px] w-[18px]" /> },
    ],
  },
  {
    title: "SHARTNOMA VA MOLIYA",
    items: [
      { label: "Shartnomalar", href: "/admin/contracts", icon: <FileSignature className="h-[18px] w-[18px]" /> },
      { label: "To'lovlar", href: "/admin/payments", icon: <CreditCard className="h-[18px] w-[18px]" /> },
      { label: "Huquqiy hujjatlar", href: "/admin/legal", icon: <Scale className="h-[18px] w-[18px]" /> },
    ],
  },
  {
    title: "XAVFSIZLIK VA NAZORAT",
    items: [
      { label: "Sharhlar", href: "/admin/reviews", icon: <ClipboardCheck className="h-[18px] w-[18px]" /> },
      { label: "Shikoyatlar va hodisalar", href: "/admin/reports", icon: <MessageSquareWarning className="h-[18px] w-[18px]" /> },
      { label: "Maxfiylik va xabarlar", href: "/admin/notifications", icon: <Bell className="h-[18px] w-[18px]" /> },
      { label: "Platforma sozlamalari", href: "/admin/settings", icon: <Settings className="h-[18px] w-[18px]" />, seniorOnly: true },
      { label: "Audit jurnali", href: "/admin/audit", icon: <FileText className="h-[18px] w-[18px]" /> },
    ],
  },
];

export function AdminLayout({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/admin";
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = Boolean(user && ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(user.role));
  const isSeniorAdmin = Boolean(user && ["ADMIN", "SUPER_ADMIN"].includes(user.role));

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!loading && !isAdmin) {
      router.replace("/admin/login");
    }
  }, [loading, isAdmin, router]);

  if (loading || !isAdmin || !user) {
    return (
      <div className="mx-auto max-w-[1240px] w-full p-8 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const renderSidebar = (isMobile = false) => (
    <div className="flex h-full flex-col overflow-hidden">
      <div className={cn("flex h-[58px] shrink-0 items-center px-3.5", collapsed && !isMobile ? "justify-center" : "justify-between")}>
        <Logo compact={collapsed && !isMobile} />
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Yopish"
            className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-slate-100 text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {(!collapsed || isMobile) && (
        <div className="shrink-0 px-3 pb-2">
          <div className="flex items-center justify-between rounded-[12px] bg-mint/70 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" /> Admin
            </span>
            <Badge variant={user.isDemo ? "demo" : "success"} className="text-[10px]">
              {user.role}
            </Badge>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto md:overflow-hidden px-2.5 py-1 space-y-2" aria-label="Admin menyusi">
        {ADMIN_GROUPS.map((g) => (
          <div key={g.title}>
            {(!collapsed || isMobile) && (
              <div className="mb-1 px-2.5 text-[10px] font-semibold tracking-wider text-slate-400">
                {g.title}
              </div>
            )}
            <div className="space-y-0.5">
              {g.items
                .filter((i) => !i.seniorOnly || isSeniorAdmin)
                .map((item) => {
                  const active = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={true}
                      onMouseEnter={() => router.prefetch(item.href)}
                      title={collapsed && !isMobile ? item.label : undefined}
                      onClick={() => isMobile && setMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-[12px] px-2.5 py-[6px] text-[13px] font-medium transition-all",
                        collapsed && !isMobile && "justify-center px-0",
                        active ? "bg-mint text-teal-800 font-semibold" : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                      )}
                    >
                      <span className={cn("shrink-0 [&>svg]:h-4 [&>svg]:w-4", active ? "text-teal-700" : "text-slate-400")}>
                        {item.icon}
                      </span>
                      {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-slate-100 p-2.5 space-y-0.5">
        <Link
          href="/"
          className={cn(
            "flex items-center gap-2 rounded-[12px] px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900",
            collapsed && !isMobile && "justify-center px-0"
          )}
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Ommaviy sayt</span>}
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push("/admin/login");
          }}
          className={cn(
            "flex w-full items-center gap-2 rounded-[12px] px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50",
            collapsed && !isMobile && "justify-center px-0"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Chiqish</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-1 min-h-0 w-full overflow-hidden bg-cream">
      <aside
        className={cn(
          "hidden md:flex md:flex-col h-full shrink-0 overflow-hidden border-r border-slate-200/80 bg-white transition-[width] duration-200",
          collapsed ? "w-[72px]" : "w-[250px]"
        )}
      >
        {renderSidebar(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Admin menyusi">
          <button type="button" aria-label="Yopish" onClick={() => setMobileOpen(false)} className="fixed inset-0 bg-slate-900/30 backdrop-blur-[2px]" />
          <aside className="relative z-10 flex h-full w-[270px] max-w-[85vw] flex-col bg-white shadow-xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden">
        <header className="shrink-0 z-30 flex h-[58px] items-center justify-between gap-3 border-b border-slate-200/70 bg-cream/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Menyu"
              className="flex h-10 w-10 items-center justify-center rounded-[13px] border border-slate-200/80 bg-white text-slate-700 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label="Yon panelni almashtirish"
              className="hidden md:flex h-10 w-10 items-center justify-center rounded-[13px] border border-slate-200/80 bg-white text-slate-600 hover:border-slate-300"
            >
              {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
            </button>
            <span className="text-sm font-semibold text-slate-800">PetGO Administratsiya</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Avatar src={user.avatarUrl} name={user.fullName} size={34} />
            <span className="hidden text-sm font-medium text-slate-700 sm:inline">{user.fullName}</span>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto">
        <main className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs text-slate-400">
            <Link href="/admin" className="hover:text-teal-700">Admin</Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-medium text-slate-600">{title}</span>
          </nav>

          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-slate-900 sm:text-[28px]">{title}</h1>
              {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
          </div>

          {children}
        </main>
        </div>
      </div>
    </div>
  );
}
