"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Briefcase,
  Calendar,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileSignature,
  Globe,
  Heart,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PawPrint,
  Settings,
  Shield,
  ShieldCheck,
  Star,
  Store,
  User,
  UserCog,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Logo } from "@/components/layout/navbar";
import { Avatar, Skeleton, cn } from "@/components/ui/primitives";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface SidebarNavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: number;
  exact?: boolean;
}

interface SidebarSection {
  title: string;
  items: SidebarNavItem[];
}

export function DashboardLayout({
  title,
  description,
  breadcrumbs,
  actions,
  expectedMode,
  children,
}: {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  /** If set, guards the page so users in the opposite mode are redirected cleanly. */
  expectedMode?: "OWNER" | "SITTER";
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();
  const { user, loading, unreadNotifications, unreadMessages, pendingContracts, switchMode, logout } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [modeError, setModeError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("petgo_sidebar_collapsed");
      if (saved === "1") setCollapsed(true);
    } catch {
      // ignore
    }
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("petgo_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
      router.replace("/admin");
      return;
    }
    if (expectedMode && user.activeMode !== expectedMode) {
      router.replace(user.activeMode === "SITTER" ? "/dashboard/sitter" : "/dashboard/owner");
    }
  }, [loading, user, expectedMode, router]);

  const handleModeSwitch = async (nextMode: "OWNER" | "SITTER") => {
    if (!user || nextMode === user.activeMode || switching) return;
    setSwitching(true);
    setModeError(null);
    try {
      const res = await switchMode(nextMode);
      if (nextMode === "SITTER") {
        router.push(res.needsOnboarding ? "/dashboard/sitter/profile" : "/dashboard/sitter");
      } else {
        router.push("/dashboard/owner");
      }
    } catch (err) {
      setModeError(err instanceof Error ? err.message : "Rejimni almashtirib bo'lmadi");
    } finally {
      setSwitching(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  // Warm key sibling routes in the background so sidebar clicks feel instant
  useEffect(() => {
    if (!user || ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(user.role)) return;
    const targets =
      user.activeMode === "SITTER"
        ? ["/dashboard/sitter", "/dashboard/sitter/bookings", "/dashboard/sitter/services", "/dashboard/sitter/calendar", "/dashboard/sitter/contracts"]
        : ["/dashboard/owner", "/dashboard/owner/bookings", "/dashboard/owner/pets", "/dashboard/owner/messages", "/dashboard/owner/contracts"];
    const timer = setTimeout(() => {
      for (const href of targets) {
        if (href !== pathname) router.prefetch(href);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [user, pathname, router]);

  if (loading || !user || ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
    return (
      <div className="mx-auto max-w-[1240px] w-full p-8 space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  const mode = user.activeMode;

  const ownerSections: SidebarSection[] = [
    {
      title: "ASOSIY",
      items: [
        { label: "Umumiy", href: "/dashboard/owner", icon: <LayoutDashboard className="h-[18px] w-[18px]" />, exact: true },
        { label: "Buyurtmalarim", href: "/dashboard/owner/bookings", icon: <CalendarCheck className="h-[18px] w-[18px]" /> },
        { label: "Mening hayvonlarim", href: "/dashboard/owner/pets", icon: <PawPrint className="h-[18px] w-[18px]" /> },
        { label: "Xabarlar", href: "/dashboard/owner/messages", icon: <MessageSquare className="h-[18px] w-[18px]" />, badge: unreadMessages },
        { label: "Sevimlilar", href: "/dashboard/owner/favorites", icon: <Heart className="h-[18px] w-[18px]" /> },
      ],
    },
    {
      title: "BOSHQARUV",
      items: [
        { label: "Shartnomalar", href: "/dashboard/owner/contracts", icon: <FileSignature className="h-[18px] w-[18px]" />, badge: pendingContracts },
        { label: "To'lovlar va tranzaksiyalar", href: "/dashboard/owner/payments", icon: <CreditCard className="h-[18px] w-[18px]" /> },
        { label: "Sharhlarim", href: "/dashboard/owner/reviews", icon: <Star className="h-[18px] w-[18px]" /> },
      ],
    },
    {
      title: "HISOB",
      items: [
        { label: "Mening profilim", href: "/dashboard/owner/profile", icon: <User className="h-[18px] w-[18px]" /> },
        { label: "Xavfsizlik", href: "/dashboard/owner/safety", icon: <Shield className="h-[18px] w-[18px]" /> },
        { label: "Sozlamalar", href: "/dashboard/owner/settings", icon: <Settings className="h-[18px] w-[18px]" /> },
      ],
    },
  ];

  const sitterSections: SidebarSection[] = [
    {
      title: "ASOSIY",
      items: [
        { label: "Umumiy", href: "/dashboard/sitter", icon: <LayoutDashboard className="h-[18px] w-[18px]" />, exact: true },
        { label: "Buyurtmalar", href: "/dashboard/sitter/bookings", icon: <CalendarCheck className="h-[18px] w-[18px]" /> },
        { label: "Xizmatlarim", href: "/dashboard/sitter/services", icon: <Store className="h-[18px] w-[18px]" /> },
        { label: "Taqvim va mavjudlik", href: "/dashboard/sitter/calendar", icon: <Calendar className="h-[18px] w-[18px]" /> },
        { label: "Xabarlar", href: "/dashboard/sitter/messages", icon: <MessageSquare className="h-[18px] w-[18px]" />, badge: unreadMessages },
      ],
    },
    {
      title: "BOSHQARUV",
      items: [
        { label: "Daromadlar", href: "/dashboard/sitter/earnings", icon: <Wallet className="h-[18px] w-[18px]" /> },
        { label: "Shartnomalar", href: "/dashboard/sitter/contracts", icon: <FileSignature className="h-[18px] w-[18px]" />, badge: pendingContracts },
        { label: "Verifikatsiya", href: "/dashboard/sitter/verification", icon: <ShieldCheck className="h-[18px] w-[18px]" /> },
        { label: "Sharhlar", href: "/dashboard/sitter/reviews", icon: <Star className="h-[18px] w-[18px]" /> },
      ],
    },
    {
      title: "HISOB",
      items: [
        { label: "Sitter profilim", href: "/dashboard/sitter/profile", icon: <User className="h-[18px] w-[18px]" /> },
        { label: "Xavfsizlik", href: "/dashboard/sitter/safety", icon: <Shield className="h-[18px] w-[18px]" /> },
        { label: "Sozlamalar", href: "/dashboard/sitter/settings", icon: <Settings className="h-[18px] w-[18px]" /> },
      ],
    },
  ];

  const sections = mode === "SITTER" ? sitterSections : ownerSections;
  const settingsBase = mode === "SITTER" ? "/dashboard/sitter/settings" : "/dashboard/owner/settings";
  const profileHref = mode === "SITTER" ? "/dashboard/sitter/profile" : "/dashboard/owner/profile";
  const safetyHref = mode === "SITTER" ? "/dashboard/sitter/safety" : "/dashboard/owner/safety";

  const isNavActive = (item: SidebarNavItem) => {
    if (item.exact) return pathname === item.href;
    if (item.href.endsWith("/contracts") && pathname.startsWith("/contracts")) return true;
    if (item.href.endsWith("/bookings") && pathname.startsWith("/bookings/")) return true;
    if (item.href.endsWith("/messages") && pathname === "/messages") return true;
    if (item.href.endsWith("/settings") && pathname === "/settings") return true;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const renderSidebarNav = (isMobile = false) => (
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

      {/* Mode pill inside sidebar */}
      {(!collapsed || isMobile) && (
        <div className="shrink-0 px-3 pb-2">
          <div
            className={cn(
              "flex items-center gap-2 rounded-[12px] px-2.5 py-1.5 text-[11px] font-semibold",
              mode === "OWNER" ? "bg-mint/70 text-teal-800" : "bg-peach-soft text-slate-900"
            )}
          >
            {mode === "OWNER" ? <PawPrint className="h-3.5 w-3.5" /> : <Briefcase className="h-3.5 w-3.5 text-teal-700" />}
            <span>{mode === "OWNER" ? "Pet egasi" : "Pet-sitter"}</span>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto md:overflow-hidden px-2.5 py-1 space-y-2.5" aria-label="Kabinet menyusi">
        {sections.map((sec) => (
          <div key={sec.title}>
            {(!collapsed || isMobile) && (
              <div className="mb-1 px-2.5 text-[10px] font-semibold tracking-wider text-slate-400">
                {sec.title}
              </div>
            )}
            <div className="space-y-0.5">
              {sec.items.map((item) => {
                const active = isNavActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onMouseEnter={() => router.prefetch(item.href)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    onClick={() => isMobile && setMobileOpen(false)}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-[12px] px-2.5 py-[7px] text-[13px] font-medium transition-all duration-150",
                      collapsed && !isMobile && "justify-center px-0",
                      active
                        ? "bg-mint text-teal-800 font-semibold"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    )}
                  >
                    <span className={cn("shrink-0 [&>svg]:h-4 [&>svg]:w-4", active ? "text-teal-700" : "text-slate-400 group-hover:text-slate-700")}>
                      {item.icon}
                    </span>
                    {(!collapsed || isMobile) && (
                      <>
                        <span className="truncate flex-1">{item.label}</span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-semibold text-white">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                    {collapsed && !isMobile && item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-teal-700" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Public marketplace escape hatch */}
      <div className="shrink-0 border-t border-slate-100 p-2.5">
        <Link
          href={mode === "OWNER" ? "/search" : "/"}
          title={collapsed && !isMobile ? "Ommaviy saytga o'tish" : undefined}
          className={cn(
            "flex items-center gap-2 rounded-[12px] px-2.5 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900",
            collapsed && !isMobile && "justify-center px-0"
          )}
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>{mode === "OWNER" ? "Sitter qidirish" : "Bosh sahifa"}</span>}
        </Link>
      </div>
    </div>
  );

  const computedBreadcrumbs: BreadcrumbItem[] = breadcrumbs || [
    { label: mode === "OWNER" ? "Pet egasi" : "Pet-sitter", href: mode === "OWNER" ? "/dashboard/owner" : "/dashboard/sitter" },
    { label: title },
  ];

  return (
    <div className="flex flex-1 min-h-0 w-full overflow-hidden bg-cream">
      {/* Desktop / Tablet Fixed Non-Scrolling Sidebar */}
      <aside
        className={cn(
          "hidden md:flex md:flex-col h-full shrink-0 overflow-hidden border-r border-slate-200/80 bg-white transition-[width] duration-200 ease-out",
          collapsed ? "w-[72px]" : "w-[250px]"
        )}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile Off-Canvas Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Kabinet menyusi">
          <button
            type="button"
            aria-label="Yopish"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 flex h-full w-[270px] max-w-[85vw] flex-col bg-white shadow-xl">
            {renderSidebarNav(true)}
          </aside>
        </div>
      )}

      {/* Main Column — only this content region scrolls */}
      <div className="flex min-w-0 min-h-0 flex-1 flex-col overflow-hidden">
        {/* Minimal Compact Top Header */}
        <header className="shrink-0 z-30 flex h-[58px] items-center justify-between gap-3 border-b border-slate-200/70 bg-cream/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Menyuni ochish"
              className="flex h-10 w-10 items-center justify-center rounded-[13px] border border-slate-200/80 bg-white text-slate-700 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop collapse toggle */}
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label={collapsed ? "Yon panelni kengaytirish" : "Yon panelni ixchamlash"}
              title={collapsed ? "Kengaytirish" : "Ixchamlash"}
              className="hidden md:flex h-10 w-10 items-center justify-center rounded-[13px] border border-slate-200/80 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
            </button>

            <div className="md:hidden">
              <Logo compact />
            </div>

            {/* Active Mode Switcher */}
            <div
              role="group"
              aria-label="Rejimni almashtirish"
              className="inline-flex items-center rounded-[13px] border border-slate-200/80 bg-slate-100/90 p-1"
            >
              <button
                type="button"
                disabled={switching}
                onClick={() => handleModeSwitch("OWNER")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3",
                  mode === "OWNER" ? "bg-white text-teal-800 shadow-sm" : "text-slate-500 hover:text-slate-800"
                )}
              >
                <PawPrint className="h-3.5 w-3.5" />
                <span className="hidden xs:inline sm:inline">Pet egasi</span>
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleModeSwitch("SITTER")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-xs font-semibold transition-all sm:px-3",
                  mode === "SITTER" ? "bg-white text-teal-800 shadow-sm" : "text-slate-500 hover:text-slate-800"
                )}
              >
                <Briefcase className="h-3.5 w-3.5" />
                <span className="hidden xs:inline sm:inline">Pet-sitter</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Notifications */}
            <Link
              href="/notifications"
              title="Bildirishnomalar"
              aria-label="Bildirishnomalar"
              className="relative flex h-10 w-10 items-center justify-center rounded-[13px] border border-slate-200/80 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-semibold text-white ring-2 ring-cream">
                  {unreadNotifications}
                </span>
              )}
            </Link>

            {/* User Avatar & Profile Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="flex h-10 items-center gap-2 rounded-full border border-slate-200/80 bg-white py-1 pl-1 pr-2.5 transition hover:border-slate-300 hover:shadow-sm"
              >
                <Avatar src={user.avatarUrl} name={user.fullName} size={32} />
                <span className="hidden max-w-[100px] truncate text-sm font-medium text-slate-800 sm:inline">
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
                    <div className="text-xs text-slate-500">{user.email || user.phone || "PetGO hisobi"}</div>
                  </div>
                  <div className="my-1 border-t border-slate-100" />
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
          </div>
        </header>

        {modeError && (
          <div className="bg-red-50 px-6 py-2 text-xs text-red-800 border-b border-red-100">{modeError}</div>
        )}

        {/* Main Content Canvas */}
        <div className="flex-1 min-h-0 overflow-y-auto">
        <main className="mx-auto w-full max-w-[1160px] px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          {/* Breadcrumbs */}
          {computedBreadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
              {computedBreadcrumbs.map((bc, idx) => (
                <React.Fragment key={`${bc.label}-${idx}`}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5" />}
                  {bc.href ? (
                    <Link href={bc.href} className="transition hover:text-teal-700">
                      {bc.label}
                    </Link>
                  ) : (
                    <span className="font-medium text-slate-600">{bc.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          )}

          {/* Page Header */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold text-slate-900 sm:text-[28px]">{title}</h1>
              {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
          </div>

          {children}
        </main>
        </div>
      </div>
    </div>
  );
}
