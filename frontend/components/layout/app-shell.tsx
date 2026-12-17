"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { BrandMark, Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

function sendUnloadLogout() {
  const endpoints = ["/api/v1/auth/logout", "/api/logout"];
  for (const endpoint of endpoints) {
    try {
      let sent = false;
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        sent = navigator.sendBeacon(endpoint);
      }
      if (!sent && typeof fetch === "function") {
        void fetch(endpoint, { method: "POST", credentials: "include", keepalive: true });
      }
    } catch {}
  }
}

function FullScreenLoader({ message }: { message?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <BrandMark className="h-12 w-12 animate-pulse-ring rounded-2xl" />
      <div className="text-center">
        <p className="text-sm font-semibold text-ink-900">Sunphora</p>
        <p className="text-xs text-slate-400">{message ?? "Loading your workspace..."}</p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const clearingRef = useRef(false);

  useEffect(() => {
    if (isLoading || user || clearingRef.current) return;
    clearingRef.current = true;
    void logout();
  }, [isLoading, user, logout]);

  useEffect(() => {
    if (isLoading || !user) return;
    const onPageHide = (event: PageTransitionEvent) => {
      if (!event.persisted) sendUnloadLogout();
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, [isLoading, user]);

  if (isLoading || !user) {
    return <FullScreenLoader message={isLoading ? undefined : "Redirecting to sign in..."} />;
  }

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar role={user.role} open={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="lg:pl-64">
        <Topbar onOpenMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        <footer className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-1 px-4 pb-6 pt-2 text-[11px] text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Sunphora · Solar cold storage & water infrastructure</span>
          <span>Demonstration environment · all telemetry is simulated</span>
        </footer>
      </div>
    </div>
  );
}
