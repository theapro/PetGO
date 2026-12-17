"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearApiCache, setCsrfToken } from "@/lib/api";

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  avatarUrl: string | null;
  city: string;
  district: string | null;
  language: string;
  timezone: string;
  role: "USER" | "MODERATOR" | "ADMIN" | "SUPER_ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "FLAGGED";
  activeMode: "OWNER" | "SITTER";
  isDemo: boolean;
  demoKey: string | null;
}

export interface UserCapabilities {
  owner: {
    enabled: boolean;
    onboarded: boolean;
  };
  sitter: {
    enabled: boolean;
    onboarded: boolean;
    hasProfile: boolean;
    verificationStatus: string;
  };
}

interface MeResponse {
  authenticated: boolean;
  user: AuthUser | null;
  capabilities: UserCapabilities | null;
  csrfToken: string | null;
  demoMode: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  pendingContracts: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  capabilities: UserCapabilities | null;
  loading: boolean;
  demoMode: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  pendingContracts: number;
  refreshAuth: () => Promise<void>;
  loginDemo: (demoRole: "owner" | "sitter") => Promise<AuthUser>;
  loginAdminDemo: () => Promise<AuthUser>;
  logout: () => Promise<void>;
  switchMode: (mode: "OWNER" | "SITTER") => Promise<{ needsOnboarding: boolean }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [capabilities, setCapabilities] = useState<UserCapabilities | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [pendingContracts, setPendingContracts] = useState(0);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiFetch<MeResponse>("/api/auth/me");
      setUser(data.user);
      setCapabilities(data.capabilities);
      setCsrfToken(data.csrfToken);
      setDemoMode(data.demoMode);
      setUnreadNotifications(data.unreadNotifications);
      setUnreadMessages(data.unreadMessages);
      setPendingContracts(data.pendingContracts || 0);
    } catch {
      setUser(null);
      setCapabilities(null);
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const loginDemo = useCallback(
    async (demoRole: "owner" | "sitter") => {
      const res = await apiFetch<{ user: AuthUser; csrfToken: string }>("/api/auth/demo", {
        method: "POST",
        body: JSON.stringify({ demoRole }),
      });
      setCsrfToken(res.csrfToken);
      setUser(res.user);
      clearApiCache();
      await refreshAuth();
      return res.user;
    },
    [refreshAuth]
  );

  const loginAdminDemo = useCallback(async () => {
    const res = await apiFetch<{ user: AuthUser; csrfToken: string }>("/api/auth/admin-demo", {
      method: "POST",
      body: JSON.stringify({ confirmAdminDemo: true }),
    });
    setCsrfToken(res.csrfToken);
    setUser(res.user);
    await refreshAuth();
    return res.user;
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      clearApiCache();
      setUser(null);
      setCapabilities(null);
      setCsrfToken(null);
      setUnreadNotifications(0);
      setUnreadMessages(0);
      setPendingContracts(0);
    }
  }, []);

  const switchMode = useCallback(async (mode: "OWNER" | "SITTER") => {
    const res = await apiFetch<{
      user: AuthUser;
      capabilities: UserCapabilities;
      needsOnboarding: boolean;
    }>("/api/auth/mode", {
      method: "PATCH",
      body: JSON.stringify({ mode }),
    });
    clearApiCache();
    setUser(res.user);
    setCapabilities(res.capabilities);
    return { needsOnboarding: res.needsOnboarding };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        capabilities,
        loading,
        demoMode,
        unreadNotifications,
        unreadMessages,
        pendingContracts,
        refreshAuth,
        loginDemo,
        loginAdminDemo,
        logout,
        switchMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
