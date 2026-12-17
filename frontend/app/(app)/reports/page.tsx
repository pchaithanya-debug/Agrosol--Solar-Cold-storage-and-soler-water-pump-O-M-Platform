"use client";

import { useState, type ReactNode } from "react";
import {
  Banknote,
  BellRing,
  Download,
  FileSpreadsheet,
  FileText,
  Gauge,
  Wallet,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { titleCase } from "@/lib/format";
import type { AlertSeverity, AlertStatus, Installation, MaintenanceStatus } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";

const RANGES = [
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "365d", label: "Last 12 months" },
];

const ALERT_STATUSES: AlertStatus[] = ["OPEN", "ACKNOWLEDGED", "RESOLVED"];
const ALERT_SEVERITIES: AlertSeverity[] = ["WARNING", "CRITICAL"];
const MAINTENANCE_STATUSES: MaintenanceStatus[] = ["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED", "CANCELLED"];

function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function ReportCard({
  icon,
  title,
  description,
  format,
  onDownload,
  loading,
  disabled,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  format: string;
  onDownload: () => void;
  loading: boolean;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-ink-200 bg-surface p-4 shadow-card">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
      </div>
      {children ? <div className="mt-3 space-y-2">{children}</div> : null}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink-100 pt-3">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          <FileSpreadsheet className="h-3 w-3" />
          {format}
        </span>
        <Button
          size="sm"
          variant="secondary"
          onClick={onDownload}
          isLoading={loading}
          disabled={disabled}
          leftIcon={<Download className="h-3.5 w-3.5" />}
        >
          Download
        </Button>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const { user } = useAuth();
  const role = user?.role ?? null;
  const canViewFinanceReports = Boolean(role && ["SUPER_ADMIN", "FINANCE", "OWNER", "FARMER"].includes(role));

  const [range, setRange] = useState("30d");
  const [alertStatus, setAlertStatus] = useState("");
  const [alertSeverity, setAlertSeverity] = useState("");
  const [maintenanceStatus, setMaintenanceStatus] = useState("");
  const [installationId, setInstallationId] = useState("");
  const [downloading, setDownloading] = useState<string | null>(null);

  const installations = useQuery({
    queryKey: qk.installations({ reports: true, limit: 100 }),
    queryFn: () => api.getWithMeta<Installation[]>("/installations", { limit: 100 }),
  });

  const download = async (key: string, path: string, filename: string, query?: Record<string, string | undefined>) => {
    setDownloading(key);
    try {
      await api.download(path, filename, query);
      toast.success("Report downloaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to download report");
    } finally {
      setDownloading(null);
    }
  };

  const date = stamp();
  const selectedInstallation = (installations.data?.data ?? []).find((item) => item.id === installationId);
  const rangeLabel = RANGES.find((item) => item.value === range)?.label ?? "Selected range";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Export operational, maintenance and financial data for audits, reviews and compliance."
      />

      <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-surface p-3 shadow-card lg:flex-row lg:items-end">
        <Field label="Date range" className="w-full lg:w-48" htmlFor="reportRange">
          <Select id="reportRange" value={range} onChange={(event) => setRange(event.target.value)}>
            {RANGES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Alert status" className="w-full lg:w-44" htmlFor="reportAlertStatus">
          <Select id="reportAlertStatus" value={alertStatus} onChange={(event) => setAlertStatus(event.target.value)}>
            <option value="">All statuses</option>
            {ALERT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Alert severity" className="w-full lg:w-40" htmlFor="reportAlertSeverity">
          <Select id="reportAlertSeverity" value={alertSeverity} onChange={(event) => setAlertSeverity(event.target.value)}>
            <option value="">All severities</option>
            {ALERT_SEVERITIES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Maintenance status" className="w-full lg:w-44" htmlFor="reportMaintenanceStatus">
          <Select
            id="reportMaintenanceStatus"
            value={maintenanceStatus}
            onChange={(event) => setMaintenanceStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            {MAINTENANCE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <ReportCard
          icon={<FileSpreadsheet className="h-4 w-4" />}
          title="Installation register"
          description="All installations in scope with status, location, capacity, health, active alerts and open maintenance."
          format="CSV"
          loading={downloading === "installations"}
          onDownload={() => download("installations", "/reports/installations.csv", `sunphora-installations-${date}.csv`)}
        />

        <ReportCard
          icon={<BellRing className="h-4 w-4" />}
          title="Alert log"
          description="Alert history for the selected period with severity, status, reading value and threshold."
          format="CSV"
          loading={downloading === "alerts"}
          onDownload={() =>
            download("alerts", "/reports/alerts.csv", `sunphora-alerts-${date}.csv`, {
              range,
              status: alertStatus || undefined,
              severity: alertSeverity || undefined,
            })
          }
        >
          <p className="text-[11px] text-slate-400">
            {rangeLabel}
            {alertStatus ? ` · ${titleCase(alertStatus)}` : ""}
            {alertSeverity ? ` · ${titleCase(alertSeverity)}` : ""}
          </p>
        </ReportCard>

        <ReportCard
          icon={<Wrench className="h-4 w-4" />}
          title="Maintenance report"
          description="Work orders with priority, status, technician, due dates, resolution times and recorded cost."
          format="CSV"
          loading={downloading === "maintenance"}
          onDownload={() =>
            download("maintenance", "/reports/maintenance.csv", `sunphora-maintenance-${date}.csv`, {
              range,
              status: maintenanceStatus || undefined,
            })
          }
        >
          <p className="text-[11px] text-slate-400">
            {rangeLabel}
            {maintenanceStatus ? ` · ${titleCase(maintenanceStatus)}` : ""}
          </p>
        </ReportCard>

        <ReportCard
          icon={<Gauge className="h-4 w-4" />}
          title="Energy & water usage"
          description="Period-wise solar energy generation, water pumped and peak solar output across your fleet."
          format="CSV"
          loading={downloading === "usage"}
          onDownload={() =>
            download("usage", "/reports/usage.csv", `sunphora-usage-${date}.csv`, { range })
          }
        >
          <p className="text-[11px] text-slate-400">{rangeLabel}</p>
        </ReportCard>

        {canViewFinanceReports ? (
          <ReportCard
            icon={<Wallet className="h-4 w-4" />}
            title="Loan applications"
            description="Financing applications with farmer, installation, amounts, subsidy, status and decision details."
            format="CSV"
            loading={downloading === "loans"}
            onDownload={() => download("loans", "/reports/loans.csv", `sunphora-loans-${date}.csv`)}
          />
        ) : null}

        {canViewFinanceReports ? (
          <ReportCard
            icon={<Banknote className="h-4 w-4" />}
            title="Payments & collections"
            description="Recorded repayments with loan code, instalment, amount, method, reference and recorder."
            format="CSV"
            loading={downloading === "payments"}
            onDownload={() => download("payments", "/reports/payments.csv", `sunphora-payments-${date}.csv`)}
          />
        ) : null}

        <ReportCard
          icon={<FileText className="h-4 w-4" />}
          title="Installation report"
          description="Printable PDF summary with asset specification, health, sensors, recent alerts, maintenance and usage."
          format="PDF"
          loading={downloading === "pdf"}
          disabled={!installationId}
          onDownload={() => {
            if (!selectedInstallation) return;
            const safeName = selectedInstallation.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
            download("pdf", `/reports/installations/${selectedInstallation.id}.pdf`, `sunphora-${safeName || selectedInstallation.code}-${date}.pdf`);
          }}
        >
          <Field label="Installation" htmlFor="reportInstallation">
            <Select
              id="reportInstallation"
              value={installationId}
              onChange={(event) => setInstallationId(event.target.value)}
            >
              <option value="">Select an installation</option>
              {(installations.data?.data ?? []).map((installation) => (
                <option key={installation.id} value={installation.id}>
                  {installation.name} · {installation.code}
                </option>
              ))}
            </Select>
          </Field>
        </ReportCard>
      </div>

      <p className="text-[11px] text-slate-400">
        Reports are scoped to the installations you can access. All telemetry in this deployment is labelled simulated demo data.
      </p>
    </div>
  );
}
