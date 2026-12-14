"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PaginationMeta } from "@/lib/types";

export function Pagination({
  meta,
  onPageChange,
  className,
}: {
  meta?: PaginationMeta | null;
  onPageChange: (page: number) => void;
  className?: string;
}) {
  if (!meta || meta.total === 0) return null;
  const start = (meta.page - 1) * meta.limit + 1;
  const end = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className={`flex flex-col items-center justify-between gap-3 sm:flex-row ${className ?? ""}`}>
      <p className="text-xs text-slate-500">
        Showing <span className="font-medium text-ink-700">{start}</span>–
        <span className="font-medium text-ink-700">{end}</span> of{" "}
        <span className="font-medium text-ink-700">{meta.total}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={!meta.hasPrev}
          onClick={() => onPageChange(meta.page - 1)}
          leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
        >
          Previous
        </Button>
        <span className="text-xs text-slate-500">
          Page {meta.page} of {meta.totalPages}
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={!meta.hasNext}
          onClick={() => onPageChange(meta.page + 1)}
          rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
