"use client";

import { usePathname } from "next/navigation";
import { Menu, Sun } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { pageTitleForPath } from "./nav-config";
import { NotificationBell } from "./notification-bell";
import { UserMenu } from "./user-menu";

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const title = pageTitleForPath(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ink-200 bg-white/85 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        onClick={onOpenMenu}
        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-ink-100 hover:text-ink-800 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink-900">{title}</p>
        <p className="hidden truncate text-[11px] text-slate-400 sm:block">
          {user ? `Signed in as ${user.email}` : "Solar agricultural infrastructure platform"}
        </p>
      </div>

      <span className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 md:inline-flex">
        <Sun className="h-3.5 w-3.5" />
        Simulated telemetry
      </span>

      <NotificationBell />
      <UserMenu />
    </header>
  );
}
