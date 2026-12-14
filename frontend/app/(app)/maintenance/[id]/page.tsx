"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Package, Plus, Receipt, UserCog, Wrench } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, inr, rupees, timeAgo, titleCase, toPaise } from "@/lib/format";
import { refId, refName } from "@/lib/utils";
import type {
  MaintenanceDetail,
  MaintenanceRecord,
  MaintenanceStatus,
  User,
} from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Divider, Skeleton } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { MaintenanceStatusBadge, PriorityBadge } from "@/components/status-badge";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "timeline", label: "Timeline" },
  { value: "record", label: "Work record" },
];

const TRANSITIONS: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  OPEN: ["CANCELLED"],
  ASSIGNED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["RESOLVED", "CANCELLED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: [],
  CANCELLED: [],
};

const ACTION_LABELS: Partial<Record<MaintenanceStatus, string>> = {
  IN_PROGRESS: "Start work",
  RESOLVED: "Resolve",
  CLOSED: "Close request",
  CANCELLED: "Cancel request",
};

export default function MaintenanceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("overview");

  const detail = useQuery({
    queryKey: qk.maintenanceDetail(id),
    queryFn: () => api.get<MaintenanceDetail>(`/maintenance/${id}`),
    enabled: Boolean(id),
  });

  const technicians = useQuery({
    queryKey: qk.userOptions("TECHNICIAN"),
    queryFn: () => api.get<User[]>("/users/options", { roles: "TECHNICIAN" }),
    enabled: Boolean(user && ["SUPER_ADMIN", "OWNER"].includes(user.role)),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: qk.maintenanceDetail(id) });
    queryClient.invalidateQueries({ queryKey: qk.maintenanceAll });
    queryClient.invalidateQueries({ queryKey: qk.installation(refId(detail.data?.request.installation) ?? "") });
    queryClient.invalidateQueries({ queryKey: qk.dashboard });
  };

  const [assignOpen, setAssignOpen] = useState(false);
  const [technicianId, setTechnicianId] = useState("");
  const [assignNotes, setAssignNotes] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);

  const assign = useMutation({
    mutationFn: () =>
      api.post(`/maintenance/${id}/assign`, {
        technicianId,
        notes: assignNotes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Technician assigned");
      setAssignOpen(false);
      setTechnicianId("");
      setAssignNotes("");
      setAssignError(null);
      invalidate();
    },
    onError: (error: Error) => setAssignError(error.message),
  });

  const [target, setTarget] = useState<MaintenanceStatus | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);

  const statusMutation = useMutation({
    mutationFn: () =>
      api.patch(`/maintenance/${id}/status`, {
        status: target,
        note: statusNote.trim() || undefined,
        diagnosis: diagnosis.trim() || undefined,
        resolutionNotes: resolutionNotes.trim() || undefined,
        cancelReason: cancelReason.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Request updated");
      setTarget(null);
      setStatusNote("");
      setDiagnosis("");
      setResolutionNotes("");
      setCancelReason("");
      setStatusError(null);
      invalidate();
    },
    onError: (error: Error) => setStatusError(error.message),
  });

  const openStatus = (next: MaintenanceStatus) => {
    setTarget(next);
    setStatusNote("");
    setDiagnosis("");
    setResolutionNotes("");
    setCancelReason("");
    setStatusError(null);
  };

  if (detail.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Maintenance request" backHref="/maintenance" backLabel="Back to maintenance" />
        <ErrorPanel error={detail.error} onRetry={() => detail.refetch()} />
      </div>
    );
  }

  const { request, record, assignments } = detail.data;
  const installationId = refId(request.installation);
  const transitions = TRANSITIONS[request.status];
  const canAssign = user && ["SUPER_ADMIN", "OWNER"].includes(user.role) && !["CLOSED", "CANCELLED"].includes(request.status);
  const canRecord =
    record !== null ||
    (Boolean(request.assignedTechnician) && ["ASSIGNED", "IN_PROGRESS", "RESOLVED"].includes(request.status));

  return (
    <div className="space-y-5">
      <PageHeader
        title={request.title}
        description={`${request.code} · ${titleCase(request.source)} request`}
        backHref="/maintenance"
        backLabel="Back to maintenance"
        meta={
          <>
            <MaintenanceStatusBadge status={request.status} />
            <PriorityBadge priority={request.priority} />
            {installationId ? (
              <Link href={`/installations/${installationId}`} className="text-[11px] font-semibold text-brand-700 hover:text-brand-800">
                {refName(request.installation) ?? "Installation"}
              </Link>
            ) : null}
            <span className="text-[11px] text-slate-400">Raised {request.createdAt ? timeAgo(request.createdAt) : "—"}</span>
          </>
        }
        actions={
          <>
            {canAssign ? (
              <Button variant="secondary" onClick={() => setAssignOpen(true)} leftIcon={<UserCog className="h-4 w-4" />}>
                {request.assignedTechnician ? "Reassign" : "Assign technician"}
              </Button>
            ) : null}
            {transitions.map((next) => (
              <Button
                key={next}
                variant={next === "CANCELLED" ? "danger" : next === "CLOSED" ? "secondary" : "primary"}
                onClick={() => openStatus(next)}
              >
                {ACTION_LABELS[next] ?? titleCase(next)}
              </Button>
            ))}
          </>
        }
      />

      <Tabs tabs={TABS} value={tab} onChange={setTab} className="w-fit" />

      {tab === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <SectionCard title="Request details" description={`Raised ${request.createdAt ? formatDateTime(request.createdAt) : "—"}`}>
              <p className="text-sm text-slate-600">{request.description || "No description provided."}</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Info label="Source" value={titleCase(request.source)} />
                <Info label="Raised by" value={request.raisedBy ? refName(request.raisedBy) ?? "—" : "System"} />
                <Info label="Due date" value={request.dueDate ? formatDate(request.dueDate) : "Not set"} />
                <Info label="Total cost" value={inr(request.totalCostPaise)} />
                <Info label="Diagnosis" value={request.diagnosis || "—"} />
                <Info label="Resolution" value={request.resolutionNotes || "—"} />
                {request.cancelReason ? <Info label="Cancellation reason" value={request.cancelReason} /> : null}
              </div>
            </SectionCard>

            {record ? (
              <SectionCard title="Latest work record" description={`Updated ${record.updatedAt ? timeAgo(record.updatedAt) : "recently"}`}>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Info label="Labour" value={inr(record.labourCostPaise)} />
                  <Info label="Components" value={inr(record.componentsReplaced.reduce((sum, item) => sum + item.quantity * item.unitCostPaise, 0))} />
                  <Info label="Expenses" value={inr(record.expenses.reduce((sum, item) => sum + item.amountPaise, 0))} />
                </div>
                {record.notes ? <p className="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-xs text-slate-600">{record.notes}</p> : null}
                {record.activities.length > 0 ? (
                  <ul className="mt-3 space-y-1.5">
                    {record.activities.map((activity, index) => (
                      <li key={`${activity.performedAt}-${index}`} className="flex items-start gap-2 text-xs text-slate-600">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                        <span>
                          {activity.description}
                          <span className="ml-1 text-[10px] text-slate-400">{formatDateTime(activity.performedAt)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </SectionCard>
            ) : null}
          </div>

          <div className="space-y-4">
            <SectionCard title="Assignment" description="Technician and ownership">
              <div className="space-y-2 text-xs">
                <Info label="Assigned to" value={request.assignedTechnician ? refName(request.assignedTechnician) ?? "Technician" : "Unassigned"} />
                <Info label="Assigned by" value={request.assignedBy ? refName(request.assignedBy) ?? "—" : "—"} />
                <Info label="Assigned at" value={request.assignedAt ? formatDateTime(request.assignedAt) : "—"} />
                <Info label="Raised by" value={request.raisedBy ? refName(request.raisedBy) ?? "—" : "System"} />
              </div>
              {assignments.length > 0 ? (
                <>
                  <Divider className="my-3" />
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Assignment history</p>
                  <div className="mt-2 space-y-2">
                    {assignments.map((assignment) => (
                      <div key={assignment.id ?? assignment._id} className="rounded-lg border border-ink-100 px-3 py-2 text-xs">
                        <p className="font-medium text-ink-800">{refName(assignment.technician) ?? "Technician"}</p>
                        <p className="text-[10px] text-slate-400">
                          {formatDateTime(assignment.assignedAt)}
                          {assignment.assignedBy ? ` · by ${refName(assignment.assignedBy) ?? ""}` : ""}
                        </p>
                        {assignment.notes ? <p className="mt-1 text-slate-500">{assignment.notes}</p> : null}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </SectionCard>

            <SectionCard title="Preventive link" description="Automation context">
              <div className="space-y-2 text-xs">
                <Info label="Source" value={titleCase(request.source)} />
                <Info label="Schedule" value={request.schedule ? "Linked schedule" : "Not linked"} />
                <Info label="Alert" value={request.alert ? "Linked alert" : "Not linked"} />
              </div>
              {installationId ? (
                <Link href={`/installations/${installationId}`} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800">
                  <Wrench className="h-3.5 w-3.5" /> View installation
                </Link>
              ) : null}
            </SectionCard>
          </div>
        </div>
      ) : null}

      {tab === "timeline" ? (
        <SectionCard title="Status timeline" description="Every transition and note on this request">
          <div className="relative space-y-4 pl-5">
            <span className="absolute bottom-2 left-[5px] top-2 w-px bg-ink-200" aria-hidden />
            {request.timeline.map((entry, index) => (
              <div key={`${entry.status}-${entry.at}-${index}`} className="relative">
                <span className="absolute -left-5 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-500 shadow-sm" />
                <div className="flex flex-wrap items-center gap-2">
                  <MaintenanceStatusBadge status={entry.status} />
                  <span className="text-[11px] text-slate-400">{formatDateTime(entry.at)}</span>
                  {entry.by ? <span className="text-[11px] text-slate-500">by {refName(entry.by) ?? "user"}</span> : null}
                </div>
                {entry.note ? <p className="mt-1 text-xs text-slate-600">{entry.note}</p> : null}
              </div>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {tab === "record" ? (
        <div className="space-y-4">
          {canRecord ? (
            <RecordForm key={`${record?.id ?? "new"}-${record?.updatedAt ?? ""}`} id={id} record={record} onSaved={invalidate} />
          ) : (
            <SectionCard title="Work record" description="Unavailable">
              <p className="text-sm text-slate-500">
                {request.assignedTechnician
                  ? "Work records can be added once the request is assigned."
                  : "Assign a technician to begin recording work."}
              </p>
            </SectionCard>
          )}

          {record ? (
            <SectionCard title="Recorded costs" description="Consolidated from labour, components and expenses">
              <div className="grid gap-3 sm:grid-cols-3">
                <CostCard label="Labour" value={inr(record.labourCostPaise)} icon={<ClipboardList className="h-4 w-4" />} />
                <CostCard
                  label="Components"
                  value={inr(record.componentsReplaced.reduce((sum, item) => sum + item.quantity * item.unitCostPaise, 0))}
                  icon={<Package className="h-4 w-4" />}
                />
                <CostCard label="Expenses" value={inr(record.expenses.reduce((sum, item) => sum + item.amountPaise, 0))} icon={<Receipt className="h-4 w-4" />} />
              </div>
              <p className="mt-3 text-right text-sm font-semibold text-ink-900">Total: {inr(record.totalCostPaise)}</p>
              {record.componentsReplaced.length > 0 ? (
                <div className="mt-3 space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Components replaced</p>
                  {record.componentsReplaced.map((component, index) => (
                    <div key={`${component.name}-${index}`} className="flex justify-between gap-3 rounded-lg bg-ink-50 px-3 py-1.5 text-xs">
                      <span className="text-ink-700">
                        {component.name} × {component.quantity}
                      </span>
                      <span className="text-slate-500">{inr(component.quantity * component.unitCostPaise)}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              {record.expenses.length > 0 ? (
                <div className="mt-3 space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Other expenses</p>
                  {record.expenses.map((expense, index) => (
                    <div key={`${expense.label}-${index}`} className="flex justify-between gap-3 rounded-lg bg-ink-50 px-3 py-1.5 text-xs">
                      <span className="text-ink-700">
                        {expense.label}
                        {expense.note ? <span className="ml-1 text-slate-400">· {expense.note}</span> : null}
                      </span>
                      <span className="text-slate-500">{inr(expense.amountPaise)}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </SectionCard>
          ) : null}
        </div>
      ) : null}

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={request.assignedTechnician ? "Reassign technician" : "Assign technician"}
        description={request.title}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignOpen(false)} disabled={assign.isPending}>
              Cancel
            </Button>
            <Button onClick={() => assign.mutate()} isLoading={assign.isPending} disabled={!technicianId}>
              Save assignment
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Technician" htmlFor="technician" required>
            <Select id="technician" value={technicianId} onChange={(event) => setTechnicianId(event.target.value)}>
              <option value="">Select a technician</option>
              {(technicians.data ?? []).map((technician) => (
                <option key={technician.id} value={technician.id}>
                  {technician.name} · {technician.email}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Notes" htmlFor="assignNotes">
            <Textarea
              id="assignNotes"
              placeholder="Instructions or context for the technician."
              value={assignNotes}
              onChange={(event) => setAssignNotes(event.target.value)}
            />
          </Field>
          {assignError ? <p className="text-xs font-medium text-rose-600">{assignError}</p> : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={target ? ACTION_LABELS[target] ?? titleCase(target) : "Update status"}
        description={request.title}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTarget(null)} disabled={statusMutation.isPending}>
              Cancel
            </Button>
            <Button
              variant={target === "CANCELLED" ? "danger" : "primary"}
              onClick={() => statusMutation.mutate()}
              isLoading={statusMutation.isPending}
              disabled={
                (target === "CANCELLED" && cancelReason.trim().length < 3) ||
                (target === "RESOLVED" && resolutionNotes.trim().length < 3 && !request.resolutionNotes)
              }
            >
              Confirm
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {target === "RESOLVED" ? (
            <Field label="Resolution notes" htmlFor="resolutionNotes" required>
              <Textarea
                id="resolutionNotes"
                placeholder="What was fixed and how it was verified."
                value={resolutionNotes}
                onChange={(event) => setResolutionNotes(event.target.value)}
              />
            </Field>
          ) : null}
          {target === "CANCELLED" ? (
            <Field label="Cancellation reason" htmlFor="cancelReason" required>
              <Textarea
                id="cancelReason"
                placeholder="Why is this request being cancelled?"
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
              />
            </Field>
          ) : null}
          {target === "IN_PROGRESS" ? (
            <>
              <Field label="Diagnosis" htmlFor="statusDiagnosis">
                <Input
                  id="statusDiagnosis"
                  placeholder="Initial diagnosis (optional)"
                  value={diagnosis}
                  onChange={(event) => setDiagnosis(event.target.value)}
                />
              </Field>
              <Field label="Note" htmlFor="statusNote">
                <Textarea id="statusNote" placeholder="Work starting notes" value={statusNote} onChange={(event) => setStatusNote(event.target.value)} />
              </Field>
            </>
          ) : (
            <Field label="Note" htmlFor="statusNote">
              <Textarea id="statusNote" placeholder="Optional note for the timeline" value={statusNote} onChange={(event) => setStatusNote(event.target.value)} />
            </Field>
          )}
          {statusError ? <p className="text-xs font-medium text-rose-600">{statusError}</p> : null}
        </div>
      </Modal>
    </div>
  );
}

function RecordForm({
  id,
  record,
  onSaved,
}: {
  id: string;
  record: MaintenanceRecord | null;
  onSaved: () => void;
}) {
  const [diagnosis, setDiagnosis] = useState(record?.diagnosis ?? "");
  const [notes, setNotes] = useState(record?.notes ?? "");
  const [labour, setLabour] = useState(String(rupees(record?.labourCostPaise)));
  const [activity, setActivity] = useState("");
  const [activities, setActivities] = useState<string[]>([]);
  const [expenseLabel, setExpenseLabel] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenses, setExpenses] = useState<{ label: string; amountPaise: number }[]>([]);
  const [componentName, setComponentName] = useState("");
  const [componentQuantity, setComponentQuantity] = useState("1");
  const [componentCost, setComponentCost] = useState("");
  const [components, setComponents] = useState<{ name: string; quantity: number; unitCostPaise: number }[]>([]);

  const save = useMutation({
    mutationFn: () =>
      api.put(`/maintenance/${id}/record`, {
        diagnosis: diagnosis.trim() || undefined,
        notes: notes.trim() || undefined,
        labourCostPaise: toPaise(labour),
        activities: activities.map((description) => ({ description })),
        componentsReplaced: components,
        expenses,
      }),
    onSuccess: () => {
      toast.success("Work record saved");
      setActivities([]);
      setExpenses([]);
      setComponents([]);
      setActivity("");
      setExpenseLabel("");
      setExpenseAmount("");
      setComponentName("");
      setComponentQuantity("1");
      setComponentCost("");
      onSaved();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <SectionCard title="Add work record" description="Log diagnosis, activities, parts and costs">
      <div className="space-y-3">
        <Field label="Diagnosis" htmlFor="recordDiagnosis">
          <Input id="recordDiagnosis" placeholder="Root cause diagnosis" value={diagnosis} onChange={(event) => setDiagnosis(event.target.value)} />
        </Field>
        <Field label="Notes" htmlFor="recordNotes">
          <Textarea id="recordNotes" placeholder="Work notes and verification" value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        <Field label="Labour cost (₹)" htmlFor="recordLabour" hint="Enter in rupees; stored as paise">
          <Input
            id="recordLabour"
            type="number"
            min={0}
            step="0.01"
            value={labour}
            onChange={(event) => setLabour(event.target.value)}
          />
        </Field>

        <Divider className="my-1" />

        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-700">Activities</p>
          <div className="flex gap-2">
            <Input placeholder="Describe a completed activity" value={activity} onChange={(event) => setActivity(event.target.value)} />
            <Button
              variant="secondary"
              onClick={() => {
                if (activity.trim().length < 2) return;
                setActivities((current) => [...current, activity.trim()]);
                setActivity("");
              }}
            >
              Add
            </Button>
          </div>
          {activities.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {activities.map((item, index) => (
                <li key={`${item}-${index}`} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-1.5 text-xs text-ink-700">
                  {item}
                  <button
                    type="button"
                    onClick={() => setActivities((current) => current.filter((_, position) => position !== index))}
                    className="text-[10px] font-medium text-rose-600"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-700">Components replaced</p>
          <div className="flex flex-wrap gap-2">
            <Input className="flex-1" placeholder="Part name" value={componentName} onChange={(event) => setComponentName(event.target.value)} />
            <Input
              className="w-20"
              type="number"
              min={1}
              placeholder="Qty"
              value={componentQuantity}
              onChange={(event) => setComponentQuantity(event.target.value)}
            />
            <Input
              className="w-28"
              type="number"
              min={0}
              step="0.01"
              placeholder="Unit ₹"
              value={componentCost}
              onChange={(event) => setComponentCost(event.target.value)}
            />
            <Button
              variant="secondary"
              onClick={() => {
                if (!componentName.trim()) return;
                setComponents((current) => [
                  ...current,
                  { name: componentName.trim(), quantity: Number(componentQuantity) || 1, unitCostPaise: toPaise(componentCost) },
                ]);
                setComponentName("");
                setComponentQuantity("1");
                setComponentCost("");
              }}
            >
              Add
            </Button>
          </div>
          {components.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {components.map((item, index) => (
                <li key={`${item.name}-${index}`} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-1.5 text-xs text-ink-700">
                  {item.name} × {item.quantity} · {inr(item.quantity * item.unitCostPaise)}
                  <button
                    type="button"
                    onClick={() => setComponents((current) => current.filter((_, position) => position !== index))}
                    className="text-[10px] font-medium text-rose-600"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium text-ink-700">Other expenses</p>
          <div className="flex flex-wrap gap-2">
            <Input className="flex-1" placeholder="Expense label" value={expenseLabel} onChange={(event) => setExpenseLabel(event.target.value)} />
            <Input
              className="w-28"
              type="number"
              min={0}
              step="0.01"
              placeholder="Amount ₹"
              value={expenseAmount}
              onChange={(event) => setExpenseAmount(event.target.value)}
            />
            <Button
              variant="secondary"
              onClick={() => {
                if (!expenseLabel.trim()) return;
                setExpenses((current) => [...current, { label: expenseLabel.trim(), amountPaise: toPaise(expenseAmount) }]);
                setExpenseLabel("");
                setExpenseAmount("");
              }}
            >
              Add
            </Button>
          </div>
          {expenses.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {expenses.map((item, index) => (
                <li key={`${item.label}-${index}`} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-1.5 text-xs text-ink-700">
                  {item.label} · {inr(item.amountPaise)}
                  <button
                    type="button"
                    onClick={() => setExpenses((current) => current.filter((_, position) => position !== index))}
                    className="text-[10px] font-medium text-rose-600"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex justify-end">
          <Button onClick={() => save.mutate()} isLoading={save.isPending} leftIcon={<Plus className="h-4 w-4" />}>
            Save record
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-ink-100 px-3 py-2">
      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 text-xs font-medium text-ink-800">{value}</p>
    </div>
  );
}

function CostCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-ink-100 px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-ink-900">{value}</p>
    </div>
  );
}
