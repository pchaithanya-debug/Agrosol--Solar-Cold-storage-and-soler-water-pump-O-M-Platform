"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Leaf, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { isNavActive, navigationForRole } from "./nav-config";
import type { Role } from "@/lib/types";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm",
        className,
      )}
    >
      <Leaf className="h-5 w-5" />
    </span>
  );
}

export function Sidebar({
  role,
  open,
  onClose,
}: {
  role: Role | null;
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const groups = navigationForRole(role);

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-40 bg-ink-900/40 backdrop-blur-[2px] lg:hidden" onClick={onClose} aria-hidden />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-ink-200 bg-white transition-transform duration-200 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-ink-100 px-4">
          <BrandMark />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink-900">Sunphora</p>
            <p className="truncate text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Solar agri infrastructure
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-ink-100 hover:text-ink-700 lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isNavActive(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-brand-50 text-brand-800"
                          : "text-ink-700 hover:bg-ink-100 hover:text-ink-900",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-brand-600" : "text-slate-400 group-hover:text-ink-700",
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-3 border-t border-ink-100 p-3">
          <div className="rounded-lg bg-gradient-to-br from-brand-50 to-emerald-50 p-3 ring-1 ring-inset ring-brand-600/10">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-800">
              <Sparkles className="h-3.5 w-3.5" />
              Simulation mode
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-brand-900/70">
              Telemetry is produced by the built-in IoT simulator for demonstration.
            </p>
          </div>
          <a
            href="/api/docs"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-ink-100 hover:text-ink-700"
          >
            API documentation
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </aside>
    </>
  );
}
