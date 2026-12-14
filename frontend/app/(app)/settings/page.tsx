"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Database,
  Pencil,
  RotateCcw,
  Save,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { formatDateTime, formatBytes, timeAgo, titleCase, uptime } from "@/lib/format";
import { INSTALLATION_TYPE_LABELS, SENSOR_LABELS } from "@/lib/labels";
import type { AlertSeverity, AuditLog, FaultRule, Priority, SystemSetting, SystemStatus } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, Skeleton, Switch } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs } from "@/components/ui/tabs";
import { Pagination } from "@/components/pagination";

const TABS = [
  { value: "general", label: "General" },
  { value: "faults", label: "Fault rules" },
  { value: "audit", label: "Audit log" },
  { value: "system", label: "System" },
];

const SEVERITIES: AlertSeverity[] = ["WARNING", "CRITICAL"];
const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const ENTITY_TYPES = [
  "User",
  "Installation",
  "Sensor",
  "Alert",
  "MaintenanceRequest",
  "LoanApplication",
  "FinancingPlan",
  "Payment",
  "SystemSetting",
  "FaultRule",
  "Simulation",
];

function settingInputValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("general");

  const settings = useQuery({
    queryKey: qk.settings,
    queryFn: () => api.get<SystemSetting[]>("/admin/settings"),
    enabled: tab === "general",
  });

  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const saveSettings = useMutation({
    mutationFn: () => {
      const all = settings.data ?? [];
      const updates = Object.entries(edits).map(([key, value]) => {
        const setting = all.find((item) => item.key === key);
        if (setting && typeof setting.value === "number") {
          return { key, value: value === "" ? 0 : Number(value) };
        }
        return { key, value };
      });
      return api.put<SystemSetting[]>("/admin/settings", { settings: updates });
    },
    onSuccess: () => {
      toast.success("Settings saved");
      setEdits({});
      setSaveError(null);
      queryClient.invalidateQueries({ queryKey: qk.settings });
    },
    onError: (error: Error) => setSaveError(error.message),
  });

  const [resetKey, setResetKey] = useState<string | null>(null);
  const resetSetting = useMutation({
    mutationFn: () => api.post(`/admin/settings/${resetKey}/reset`),
    onSuccess: () => {
      toast.success("Setting reset to default");
      setResetKey(null);
      setEdits((previous) => {
        if (!resetKey) return previous;
        const next = { ...previous };
        delete next[resetKey];
        return next;
      });
      queryClient.invalidateQueries({ queryKey: qk.settings });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const groupedSettings = useMemo(() => {
    const groups = new Map<string, SystemSetting[]>();
    for (const setting of settings.data ?? []) {
      const list = groups.get(setting.group) ?? [];
      list.push(setting);
      groups.set(setting.group, list);
    }
    return [...groups.entries()];
  }, [settings.data]);

  const draftValue = (setting: SystemSetting) =>
    Object.prototype.hasOwnProperty.call(edits, setting.key) ? edits[setting.key] : setting.value;

  const setDraft = (key: string, value: unknown) => setEdits((previous) => ({ ...previous, [key]: value }));

  const faultRules = useQuery({
    queryKey: qk.faultRules,
    queryFn: () => api.get<FaultRule[]>("/admin/fault-rules"),
    enabled: tab === "faults",
  });

  const [editRule, setEditRule] = useState<FaultRule | null>(null);
  const [ruleEnabled, setRuleEnabled] = useState(true);
  const [ruleSeverity, setRuleSeverity] = useState<AlertSeverity>("WARNING");
  const [ruleThreshold, setRuleThreshold] = useState("");
  const [ruleDuration, setRuleDuration] = useState("0");
  const [ruleAutoMaintenance, setRuleAutoMaintenance] = useState(false);
  const [rulePriority, setRulePriority] = useState<Priority>("HIGH");
  const [ruleDescription, setRuleDescription] = useState("");
  const [ruleError, setRuleError] = useState<string | null>(null);

  const openRule = (rule: FaultRule) => {
    setEditRule(rule);
    setRuleEnabled(Boolean(rule.enabled));
    setRuleSeverity((rule.severity as AlertSeverity) ?? "WARNING");
    setRuleThreshold(rule.thresholdOverride === null || rule.thresholdOverride === undefined ? "" : String(rule.thresholdOverride));
    setRuleDuration(String(rule.durationSeconds ?? 0));
    setRuleAutoMaintenance(Boolean(rule.autoMaintenance));
    setRulePriority((rule.maintenancePriority as Priority) ?? "HIGH");
    setRuleDescription(String(rule.description ?? ""));
    setRuleError(null);
  };

  const updateRule = useMutation({
    mutationFn: () =>
      api.patch<FaultRule>(`/admin/fault-rules/${editRule?.key}`, {
        enabled: ruleEnabled,
        severity: ruleSeverity,
        thresholdOverride: ruleThreshold.trim() === "" ? null : Number(ruleThreshold),
        durationSeconds: Number(ruleDuration) || 0,
        autoMaintenance: ruleAutoMaintenance,
        maintenancePriority: rulePriority,
        description: ruleDescription.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Fault rule updated");
      setEditRule(null);
      queryClient.invalidateQueries({ queryKey: qk.faultRules });
    },
    onError: (error: Error) => setRuleError(error.message),
  });

  const [resetRule, setResetRule] = useState<FaultRule | null>(null);
  const resetFaultRule = useMutation({
    mutationFn: () => api.post(`/admin/fault-rules/${resetRule?.key}/reset`),
    onSuccess: () => {
      toast.success("Fault rule reset");
      setResetRule(null);
      queryClient.invalidateQueries({ queryKey: qk.faultRules });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const [auditSearch, setAuditSearch] = useState("");
  const [auditEntity, setAuditEntity] = useState("");
  const [auditPage, setAuditPage] = useState(1);

  const auditFilters = useMemo(
    () => ({ page: auditPage, limit: 20, search: auditSearch || undefined, entityType: auditEntity || undefined }),
    [auditPage, auditSearch, auditEntity],
  );

  const audit = useQuery({
    queryKey: qk.auditLogs(auditFilters),
    queryFn: () => api.getWithMeta<AuditLog[]>("/admin/audit-logs", auditFilters),
    enabled: tab === "audit",
  });

  const system = useQuery({
    queryKey: qk.systemStatus,
    queryFn: () => api.get<SystemStatus>("/admin/system"),
    enabled: tab === "system",
    refetchInterval: 30_000,
  });

  const dirtyCount = Object.keys(edits).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Platform configuration, fault detection rules, audit trail and system health."
      />

      <Tabs tabs={TABS} value={tab} onChange={setTab} className="w-fit" />

      {tab === "general" ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-2 rounded-xl border border-ink-200 bg-surface p-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink-900">Platform configuration</p>
              <p className="text-xs text-slate-500">
                {dirtyCount > 0 ? `${dirtyCount} unsaved change${dirtyCount === 1 ? "" : "s"}` : "All changes saved"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEdits({});
                  setSaveError(null);
                }}
                disabled={dirtyCount === 0 || saveSettings.isPending}
              >
                Discard
              </Button>
              <Button
                size="sm"
                onClick={() => saveSettings.mutate()}
                isLoading={saveSettings.isPending}
                disabled={dirtyCount === 0}
                leftIcon={<Save className="h-3.5 w-3.5" />}
              >
                Save changes
              </Button>
            </div>
          </div>

          {settings.isPending ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-48 w-full" />
              ))}
            </div>
          ) : settings.isError ? (
            <ErrorPanel error={settings.error} onRetry={() => settings.refetch()} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {groupedSettings.map(([group, items]) => (
                <SectionCard key={group} title={group} description="Adjust operational defaults for this area.">
                  <div className="space-y-4">
                    {items.map((setting) => {
                      const value = draftValue(setting);
                      const changed = Object.prototype.hasOwnProperty.call(edits, setting.key);
                      return (
                        <div key={setting.key} className="rounded-lg border border-ink-100 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-ink-900">
                                {setting.key.replace(/^[^.]+\./, "").replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500">{setting.description}</p>
                            </div>
                            <div className="flex items-center gap-1">
                              {changed ? <Badge tone="warning">Edited</Badge> : null}
                              {!setting.editable ? <Badge tone="neutral">Locked</Badge> : null}
                              {setting.updatedAt ? (
                                <button
                                  type="button"
                                  onClick={() => setResetKey(setting.key)}
                                  className="rounded-md p-1 text-slate-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
                                  aria-label={`Reset ${setting.key}`}
                                  title="Reset to default"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                              ) : null}
                            </div>
                          </div>
                          <div className="mt-2">
                            {typeof setting.value === "boolean" ? (
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-xs text-slate-500">{value ? "Enabled" : "Disabled"}</span>
                                <Switch
                                  checked={Boolean(value)}
                                  disabled={!setting.editable}
                                  onCheckedChange={(checked) => setDraft(setting.key, checked)}
                                  label={setting.description}
                                />
                              </div>
                            ) : (
                              <Input
                                value={settingInputValue(value)}
                                type={typeof setting.value === "number" ? "number" : "text"}
                                disabled={!setting.editable}
                                onChange={(event) => setDraft(setting.key, event.target.value)}
                                aria-label={setting.description}
                              />
                            )}
                          </div>
                          <p className="mt-1.5 font-mono text-[10px] text-slate-400">{setting.key}</p>
                        </div>
                      );
                    })}
                  </div>
                </SectionCard>
              ))}
            </div>
          )}
          {saveError ? <p className="text-xs font-medium text-rose-600">{saveError}</p> : null}
        </div>
      ) : null}

      {tab === "faults" ? (
        <SectionCard
          title="Fault detection rules"
          description="Thresholds and severities used by the alert engine. Changes apply to the next telemetry evaluation."
        >
          {faultRules.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : faultRules.isError ? (
            <ErrorPanel error={faultRules.error} onRetry={() => faultRules.refetch()} />
          ) : (faultRules.data ?? []).length === 0 ? (
            <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title="No fault rules" description="Seeded fault rules will appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">Rule</th>
                    <th className="px-3 py-2 font-semibold">Applies to</th>
                    <th className="px-3 py-2 font-semibold">Condition</th>
                    <th className="px-3 py-2 font-semibold">Duration</th>
                    <th className="px-3 py-2 font-semibold">Severity</th>
                    <th className="px-3 py-2 font-semibold">Auto maintenance</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {(faultRules.data ?? []).map((rule) => (
                    <tr key={rule.key}>
                      <td className="px-3 py-2.5">
                        <p className="text-xs font-semibold text-ink-900">{rule.name ?? rule.key}</p>
                        <p className="font-mono text-[10px] text-slate-400">{rule.key}</p>
                        {rule.description ? <p className="mt-0.5 text-[11px] text-slate-500">{rule.description}</p> : null}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {rule.installationType ? INSTALLATION_TYPE_LABELS[rule.installationType] : "—"}
                        <span className="block text-[11px] text-slate-400">
                          {rule.sensorType ? SENSOR_LABELS[rule.sensorType] : "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        <span className="font-mono">
                          {String(rule.operator ?? "GT")} {rule.thresholdOverride ?? "default"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{rule.durationSeconds ?? 0}s</td>
                      <td className="px-3 py-2.5">
                        <Badge tone={rule.severity === "CRITICAL" ? "danger" : "warning"}>
                          {titleCase(rule.severity ?? "WARNING")}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5">
                        {rule.autoMaintenance ? (
                          <Badge tone="brand" dot>
                            On
                          </Badge>
                        ) : (
                          <span className="text-xs text-slate-400">Off</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={rule.enabled ? "success" : "neutral"} dot>
                          {rule.enabled ? "Enabled" : "Disabled"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openRule(rule)}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
                            aria-label={`Edit ${rule.key}`}
                            title="Edit rule"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setResetRule(rule)}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
                            aria-label={`Reset ${rule.key}`}
                            title="Reset rule"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : null}

      {tab === "audit" ? (
        <SectionCard title="Audit log" description="Every administrative and workflow action is recorded here.">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Search" className="w-full sm:max-w-xs" htmlFor="auditSearch">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="auditSearch"
                  className="pl-9"
                  placeholder="User, action or entity id"
                  value={auditSearch}
                  onChange={(event) => {
                    setAuditSearch(event.target.value);
                    setAuditPage(1);
                  }}
                />
              </div>
            </Field>
            <Field label="Entity" className="w-full sm:w-52" htmlFor="auditEntity">
              <Select
                id="auditEntity"
                value={auditEntity}
                onChange={(event) => {
                  setAuditEntity(event.target.value);
                  setAuditPage(1);
                }}
              >
                <option value="">All entities</option>
                {ENTITY_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </Select>
            </Field>
            {auditSearch || auditEntity ? (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<X className="h-3.5 w-3.5" />}
                onClick={() => {
                  setAuditSearch("");
                  setAuditEntity("");
                  setAuditPage(1);
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>

          {audit.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : audit.isError ? (
            <ErrorPanel error={audit.error} onRetry={() => audit.refetch()} />
          ) : (audit.data?.data ?? []).length === 0 ? (
            <EmptyState icon={<Activity className="h-5 w-5" />} title="No audit entries" description="Administrative actions will be listed here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[940px] text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">When</th>
                    <th className="px-3 py-2 font-semibold">User</th>
                    <th className="px-3 py-2 font-semibold">Action</th>
                    <th className="px-3 py-2 font-semibold">Entity</th>
                    <th className="px-3 py-2 font-semibold">Details</th>
                    <th className="px-3 py-2 font-semibold">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {(audit.data?.data ?? []).map((entry, index) => (
                    <tr key={entry.id ?? entry._id ?? `${entry.at}-${index}`}>
                      <td className="px-3 py-2.5 text-xs text-slate-500" title={formatDateTime(entry.at)}>
                        {timeAgo(entry.at)}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">{entry.userName || "System"}</td>
                      <td className="px-3 py-2.5">
                        <span className="font-mono text-[11px] text-ink-800">{entry.action}</span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {entry.entityType}
                        {entry.entityId ? <span className="block text-[10px] text-slate-400">{entry.entityId}</span> : null}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {entry.changes ? (
                          <details>
                            <summary className="cursor-pointer text-brand-700">View</summary>
                            <pre className="mt-1 max-w-xs overflow-x-auto rounded bg-ink-50 p-2 text-[10px]">
                              {JSON.stringify(entry.changes, null, 2)}
                            </pre>
                          </details>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400">{entry.ip || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3">
            <Pagination meta={audit.data?.meta} onPageChange={setAuditPage} />
          </div>
        </SectionCard>
      ) : null}

      {tab === "system" ? (
        <div className="space-y-4">
          {system.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-36 w-full" />
              ))}
            </div>
          ) : system.isError ? (
            <ErrorPanel error={system.error} onRetry={() => system.refetch()} />
          ) : system.data ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Users" value={system.data.counts.users} icon={<Server className="h-4 w-4" />} />
                <StatCard
                  label="Installations"
                  value={system.data.counts.installations}
                  accent="sky"
                  icon={<Wrench className="h-4 w-4" />}
                />
                <StatCard
                  label="Telemetry readings"
                  value={system.data.counts.readings.toLocaleString("en-IN")}
                  accent="violet"
                  icon={<Activity className="h-4 w-4" />}
                />
                <StatCard
                  label="Open alerts"
                  value={system.data.counts.openAlerts}
                  accent="rose"
                  icon={<SlidersHorizontal className="h-4 w-4" />}
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <SectionCard title="Application" description={system.data.app.name}>
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <Info label="Version" value={system.data.app.version} />
                    <Info label="Environment" value={titleCase(system.data.app.environment)} />
                    <Info label="Uptime" value={uptime(system.data.app.uptimeSeconds)} />
                    <Info label="Node" value={system.data.node} />
                  </dl>
                </SectionCard>

                <SectionCard title="Database" description="MongoDB connection">
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <Info label="Status" value={system.data.database.readyState === 1 ? "Connected" : `State ${system.data.database.readyState}`} />
                    <Info label="Name" value={system.data.database.name} />
                    <Info label="Host" value={system.data.database.host} />
                    <Info label="Heap used" value={formatBytes(system.data.memory.heapUsed)} />
                  </dl>
                </SectionCard>

                <SectionCard title="Simulator" description="Telemetry generation engine">
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <Info label="Running" value={system.data.simulator.running ? "Yes" : "No"} />
                    <Info
                      label="Interval"
                      value={system.data.simulator.intervalMs ? `${system.data.simulator.intervalMs / 1000}s` : "—"}
                    />
                    <Info
                      label="Last tick"
                      value={system.data.simulator.lastTickAt ? timeAgo(system.data.simulator.lastTickAt) : "—"}
                    />
                    <Info label="MQTT connected" value={system.data.simulator.mqttConnected ? "Yes" : "No"} />
                  </dl>
                </SectionCard>

                <SectionCard title="MQTT broker" description="Message transport for IoT devices">
                  <dl className="grid grid-cols-2 gap-3 text-xs">
                    <Info label="Enabled" value={system.data.mqtt.enabled ? "Yes" : "No"} />
                    <Info label="Connected" value={system.data.mqtt.connected ? "Yes" : "No"} />
                    <Info label="URL" value={system.data.mqtt.url ?? "Not configured"} />
                  </dl>
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Database className="h-3.5 w-3.5" />
                    Connection state is sampled every 30 seconds.
                  </p>
                </SectionCard>
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      <Modal
        open={Boolean(editRule)}
        onClose={() => setEditRule(null)}
        title={editRule ? editRule.name ?? editRule.key : "Edit fault rule"}
        description={editRule?.key}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditRule(null)} disabled={updateRule.isPending}>
              Cancel
            </Button>
            <Button onClick={() => updateRule.mutate()} isLoading={updateRule.isPending}>
              Save rule
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Severity" htmlFor="ruleSeverity">
              <Select
                id="ruleSeverity"
                value={ruleSeverity}
                onChange={(event) => setRuleSeverity(event.target.value as AlertSeverity)}
              >
                {SEVERITIES.map((value) => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Threshold override" htmlFor="ruleThreshold" hint="Leave blank to use the default threshold.">
              <Input
                id="ruleThreshold"
                type="number"
                step="0.1"
                value={ruleThreshold}
                onChange={(event) => setRuleThreshold(event.target.value)}
              />
            </Field>
            <Field label="Duration (seconds)" htmlFor="ruleDuration" hint="Condition must persist for this long.">
              <Input
                id="ruleDuration"
                type="number"
                min="0"
                max="86400"
                value={ruleDuration}
                onChange={(event) => setRuleDuration(event.target.value)}
              />
            </Field>
            <Field label="Maintenance priority" htmlFor="rulePriority">
              <Select
                id="rulePriority"
                value={rulePriority}
                onChange={(event) => setRulePriority(event.target.value as Priority)}
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border border-ink-100 px-3 py-2.5">
              <span className="text-xs font-medium text-ink-700">Rule enabled</span>
              <Switch checked={ruleEnabled} onCheckedChange={setRuleEnabled} label="Rule enabled" />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-ink-100 px-3 py-2.5">
              <span className="text-xs font-medium text-ink-700">Auto maintenance</span>
              <Switch
                checked={ruleAutoMaintenance}
                onCheckedChange={setRuleAutoMaintenance}
                label="Auto maintenance"
              />
            </div>
          </div>
          <Field label="Description" htmlFor="ruleDescription">
            <Textarea
              id="ruleDescription"
              value={ruleDescription}
              onChange={(event) => setRuleDescription(event.target.value)}
            />
          </Field>
          {ruleError ? <p className="text-xs font-medium text-rose-600">{ruleError}</p> : null}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(resetKey)}
        onClose={() => setResetKey(null)}
        onConfirm={() => resetSetting.mutate()}
        title="Reset setting to default"
        description={`The stored value for "${resetKey ?? ""}" will be removed and the platform default restored.`}
        confirmLabel="Reset setting"
        isLoading={resetSetting.isPending}
      />

      <ConfirmDialog
        open={Boolean(resetRule)}
        onClose={() => setResetRule(null)}
        onConfirm={() => resetFaultRule.mutate()}
        title="Reset fault rule"
        description="Threshold override and duration will be cleared, and the rule will be re-enabled."
        confirmLabel="Reset rule"
        isLoading={resetFaultRule.isPending}
      />
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-ink-900">{value}</dd>
    </div>
  );
}
