"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { DemoBanner } from "@/components/demo-banner";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";

/**
 * Splits PetGO cleanly into two distinct layout systems:
 * 1. Public Website Layout (/, /search, /requests, /sitters/[id], /legal, /help, /login, etc.)
 * 2. Authenticated Sidebar Dashboard / Admin Layout (/dashboard/*, /admin/*, /contracts/*, /bookings/*, /messages, /notifications, /settings)
 */
export function isWorkspacePathname(pathname: string): boolean {
  if (!pathname) return false;
  if (pathname === "/admin/login") return false;
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/contracts" ||
    pathname.startsWith("/contracts/") ||
    pathname.startsWith("/bookings/") ||
    pathname === "/messages" ||
    pathname === "/notifications" ||
    pathname === "/settings"
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const workspace = isWorkspacePathname(pathname);

  if (workspace) {
    return (
      <div className="h-screen overflow-hidden flex flex-col bg-cream">
        <DemoBanner />
        <div className="flex-1 min-h-0 flex flex-col min-w-0 overflow-hidden">{children}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-cream">
      <DemoBanner />
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
