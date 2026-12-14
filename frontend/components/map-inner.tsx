"use client";

import { useEffect } from "react";
import Link from "next/link";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { INSTALLATION_TYPE_LABELS } from "@/lib/labels";
import type { InstallationType, OperationalStatus } from "@/lib/types";
import { titleCase } from "@/lib/format";

export interface MapPoint {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  status: OperationalStatus;
  type: InstallationType;
  district?: string | null;
}

const STATUS_COLORS: Record<OperationalStatus, string> = {
  OPERATIONAL: "#059669",
  WARNING: "#f59e0b",
  CRITICAL: "#e11d48",
  OFFLINE: "#64748b",
  INACTIVE: "#94a3b8",
};

function FitBounds({ points }: { points: MapPoint[] }) {
  const map = useMap();

  useEffect(() => {
    const valid = points.filter((point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude));
    if (valid.length === 0) return;
    if (valid.length === 1) {
      map.setView([valid[0].latitude, valid[0].longitude], 8);
      return;
    }
    const bounds = L.latLngBounds(valid.map((point) => [point.latitude, point.longitude] as [number, number]));
    map.fitBounds(bounds.pad(0.25), { maxZoom: 10 });
  }, [map, points]);

  return null;
}

export function MapInner({ points, selectedId }: { points: MapPoint[]; selectedId?: string | null }) {
  return (
    <MapContainer
      center={[22.9734, 78.6569]}
      zoom={5}
      scrollWheelZoom
      className="h-full w-full"
      attributionControl={false}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CARTO'
      />
      <FitBounds points={points} />
      {points.map((point) => {
        const selected = selectedId === point.id;
        return (
          <CircleMarker
            key={point.id}
            center={[point.latitude, point.longitude]}
            radius={selected ? 13 : 9}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
              fillColor: STATUS_COLORS[point.status],
              fillOpacity: 0.9,
            }}
          >
            <Popup>
              <div className="min-w-[180px] space-y-1">
                <p className="text-sm font-semibold text-ink-900">{point.name}</p>
                <p className="text-xs text-slate-500">
                  {INSTALLATION_TYPE_LABELS[point.type]}
                  {point.district ? ` · ${point.district}` : ""}
                </p>
                <p className="flex items-center gap-1.5 text-xs font-medium">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[point.status] }} />
                  {titleCase(point.status)}
                </p>
                <Link href={`/installations/${point.id}`} className="inline-block pt-1 text-xs font-semibold text-brand-700">
                  View installation →
                </Link>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
