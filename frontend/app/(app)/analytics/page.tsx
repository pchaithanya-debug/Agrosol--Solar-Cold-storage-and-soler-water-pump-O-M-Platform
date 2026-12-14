"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, BarChart3, Droplets, IndianRupee, Sun, TrendingUp, Wrench } from "lucide-react";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { bucketLabel, compact, decimal, inr, titleCase } from "@/lib/format";
import { healthCategoryFromScore } from "@/lib/labels";
import type {
  EnergyAnalytics,
  FinanceAnalytics,
  InstallationAnalytics,
  MaintenanceAnalytics,
  WaterAnalytics,
} from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { Badge } from "@/components/ui/badge";
import { Field, Select } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { AreaTrend, BarTrend, DonutChart } from "@/components/charts";
import { HealthBadge, OperationalBadge } from "@/components/status-badge";

const RANGES = [
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "365d", label: "Last 12 months" },
];

const STATUS_COLORS: Record<string, string> = {
  OPEN: "#f59e0b",
  ASSIGNED: "#0ea5e9",
  IN_PROGRESS: "#8b5cf6",
  RESOLVED: "#10b981",
  CLOSED: "#64748b",
  CANCELLED: "#f43f5e",
  LOW: "#94a3b8",
  MEDIUM: "#0ea5e9",
  HIGH: "#f59e0b",
  CRITICAL: "#f43f5e",
};

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [range, setRange] = useState("30d");
  const [tab, setTab] = useState("overview");

  const canViewMaintenance = user?.role !== "FARMER";
  const canViewFinance = user?.role !== "TECHNICIAN";

  const tabs = useMemo(
    () => [
      { value: "overview", label: "Overview" },
      { value: "energy", label: "Energy" },
      { value: "water", label: "Water" },
      ...(canViewMaintenance ? [{ value: "maintenance", label: "Maintenance" }] : []),
      ...(canViewFinance ? [{ value: "finance", label: "Finance" }] : []),
      { value: "installations", label: "Installations" },
    ],
    [canViewMaintenance, canViewFinance],
  );

  const energy = useQuery({
    queryKey: qk.analytics("energy", { range }),
    queryFn: () => api.get<EnergyAnalytics>("/analytics/energy", { range }),
    enabled: tab === "overview" || tab === "energy",
  });

  const water = useQuery({
    queryKey: qk.analytics("water", { range }),
    queryFn: () => api.get<WaterAnalytics>("/analytics/water", { range }),
    enabled: tab === "overview" || tab === "water",
  });

  const maintenance = useQuery({
    queryKey: qk.analytics("maintenance", { range }),
    queryFn: () => api.get<MaintenanceAnalytics>("/analytics/maintenance", { range }),
    enabled: tab === "maintenance" && canViewMaintenance,
  });

  const finance = useQuery({
    queryKey: qk.analytics("finance", { months: 12 }),
    queryFn: () => api.get<FinanceAnalytics>("/analytics/finance", { months: 12 }),
    enabled: tab === "finance" && canViewFinance,
  });

  const installations = useQuery({
    queryKey: qk.analytics("installations", { range }),
    queryFn: () => api.get<InstallationAnalytics>("/analytics/installations", { range }),
    enabled: tab === "installations",
  });

  const energySeries = useMemo(
    () =>
      (energy.data?.buckets ?? []).map((bucket) => ({
        label: bucketLabel(bucket.bucket, energy.data?.granularity),
        energy: bucket.energyKwh ?? 0,
        peak: bucket.peakSolarKw ?? 0,
      })),
    [energy.data],
  );

  const waterSeries = useMemo(
    () =>
      (water.data?.buckets ?? []).map((bucket) => ({
        label: bucketLabel(bucket.bucket, water.data?.granularity),
        water: bucket.waterLitres,
      })),
    [water.data],
  );

  const maintenanceTrend = useMemo(
    () =>
      (maintenance.data?.trend ?? []).map((row) => ({
        label: bucketLabel(row.month, "month"),
        count: row.count,
      })),
    [maintenance.data],
  );

  const maintenanceStatus = useMemo(
    () =>
      Object.entries(maintenance.data?.byStatus ?? {}).map(([status, count]) => ({
        name: titleCase(status),
        value: count,
        color: STATUS_COLORS[status] ?? "#94a3b8",
      })),
    [maintenance.data],
  );

  const financeCollections = useMemo(
    () =>
      (finance.data?.collections ?? []).map((row) => ({
        label: bucketLabel(row.month, "month"),
        collected: row.amountPaise / 100,
      })),
    [finance.data],
  );

  const methodSeries = useMemo(
    () =>
      Object.entries(finance.data?.byMethod ?? {}).map(([method, data], index) => ({
        name: titleCase(method),
        value: data.amountPaise / 100,
        color: ["#10b981", "#0ea5e9", "#8b5cf6", "#f59e0b", "#f43f5e"][index % 5],
      })),
    [finance.data],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics"
        description="Energy, water, maintenance and finance intelligence across your fleet."
        actions={
          <Field label="Range" className="w-44" htmlFor="analyticsRange">
            <Select id="analyticsRange" value={range} onChange={(event) => setRange(event.target.value)}>
              {RANGES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        }
      />

      <Tabs tabs={tabs} value={tab} onChange={setTab} className="w-fit" />

      {tab === "overview" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              icon={<Sun className="h-4 w-4" />}
              tone="bg-amber-50 text-amber-600"
              label="Energy generated"
              value={`${compact(energy.data?.totals.energyKwh)} kWh`}
              hint={`${energy.data?.installations ?? 0} sites`}
            />
            <KpiCard
              icon={<TrendingUp className="h-4 w-4" />}
              tone="bg-brand-50 text-brand-600"
              label="Peak solar"
              value={`${decimal(energy.data?.totals.peakSolarKw, 1)} kW`}
              hint={`${energy.data?.byType.coldStorage ?? 0} cold · ${energy.data?.byType.waterPump ?? 0} pumps`}
            />
            <KpiCard
              icon={<Droplets className="h-4 w-4" />}
              tone="bg-sky-50 text-sky-600"
              label="Water pumped"
              value={`${compact((water.data?.totals.waterLitres ?? 0) / 1000)} kL`}
              hint="Across pump installations"
            />
            <KpiCard
              icon={<BarChart3 className="h-4 w-4" />}
              tone="bg-violet-50 text-violet-600"
              label="Granularity"
              value={titleCase(energy.data?.granularity ?? "day")}
              hint="Automatically selected"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Energy generation" description="Solar energy produced over the selected range">
              {energy.isPending ? (
                <Skeleton className="h-64 w-full" />
              ) : energy.isError ? (
                <ErrorPanel error={energy.error} onRetry={() => energy.refetch()} />
              ) : energySeries.length === 0 ? (
                <EmptyChart />
              ) : (
                <AreaTrend
                  data={energySeries}
                  xKey="label"
                  series={[
                    { key: "energy", label: "Energy (kWh)", color: "#10b981" },
                    { key: "peak", label: "Peak (kW)", color: "#f59e0b" },
                  ]}
                  height={280}
                  valueFormatter={(value) => decimal(value, 1)}
                />
              )}
            </SectionCard>
            <SectionCard title="Water output" description="Litres pumped over the selected range">
              {water.isPending ? (
                <Skeleton className="h-64 w-full" />
              ) : water.isError ? (
                <ErrorPanel error={water.error} onRetry={() => water.refetch()} />
              ) : waterSeries.length === 0 ? (
                <EmptyChart />
              ) : (
                <AreaTrend
                  data={waterSeries}
                  xKey="label"
                  series={[{ key: "water", label: "Water (L)", color: "#0ea5e9" }]}
                  height={280}
                  valueFormatter={(value) => compact(value)}
                />
              )}
            </SectionCard>
          </div>
        </div>
      ) : null}

      {tab === "energy" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <KpiCard icon={<Sun className="h-4 w-4" />} tone="bg-amber-50 text-amber-600" label="Total energy" value={`${compact(energy.data?.totals.energyKwh)} kWh`} hint="Selected range" />
            <KpiCard icon={<TrendingUp className="h-4 w-4" />} tone="bg-brand-50 text-brand-600" label="Peak solar" value={`${decimal(energy.data?.totals.peakSolarKw, 1)} kW`} hint="Highest instantaneous" />
            <KpiCard icon={<Activity className="h-4 w-4" />} tone="bg-sky-50 text-sky-600" label="Installations" value={String(energy.data?.installations ?? 0)} hint={`${energy.data?.byType.coldStorage ?? 0} cold storage`} />
          </div>
          <SectionCard title="Energy trend" description={`Bucketed by ${energy.data?.granularity ?? "day"}`}>
            {energy.isPending ? (
              <Skeleton className="h-80 w-full" />
            ) : energy.isError ? (
              <ErrorPanel error={energy.error} onRetry={() => energy.refetch()} />
            ) : energySeries.length === 0 ? (
              <EmptyChart />
            ) : (
              <BarTrend
                data={energySeries}
                xKey="label"
                series={[{ key: "energy", label: "Energy (kWh)", color: "#10b981" }]}
                height={340}
                valueFormatter={(value) => decimal(value, 1)}
              />
            )}
          </SectionCard>
        </div>
      ) : null}

      {tab === "water" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <KpiCard icon={<Droplets className="h-4 w-4" />} tone="bg-sky-50 text-sky-600" label="Total water" value={`${compact((water.data?.totals.waterLitres ?? 0) / 1000)} kL`} hint="Selected range" />
            <KpiCard icon={<Activity className="h-4 w-4" />} tone="bg-brand-50 text-brand-600" label="Installations" value={String(water.data?.installations ?? 0)} hint="Pump sites" />
            <KpiCard icon={<BarChart3 className="h-4 w-4" />} tone="bg-violet-50 text-violet-600" label="Buckets" value={String(water.data?.buckets.length ?? 0)} hint={`By ${water.data?.granularity ?? "day"}`} />
          </div>
          <SectionCard title="Water trend" description={`Bucketed by ${water.data?.granularity ?? "day"}`}>
            {water.isPending ? (
              <Skeleton className="h-80 w-full" />
            ) : water.isError ? (
              <ErrorPanel error={water.error} onRetry={() => water.refetch()} />
            ) : waterSeries.length === 0 ? (
              <EmptyChart />
            ) : (
              <BarTrend
                data={waterSeries}
                xKey="label"
                series={[{ key: "water", label: "Water (L)", color: "#0ea5e9" }]}
                height={340}
                valueFormatter={(value) => compact(value)}
              />
            )}
          </SectionCard>
        </div>
      ) : null}

      {tab === "maintenance" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <KpiCard icon={<Wrench className="h-4 w-4" />} tone="bg-brand-50 text-brand-600" label="Resolved" value={String(maintenance.data?.resolvedCount ?? 0)} hint="Selected range" />
            <KpiCard icon={<Activity className="h-4 w-4" />} tone="bg-amber-50 text-amber-600" label="Avg resolution" value={maintenance.data?.avgResolutionHours ? `${decimal(maintenance.data.avgResolutionHours, 1)} h` : "—"} hint="From creation to resolved" />
            <KpiCard icon={<BarChart3 className="h-4 w-4" />} tone="bg-sky-50 text-sky-600" label="Technicians" value={String(maintenance.data?.technicians.length ?? 0)} hint="With assignments" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Work order trend" description="Requests created per month">
              {maintenance.isPending ? (
                <Skeleton className="h-64 w-full" />
              ) : maintenance.isError ? (
                <ErrorPanel error={maintenance.error} onRetry={() => maintenance.refetch()} />
              ) : maintenanceTrend.length === 0 ? (
                <EmptyChart />
              ) : (
                <BarTrend
                  data={maintenanceTrend}
                  xKey="label"
                  series={[{ key: "count", label: "Requests", color: "#10b981" }]}
                  height={260}
                />
              )}
            </SectionCard>
            <SectionCard title="Status distribution" description="All work orders by current status">
              {maintenance.isPending ? (
                <Skeleton className="h-64 w-full" />
              ) : maintenanceStatus.length === 0 ? (
                <EmptyChart />
              ) : (
                <DonutChart data={maintenanceStatus} height={260} centerLabel="total" centerValue={String(maintenanceStatus.reduce((sum, row) => sum + row.value, 0))} />
              )}
            </SectionCard>
          </div>

          <SectionCard title="Technician performance" description="Assigned versus resolved work orders">
            {maintenance.isPending ? (
              <Skeleton className="h-32 w-full" />
            ) : (maintenance.data?.technicians ?? []).length === 0 ? (
              <p className="text-xs text-slate-400">No technician assignments recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-2 font-semibold">Technician</th>
                      <th className="px-3 py-2 font-semibold">Assigned</th>
                      <th className="px-3 py-2 font-semibold">Resolved</th>
                      <th className="px-3 py-2 font-semibold">Completion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {(maintenance.data?.technicians ?? []).map((technician) => {
                      const rate = technician.assigned > 0 ? Math.round((technician.resolved / technician.assigned) * 100) : 0;
                      return (
                        <tr key={technician.technicianId}>
                          <td className="px-3 py-2 text-xs font-medium text-ink-800">{technician.name}</td>
                          <td className="px-3 py-2 text-xs text-slate-600">{technician.assigned}</td>
                          <td className="px-3 py-2 text-xs text-slate-600">{technician.resolved}</td>
                          <td className="px-3 py-2">
                            <Badge tone={rate >= 80 ? "success" : rate >= 50 ? "warning" : "neutral"}>{rate}%</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      ) : null}

      {tab === "finance" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard icon={<IndianRupee className="h-4 w-4" />} tone="bg-brand-50 text-brand-600" label="Approved loans" value={inr(finance.data?.summary.approvedTotalPaise)} hint={`${finance.data?.summary.loans.approved ?? 0} approved`} />
            <KpiCard icon={<IndianRupee className="h-4 w-4" />} tone="bg-sky-50 text-sky-600" label="Outstanding" value={inr(finance.data?.summary.outstandingPaise)} hint="Principal balance" />
            <KpiCard icon={<IndianRupee className="h-4 w-4" />} tone="bg-amber-50 text-amber-600" label="Collected this month" value={inr(finance.data?.summary.collectionsThisMonthPaise)} hint={`${finance.data?.summary.paymentsThisMonth ?? 0} payments`} />
            <KpiCard icon={<IndianRupee className="h-4 w-4" />} tone="bg-rose-50 text-rose-600" label="Overdue" value={inr(finance.data?.summary.overduePaise)} hint={`${finance.data?.summary.overdueInstalments ?? 0} instalments`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Collections" description="Monthly repayment collections">
              {finance.isPending ? (
                <Skeleton className="h-64 w-full" />
              ) : finance.isError ? (
                <ErrorPanel error={finance.error} onRetry={() => finance.refetch()} />
              ) : financeCollections.length === 0 ? (
                <EmptyChart />
              ) : (
                <BarTrend
                  data={financeCollections}
                  xKey="label"
                  series={[{ key: "collected", label: "Collected (₹)", color: "#10b981" }]}
                  height={260}
                  valueFormatter={(value) => compact(value)}
                />
              )}
            </SectionCard>
            <SectionCard title="Payment methods" description="Share of collected value">
              {finance.isPending ? (
                <Skeleton className="h-64 w-full" />
              ) : methodSeries.length === 0 ? (
                <EmptyChart />
              ) : (
                <DonutChart data={methodSeries} height={260} valueFormatter={(value) => compact(value)} centerLabel="₹" />
              )}
            </SectionCard>
          </div>

          <SectionCard title="Plan performance" description="Approved loans by financing plan">
            {finance.isPending ? (
              <Skeleton className="h-24 w-full" />
            ) : (finance.data?.byPlan ?? []).length === 0 ? (
              <p className="text-xs text-slate-400">No approved loans yet.</p>
            ) : (
              <div className="space-y-2">
                {(finance.data?.byPlan ?? []).map((row) => (
                  <div key={row.plan} className="flex items-center justify-between rounded-lg border border-ink-100 px-3 py-2">
                    <div>
                      <p className="text-xs font-medium text-ink-800">{row.plan}</p>
                      <p className="text-[11px] text-slate-400">{row.count} approved loan(s)</p>
                    </div>
                    <p className="text-xs font-semibold text-ink-900">{inr(row.approvedPaise)}</p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      ) : null}

      {tab === "installations" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <KpiCard icon={<Sun className="h-4 w-4" />} tone="bg-amber-50 text-amber-600" label="Fleet energy" value={`${compact(installations.data?.aggregateUsage.energyKwh)} kWh`} hint="Selected range" />
            <KpiCard icon={<Droplets className="h-4 w-4" />} tone="bg-sky-50 text-sky-600" label="Fleet water" value={`${compact((installations.data?.aggregateUsage.waterLitres ?? 0) / 1000)} kL`} hint="Selected range" />
            <KpiCard icon={<Activity className="h-4 w-4" />} tone="bg-brand-50 text-brand-600" label="Installations" value={String(installations.data?.items.length ?? 0)} hint="In scope" />
          </div>
          <SectionCard title="Installation performance" description="Health, alerts and open work orders">
            {installations.isPending ? (
              <Skeleton className="h-64 w-full" />
            ) : installations.isError ? (
              <ErrorPanel error={installations.error} onRetry={() => installations.refetch()} />
            ) : (installations.data?.items ?? []).length === 0 ? (
              <p className="text-xs text-slate-400">No installations found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                      <th className="px-3 py-2 font-semibold">Installation</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Health</th>
                      <th className="px-3 py-2 font-semibold">Alerts</th>
                      <th className="px-3 py-2 font-semibold">Open work</th>
                      <th className="px-3 py-2 font-semibold">Operating hrs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {(installations.data?.items ?? []).map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2">
                          <Link href={`/installations/${item.id}`} className="block">
                            <span className="block text-xs font-semibold text-ink-900 hover:text-brand-800">{item.name}</span>
                            <span className="text-[11px] text-slate-400">
                              {item.code} · {titleCase(item.type)}
                            </span>
                          </Link>
                        </td>
                        <td className="px-3 py-2">
                          <OperationalBadge status={item.status} />
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-ink-800">{item.healthScore ?? "—"}</span>
                            <HealthBadge category={healthCategoryFromScore(item.healthScore)} />
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={item.activeAlerts > 0 ? "danger" : "neutral"}>{item.activeAlerts}</Badge>
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={item.openMaintenance > 0 ? "warning" : "neutral"}>{item.openMaintenance}</Badge>
                        </td>
                        <td className="px-3 py-2 text-xs text-slate-600">{item.totalOperatingHours === null || item.totalOperatingHours === undefined ? "—" : decimal(item.totalOperatingHours, 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}

function KpiCard({ icon, tone, label, value, hint }: { icon: React.ReactNode; tone: string; label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone}`}>{icon}</span>
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      </div>
      <p className="mt-2 text-lg font-semibold text-ink-900">{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p>
    </div>
  );
}

function EmptyChart() {
  return <div className="flex h-64 items-center justify-center text-sm text-slate-400">No data captured for this range.</div>;
}
