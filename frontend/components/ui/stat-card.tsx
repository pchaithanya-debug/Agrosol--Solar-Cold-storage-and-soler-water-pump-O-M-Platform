import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const ACCENTS = {
  brand: "bg-brand-50 text-brand-700",
  sky: "bg-sky-50 text-sky-700",
  amber: "bg-amber-50 text-amber-700",
  rose: "bg-rose-50 text-rose-700",
  violet: "bg-violet-50 text-violet-700",
  slate: "bg-ink-100 text-ink-700",
} as const;

export function StatCard({
  label,
  value,
  icon,
  hint,
  accent = "brand",
  className,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  accent?: keyof typeof ACCENTS;
  className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-ink-200 bg-surface p-4 shadow-card", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {icon ? (
          <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", ACCENTS[accent])}>{icon}</span>
        ) : null}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-ink-900">{value}</p>
      {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
    </div>
  );
}
