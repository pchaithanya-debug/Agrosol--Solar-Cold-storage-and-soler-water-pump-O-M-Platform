"use client";

import dynamic from "next/dynamic";
import type { MapPoint } from "./map-inner";

const MapInner = dynamic(() => import("./map-inner").then((module) => module.MapInner), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-ink-100 text-xs font-medium text-slate-400">
      Loading map…
    </div>
  ),
});

export function InstallationMap({
  points,
  height = 360,
  selectedId,
  className,
}: {
  points: MapPoint[];
  height?: number;
  selectedId?: string | null;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-ink-200 bg-ink-100 ${className ?? ""}`}
      style={{ height }}
    >
      <MapInner points={points} selectedId={selectedId} />
    </div>
  );
}

export type { MapPoint };
