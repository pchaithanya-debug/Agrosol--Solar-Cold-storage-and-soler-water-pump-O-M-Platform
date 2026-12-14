"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, BellRing, CheckCheck, CheckCircle2, Clock3, Search, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { formatDateTime, timeAgo, titleCase } from "@/lib/format";
import { SENSOR_LABELS } from "@/lib/labels";
import { docId, refId, refName } from "@/lib/utils";
import type { Alert, AlertSeverity, AlertStatus } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/pagination";
import { AlertSeverityBadge, AlertStatusBadge } from "@/components/status-badge";

interface AlertSummary {
  warning: number;
  critical: number;
  open: number;
}

const STATUSES: AlertStatus[] = ["OPEN", "ACKNOWLEDGED", "RESOLVED"];
const SEVERITIES: AlertSeverity[] = ["WARNING", "CRITICAL"];

export default function AlertsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const filters = useMemo(
    () => ({
      page,
      limit: 15,
      status: status || undefined,
      severity: severity || undefined,
      search: deferredSearch || undefined,
      sort: "-firstSeenAt",
    }),
    [page, status, severity, deferredSearch],
  );

  const list = useQuery({
    queryKey: qk.alerts(filters),
    queryFn: () => api.getWithMeta<Alert[], AlertSummary>("/alerts", filters),
  });

  const detail = useQuery({
    queryKey: ["alerts", "detail", activeId],
    queryFn: () => api.get<Alert>(`/alerts/${activeId}`),
    enabled: Boolean(activeId) && !(list.data?.data ?? []).some((alert) => docId(alert) === activeId),
  });

  const activeAlert = useMemo(() => {
    if (!activeId) return null;
    return detail.data ?? (list.data?.data ?? []).find((alert) => docId(alert) === activeId) ?? null;
  }, [activeId, detail.data, list.data?.data]);

  const summary = list.data?.summary;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: qk.alertsAll });
    queryClient.invalidateQueries({ queryKey: qk.dashboard });
    queryClient.invalidateQueries({ queryKey: qk.notificationsAll });
  };

  const action = useMutation({
    mutationFn: ({ id, verb, actionNote }: { id: string; verb: "acknowledge" | "resolve"; actionNote?: string }) =>
      api.post<Alert>(`/alerts/${id}/${verb}`, { note: actionNote || undefined }),
    onSuccess: (_data, variables) => {
      toast.success(variables.verb === "acknowledge" ? "Alert acknowledged" : "Alert resolved");
      setNote("");
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const bulk = useMutation({
    mutationFn: () => api.post<{ acknowledged: number; failed: number }>("/alerts/bulk-acknowledge", {
      ids: Array.from(selected),
    }),
    onSuccess: (result) => {
      toast.success(`${result.acknowledged} alert${result.acknowledged === 1 ? "" : "s"} acknowledged`);
      setSelected(new Set());
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const items = list.data?.data ?? [];
  const hasFilters = Boolean(search || status || severity);

  const toggleSelected = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected((current) => {
      if (current.size === items.length) return new Set();
      return new Set(items.map((alert) => docId(alert)));
    });
  };

  const resetPage = () => {
    setPage(1);
    setSelected(new Set());
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Alerts"
        description="Threshold breaches and fault-rule alerts across your installations."
        meta={
          <>
            <Badge tone="danger" dot>
              {summary?.critical ?? 0} critical
            </Badge>
            <Badge tone="warning" dot>
              {summary?.warning ?? 0} warning
            </Badge>
            <Badge tone="neutral">{summary?.open ?? 0} open</Badge>
          </>
        }
        actions={
          <Button
            variant="secondary"
            onClick={() => bulk.mutate()}
            disabled={selected.size === 0}
            isLoading={bulk.isPending}
            leftIcon={<CheckCheck className="h-4 w-4" />}
          >
            Acknowledge selected ({selected.size})
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard icon={<ShieldAlert className="h-4 w-4" />} label="Critical open" value={summary?.critical ?? 0} tone="text-rose-600 bg-rose-50" />
        <SummaryCard icon={<AlertTriangle className="h-4 w-4" />} label="Warnings" value={summary?.warning ?? 0} tone="text-amber-600 bg-amber-50" />
        <SummaryCard icon={<BellRing className="h-4 w-4" />} label="Total open" value={summary?.open ?? 0} tone="text-sky-600 bg-sky-50" />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-surface p-3 shadow-card lg:flex-row lg:items-end">
        <Field label="Search" className="w-full lg:max-w-xs" htmlFor="alertSearch">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="alertSearch"
              className="pl-9"
              placeholder="Title, message or rule"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                resetPage();
              }}
            />
          </div>
        </Field>
        <Field label="Status" className="w-full lg:w-44" htmlFor="alertStatus">
          <Select
            id="alertStatus"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              resetPage();
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Severity" className="w-full lg:w-44" htmlFor="alertSeverity">
          <Select
            id="alertSeverity"
            value={severity}
            onChange={(event) => {
              setSeverity(event.target.value);
              resetPage();
            }}
          >
            <option value="">All severities</option>
            {SEVERITIES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </Select>
        </Field>
        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            className="lg:mb-0.5"
            leftIcon={<X className="h-3.5 w-3.5" />}
            onClick={() => {
              setSearch("");
              setStatus("");
              setSeverity("");
              resetPage();
            }}
          >
            Clear filters
          </Button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-ink-200 bg-surface shadow-card">
        {list.isPending ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        ) : list.isError ? (
          <div className="p-4">
            <ErrorPanel error={list.error} onRetry={() => list.refetch()} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5" />}
            title="No alerts match this view"
            description="Everything is operating within thresholds for the selected filters."
          />
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-ink-100 bg-ink-50/60 px-4 py-2">
              <input
                type="checkbox"
                aria-label="Select all alerts"
                checked={selected.size === items.length && items.length > 0}
                onChange={toggleAll}
                className="h-3.5 w-3.5 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Select all</span>
            </div>
            <ul className="divide-y divide-ink-100">
              {items.map((alert) => {
                const id = docId(alert);
                const installationId = refId(alert.installation);
                const isSelected = selected.has(id);
                return (
                  <li
                    key={id || alert.ruleKey}
                    className={`flex cursor-pointer gap-3 px-4 py-3 transition-colors hover:bg-ink-50/70 ${isSelected ? "bg-brand-50/30" : ""}`}
                    onClick={() => {
                      setActiveId(id);
                      setNote("");
                    }}
                  >
                    <input
                      type="checkbox"
                      aria-label="Select alert"
                      checked={isSelected}
                      onClick={(event) => event.stopPropagation()}
                      onChange={() => toggleSelected(id)}
                      className="mt-1 h-3.5 w-3.5 shrink-0 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <AlertSeverityBadge severity={alert.severity} />
                        <AlertStatusBadge status={alert.status} />
                        {installationId ? (
                          <Link
                            href={`/installations/${installationId}`}
                            onClick={(event) => event.stopPropagation()}
                            className="text-[11px] font-medium text-brand-700 hover:text-brand-800"
                          >
                            {refName(alert.installation) ?? "Installation"}
                          </Link>
                        ) : null}
                        <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-slate-400">
                          <Clock3 className="h-3 w-3" /> {timeAgo(alert.lastSeenAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-ink-900">{alert.title}</p>
                      <p className="truncate text-xs text-slate-500">{alert.message}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                        <span>Rule: {alert.ruleKey}</span>
                        {alert.sensorType ? <span>{SENSOR_LABELS[alert.sensorType]}</span> : null}
                        {typeof alert.value === "number" ? <span>Value: {alert.value}</span> : null}
                        {typeof alert.threshold === "number" ? <span>Threshold: {alert.threshold}</span> : null}
                        <span>Occurrences: {alert.occurrenceCount ?? 1}</span>
                      </div>
                    </div>
                    <div className="hidden shrink-0 items-start gap-1.5 sm:flex" onClick={(event) => event.stopPropagation()}>
                      {alert.status === "OPEN" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => action.mutate({ id, verb: "acknowledge" })}
                          isLoading={action.isPending}
                        >
                          Acknowledge
                        </Button>
                      ) : null}
                      {alert.status !== "RESOLVED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => action.mutate({ id, verb: "resolve" })}
                          isLoading={action.isPending}
                        >
                          Resolve
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-ink-100 px-4 py-3">
              <Pagination meta={list.data?.meta} onPageChange={setPage} />
            </div>
          </>
        )}
      </div>

      <Modal
        open={Boolean(activeId)}
        onClose={() => setActiveId(null)}
        title={activeAlert?.title ?? "Alert detail"}
        description={activeAlert ? `Rule ${activeAlert.ruleKey} · first seen ${formatDateTime(activeAlert.firstSeenAt)}` : undefined}
        size="lg"
        footer={
          activeAlert ? (
            <>
              {activeAlert.status === "OPEN" ? (
                <Button
                  variant="secondary"
                  onClick={() => action.mutate({ id: docId(activeAlert), verb: "acknowledge", actionNote: note })}
                  isLoading={action.isPending}
                >
                  Acknowledge
                </Button>
              ) : null}
              {activeAlert.status !== "RESOLVED" ? (
                <Button
                  onClick={() => action.mutate({ id: docId(activeAlert), verb: "resolve", actionNote: note })}
                  isLoading={action.isPending}
                >
                  Resolve alert
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {detail.isPending && activeId ? (
          <Skeleton className="h-40 w-full" />
        ) : activeAlert ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <AlertSeverityBadge severity={activeAlert.severity} />
              <AlertStatusBadge status={activeAlert.status} />
              {refId(activeAlert.installation) ? (
                <Link
                  href={`/installations/${refId(activeAlert.installation)}`}
                  className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                >
                  {refName(activeAlert.installation) ?? "View installation"}
                </Link>
              ) : null}
            </div>
            <p className="text-sm text-slate-600">{activeAlert.message}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <DetailItem label="Sensor" value={activeAlert.sensorType ? SENSOR_LABELS[activeAlert.sensorType] : "—"} />
              <DetailItem label="Trigger value" value={typeof activeAlert.value === "number" ? String(activeAlert.value) : "—"} />
              <DetailItem label="Threshold" value={typeof activeAlert.threshold === "number" ? String(activeAlert.threshold) : "—"} />
              <DetailItem label="Occurrences" value={String(activeAlert.occurrenceCount ?? 1)} />
              <DetailItem label="Last seen" value={formatDateTime(activeAlert.lastSeenAt)} />
              <DetailItem
                label="Acknowledged"
                value={activeAlert.acknowledgedAt ? `${formatDateTime(activeAlert.acknowledgedAt)}${activeAlert.acknowledgedBy ? ` · ${refName(activeAlert.acknowledgedBy) ?? ""}` : ""}` : "—"}
              />
              <DetailItem
                label="Resolved"
                value={activeAlert.resolvedAt ? `${formatDateTime(activeAlert.resolvedAt)}${activeAlert.resolvedBy ? ` · ${refName(activeAlert.resolvedBy) ?? ""}` : ""}` : "—"}
              />
              <DetailItem label="Maintenance" value={activeAlert.maintenanceRequest ? "Request linked" : "None linked"} />
            </div>
            {activeAlert.meta && Object.keys(activeAlert.meta).length > 0 ? (
              <div className="rounded-lg bg-ink-50 px-3 py-2 text-[11px] text-slate-500">
                {Object.entries(activeAlert.meta)
                  .filter(([key]) => key !== "acknowledgedByName" && key !== "resolvedByName")
                  .map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-3">
                      <span>{titleCase(key)}</span>
                      <span className="text-right font-medium text-ink-700">{String(value)}</span>
                    </div>
                  ))}
              </div>
            ) : null}
            {activeAlert.status !== "RESOLVED" ? (
              <Field label="Action note (optional)" htmlFor="alertNote">
                <Textarea
                  id="alertNote"
                  placeholder="Add context for your team before acknowledging or resolving."
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </Field>
            ) : null}
          </div>
        ) : (
          <ErrorPanel error={detail.error} onRetry={() => detail.refetch()} />
        )}
      </Modal>
    </div>
  );
}

function SummaryCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-ink-200 bg-surface p-4 shadow-card">
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tone}`}>{icon}</span>
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
        <p className="text-lg font-semibold text-ink-900">{value}</p>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-ink-100 px-3 py-2">
      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 text-xs font-medium text-ink-800">{value}</p>
    </div>
  );
}
