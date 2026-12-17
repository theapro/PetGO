"use client";

import React from "react";
import { useAuth } from "@/components/auth-provider";
import { AdminLayout } from "@/components/layout/admin-layout";
import { DashboardLayout, type BreadcrumbItem } from "@/components/layout/dashboard-layout";

/**
 * Chooses AdminLayout for administrators and DashboardLayout for Owner/Sitter users
 * on shared detail pages such as /bookings/[id] and /contracts/[id].
 */
export function WorkspaceFrame({
  title,
  description,
  breadcrumbs,
  actions,
  children,
}: {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const isAdmin = Boolean(user && ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(user.role));

  if (isAdmin) {
    return (
      <AdminLayout title={title} description={description} actions={actions}>
        {children}
      </AdminLayout>
    );
  }

  return (
    <DashboardLayout title={title} description={description} breadcrumbs={breadcrumbs} actions={actions}>
      {children}
    </DashboardLayout>
  );
}
