"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Plus, Search, Wrench, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { formatDate, timeAgo, titleCase } from "@/lib/format";
import { refId, refName } from "@/lib/utils";
import type { Installation, Priority as PriorityType, MaintenanceRequest, MaintenanceSource, MaintenanceStatus } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/pagination";
import { MaintenanceStatusBadge, PriorityBadge } from "@/components/status-badge";

const STATUSES: MaintenanceStatus[] = ["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED", "CANCELLED"];
const PRIORITIES: PriorityType[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const SOURCES: MaintenanceSource[] = ["MANUAL", "ALERT", "PREVENTIVE"];

export default function MaintenancePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [source, setSource] = useState("");
  const [page, setPage] = useState(1);

  const filters = useMemo(
    () => ({
      page,
      limit: 12,
      status: status || undefined,
      priority: priority || undefined,
      source: source || undefined,
      search: deferredSearch || undefined,
      sort: "-createdAt",
    }),
    [page, status, priority, source, deferredSearch],
  );

  const list = useQuery({
    queryKey: qk.maintenance(filters),
    queryFn: () => api.getWithMeta<MaintenanceRequest[]>("/maintenance", filters),
  });

  const installations = useQuery({
    queryKey: qk.installations({ options: true, limit: 100 }),
    queryFn: () => api.getWithMeta<Installation[]>("/installations", { limit: 100, active: true }),
    enabled: Boolean(user && ["SUPER_ADMIN", "OWNER", "FARMER"].includes(user.role)),
  });

  const [open, setOpen] = useState(false);
  const [installationId, setInstallationId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requestPriority, setRequestPriority] = useState("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const createRequest = useMutation({
    mutationFn: () =>
      api.post<MaintenanceRequest>("/maintenance", {
        installation: installationId,
        title: title.trim(),
        description: description.trim() || undefined,
        priority: requestPriority,
        dueDate: dueDate || undefined,
      }),
    onSuccess: () => {
      toast.success("Maintenance request created");
      setOpen(false);
      setInstallationId("");
      setTitle("");
      setDescription("");
      setRequestPriority("MEDIUM");
      setDueDate("");
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: qk.maintenanceAll });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (error: Error) => setFormError(error.message),
  });

  const items = list.data?.data ?? [];
  const canRaise = user && ["SUPER_ADMIN", "OWNER", "FARMER"].includes(user.role);
  const hasFilters = Boolean(search || status || priority || source);

  const resetPage = () => setPage(1);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Maintenance"
        description="Work orders, technician assignments and preventive service schedules."
        meta={<span className="text-[11px] text-slate-400">{list.data?.meta?.total ?? 0} total requests</span>}
        actions={
          canRaise ? (
            <Button onClick={() => setOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              New request
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-surface p-3 shadow-card lg:flex-row lg:items-end">
        <Field label="Search" className="w-full lg:max-w-xs" htmlFor="maintenanceSearch">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="maintenanceSearch"
              className="pl-9"
              placeholder="Title, code or description"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                resetPage();
              }}
            />
          </div>
        </Field>
        <Field label="Status" className="w-full lg:w-40" htmlFor="maintenanceStatus">
          <Select
            id="maintenanceStatus"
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
        <Field label="Priority" className="w-full lg:w-36" htmlFor="maintenancePriority">
          <Select
            id="maintenancePriority"
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value);
              resetPage();
            }}
          >
            <option value="">All priorities</option>
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Source" className="w-full lg:w-40" htmlFor="maintenanceSource">
          <Select
            id="maintenanceSource"
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              resetPage();
            }}
          >
            <option value="">All sources</option>
            {SOURCES.map((value) => (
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
              setPriority("");
              setSource("");
              resetPage();
            }}
          >
            Clear
          </Button>
        ) : null}
      </div>

      <SectionCard title="Work orders" description="Most recent first">
        {list.isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        ) : list.isError ? (
          <ErrorPanel error={list.error} onRetry={() => list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Wrench className="h-5 w-5" />}
            title="No maintenance requests"
            description={hasFilters ? "No work orders match these filters." : "Raise a request to schedule service for an installation."}
            action={
              canRaise && !hasFilters ? (
                <Button size="sm" onClick={() => setOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                  New request
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2 font-semibold">Request</th>
                  <th className="px-3 py-2 font-semibold">Installation</th>
                  <th className="px-3 py-2 font-semibold">Priority</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Technician</th>
                  <th className="px-3 py-2 font-semibold">Due</th>
                  <th className="px-3 py-2 font-semibold">Raised</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((request) => {
                  const id = request.id ?? request._id;
                  return (
                    <tr key={id} className="group transition-colors hover:bg-brand-50/30">
                      <td className="px-3 py-2.5">
                        <Link href={`/maintenance/${id}`} className="block">
                          <span className="block text-xs font-semibold text-ink-900 group-hover:text-brand-800">{request.title}</span>
                          <span className="text-[11px] text-slate-400">
                            {request.code} · {titleCase(request.source)}
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Link
                          href={`/installations/${refId(request.installation) ?? ""}`}
                          className="text-xs font-medium text-brand-700 hover:text-brand-800"
                        >
                          {refName(request.installation) ?? "Installation"}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <PriorityBadge priority={request.priority} />
                      </td>
                      <td className="px-3 py-2.5">
                        <MaintenanceStatusBadge status={request.status} />
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {request.assignedTechnician ? refName(request.assignedTechnician) ?? "Assigned" : "Unassigned"}
                      </td>
                      <td className="px-3 py-2.5">
                        {request.dueDate ? (
                          <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                            <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                            {formatDate(request.dueDate)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-400">{request.createdAt ? timeAgo(request.createdAt) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3">
          <Pagination meta={list.data?.meta} onPageChange={setPage} />
        </div>
      </SectionCard>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New maintenance request"
        description="Raise a work order for one of your installations."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={createRequest.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => createRequest.mutate()}
              isLoading={createRequest.isPending}
              disabled={!installationId || title.trim().length < 3}
            >
              Create request
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Installation" htmlFor="requestInstallation" required>
            <Select id="requestInstallation" value={installationId} onChange={(event) => setInstallationId(event.target.value)}>
              <option value="">Select an installation</option>
              {(installations.data?.data ?? []).map((installation) => (
                <option key={installation.id ?? installation._id} value={installation.id ?? installation._id}>
                  {installation.name} · {installation.code}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Title" htmlFor="requestTitle" required>
            <Input
              id="requestTitle"
              placeholder="e.g. Compressor making unusual noise"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>
          <Field label="Description" htmlFor="requestDescription">
            <Textarea
              id="requestDescription"
              placeholder="Symptoms, safety notes and any recent changes."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Priority" htmlFor="requestPriority">
              <Select id="requestPriority" value={requestPriority} onChange={(event) => setRequestPriority(event.target.value)}>
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Due date" htmlFor="requestDueDate">
              <Input id="requestDueDate" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            </Field>
          </div>
          {formError ? <p className="text-xs font-medium text-rose-600">{formError}</p> : null}
        </div>
      </Modal>
    </div>
  );
}
