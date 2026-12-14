"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Pencil, Plus, Search, UserCheck, UserX, Users, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { formatDate, initials, timeAgo } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/labels";
import type { Role, User } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState, Skeleton, Switch } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/pagination";

const ROLES: Role[] = ["SUPER_ADMIN", "OWNER", "FARMER", "TECHNICIAN", "FINANCE"];

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [role, setRole] = useState("");
  const [active, setActive] = useState("");
  const [page, setPage] = useState(1);

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";
  const filters = useMemo(
    () => ({
      page,
      limit: 12,
      role: role || undefined,
      active: active || undefined,
      search: deferredSearch || undefined,
      sort: "name",
    }),
    [page, role, active, deferredSearch],
  );

  const users = useQuery({
    queryKey: qk.users(filters),
    queryFn: () => api.getWithMeta<User[]>("/users", filters),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["users"] });

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newRole, setNewRole] = useState<Role>("FARMER");
  const [phone, setPhone] = useState("");
  const [village, setVillage] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const resetCreate = () => {
    setName("");
    setEmail("");
    setPassword("");
    setNewRole("FARMER");
    setPhone("");
    setVillage("");
    setDistrict("");
    setState("");
    setCreateError(null);
  };

  const createUser = useMutation({
    mutationFn: () =>
      api.post<User>("/users", {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: newRole,
        phone: phone.trim() || undefined,
        address:
          village.trim() || district.trim() || state.trim()
            ? {
                village: village.trim() || undefined,
                district: district.trim() || undefined,
                state: state.trim() || undefined,
              }
            : undefined,
      }),
    onSuccess: () => {
      toast.success("User created");
      setCreateOpen(false);
      resetCreate();
      invalidate();
    },
    onError: (error: Error) => setCreateError(error.message),
  });

  const [editUser, setEditUser] = useState<User | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState<Role>("FARMER");
  const [editActive, setEditActive] = useState(true);
  const [editVillage, setEditVillage] = useState("");
  const [editDistrict, setEditDistrict] = useState("");
  const [editState, setEditState] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const openEdit = (target: User) => {
    setEditUser(target);
    setEditName(target.name);
    setEditPhone(target.phone ?? "");
    setEditRole(target.role);
    setEditActive(target.active);
    setEditVillage(target.address?.village ?? "");
    setEditDistrict(target.address?.district ?? "");
    setEditState(target.address?.state ?? "");
    setEditError(null);
  };

  const updateUser = useMutation({
    mutationFn: () =>
      api.patch<User>(`/users/${editUser?.id}`, {
        name: editName.trim(),
        phone: editPhone.trim() || undefined,
        role: editRole,
        active: editActive,
        address: {
          village: editVillage.trim() || undefined,
          district: editDistrict.trim() || undefined,
          state: editState.trim() || undefined,
        },
      }),
    onSuccess: () => {
      toast.success("User updated");
      setEditUser(null);
      invalidate();
    },
    onError: (error: Error) => setEditError(error.message),
  });

  const [resetUser, setResetUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);

  const resetPassword = useMutation({
    mutationFn: () => api.post(`/users/${resetUser?.id}/reset-password`, { password: newPassword }),
    onSuccess: () => {
      toast.success("Password reset");
      setResetUser(null);
      setNewPassword("");
      setResetError(null);
    },
    onError: (error: Error) => setResetError(error.message),
  });

  const [confirmTarget, setConfirmTarget] = useState<{ user: User; nextActive: boolean } | null>(null);

  const toggleActive = useMutation({
    mutationFn: () =>
      api.patch<User>(`/users/${confirmTarget?.user.id}`, { active: confirmTarget?.nextActive }),
    onSuccess: () => {
      toast.success(confirmTarget?.nextActive ? "User activated" : "User deactivated");
      setConfirmTarget(null);
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const items = users.data?.data ?? [];
  const hasFilters = Boolean(search || role || active);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users"
        description="Accounts, roles and access for administrators, owners, farmers, technicians and finance officers."
        meta={<span className="text-[11px] text-slate-400">{users.data?.meta?.total ?? 0} accounts</span>}
        actions={
          isSuperAdmin ? (
            <Button onClick={() => setCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              New user
            </Button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-surface p-3 shadow-card lg:flex-row lg:items-end">
        <Field label="Search" className="w-full lg:max-w-xs" htmlFor="userSearch">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="userSearch"
              className="pl-9"
              placeholder="Name, email or phone"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </Field>
        <Field label="Role" className="w-full lg:w-52" htmlFor="userRole">
          <Select
            id="userRole"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All roles</option>
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {ROLE_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status" className="w-full lg:w-40" htmlFor="userStatus">
          <Select
            id="userStatus"
            value={active}
            onChange={(event) => {
              setActive(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </Field>
        {hasFilters ? (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<X className="h-3.5 w-3.5" />}
            onClick={() => {
              setSearch("");
              setRole("");
              setActive("");
              setPage(1);
            }}
          >
            Clear
          </Button>
        ) : null}
      </div>

      <SectionCard title="Accounts" description="Sorted by name">
        {users.isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
        ) : users.isError ? (
          <ErrorPanel error={users.error} onRetry={() => users.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No users found"
            description={hasFilters ? "No accounts match these filters." : "Create the first account to get started."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-sm">
              <thead>
                <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2 font-semibold">User</th>
                  <th className="px-3 py-2 font-semibold">Role</th>
                  <th className="px-3 py-2 font-semibold">Phone</th>
                  <th className="px-3 py-2 font-semibold">Location</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Last login</th>
                  <th className="px-3 py-2 font-semibold">Joined</th>
                  {isSuperAdmin ? <th className="px-3 py-2 text-right font-semibold">Actions</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((row) => {
                  const self = row.id === currentUser?.id;
                  const location = [row.address?.village, row.address?.district, row.address?.state]
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <tr key={row.id}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-700">
                            {initials(row.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-900">
                              {row.name}
                              {self ? <span className="text-[10px] font-normal text-slate-400">(you)</span> : null}
                            </p>
                            <p className="truncate text-[11px] text-slate-400">{row.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{ROLE_LABELS[row.role]}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{row.phone || "—"}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{location || "—"}</td>
                      <td className="px-3 py-2.5">
                        <Badge tone={row.active ? "success" : "neutral"} dot>
                          {row.active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {row.lastLoginAt ? timeAgo(row.lastLoginAt) : "Never"}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {row.createdAt ? formatDate(row.createdAt) : "—"}
                      </td>
                      {isSuperAdmin ? (
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(row)}
                              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
                              aria-label={`Edit ${row.name}`}
                              title="Edit user"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setResetUser(row);
                                setNewPassword("");
                                setResetError(null);
                              }}
                              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
                              aria-label={`Reset password for ${row.name}`}
                              title="Reset password"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={self}
                              onClick={() => setConfirmTarget({ user: row, nextActive: !row.active })}
                              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-ink-100 hover:text-ink-700 disabled:cursor-not-allowed disabled:opacity-30"
                              aria-label={row.active ? `Deactivate ${row.name}` : `Activate ${row.name}`}
                              title={row.active ? "Deactivate user" : "Activate user"}
                            >
                              {row.active ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3">
          <Pagination meta={users.data?.meta} onPageChange={setPage} />
        </div>
      </SectionCard>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New user"
        description="Create an account and assign an initial role."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={createUser.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => createUser.mutate()}
              isLoading={createUser.isPending}
              disabled={name.trim().length < 2 || !email.includes("@") || password.length < 8}
            >
              Create user
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" htmlFor="newName" required>
              <Input id="newName" value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Role" htmlFor="newRole" required>
              <Select id="newRole" value={newRole} onChange={(event) => setNewRole(event.target.value as Role)}>
                {ROLES.map((value) => (
                  <option key={value} value={value}>
                    {ROLE_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Email" htmlFor="newEmail" required>
              <Input
                id="newEmail"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field label="Temporary password" htmlFor="newPassword" required hint="Minimum 8 characters.">
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <Field label="Phone" htmlFor="newPhone">
              <Input id="newPhone" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Village" htmlFor="newVillage">
              <Input id="newVillage" value={village} onChange={(event) => setVillage(event.target.value)} />
            </Field>
            <Field label="District" htmlFor="newDistrict">
              <Input id="newDistrict" value={district} onChange={(event) => setDistrict(event.target.value)} />
            </Field>
            <Field label="State" htmlFor="newState">
              <Input id="newState" value={state} onChange={(event) => setState(event.target.value)} />
            </Field>
          </div>
          {createError ? <p className="text-xs font-medium text-rose-600">{createError}</p> : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title={editUser ? `Edit ${editUser.name}` : "Edit user"}
        description="Update profile, role and account status."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditUser(null)} disabled={updateUser.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => updateUser.mutate()}
              isLoading={updateUser.isPending}
              disabled={editName.trim().length < 2}
            >
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" htmlFor="editName" required>
              <Input id="editName" value={editName} onChange={(event) => setEditName(event.target.value)} />
            </Field>
            <Field label="Phone" htmlFor="editPhone">
              <Input id="editPhone" value={editPhone} onChange={(event) => setEditPhone(event.target.value)} />
            </Field>
            <Field label="Role" htmlFor="editRole">
              <Select id="editRole" value={editRole} onChange={(event) => setEditRole(event.target.value as Role)}>
                {ROLES.map((value) => (
                  <option key={value} value={value}>
                    {ROLE_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end justify-between gap-3 pb-1.5">
              <span className="text-xs font-medium text-ink-700">Account active</span>
              <Switch checked={editActive} onCheckedChange={setEditActive} label="Account active" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Village" htmlFor="editVillage">
              <Input id="editVillage" value={editVillage} onChange={(event) => setEditVillage(event.target.value)} />
            </Field>
            <Field label="District" htmlFor="editDistrict">
              <Input id="editDistrict" value={editDistrict} onChange={(event) => setEditDistrict(event.target.value)} />
            </Field>
            <Field label="State" htmlFor="editState">
              <Input id="editState" value={editState} onChange={(event) => setEditState(event.target.value)} />
            </Field>
          </div>
          {editError ? <p className="text-xs font-medium text-rose-600">{editError}</p> : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(resetUser)}
        onClose={() => setResetUser(null)}
        title={resetUser ? `Reset password for ${resetUser.name}` : "Reset password"}
        description="Set a new temporary password. Existing sessions remain active."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetUser(null)} disabled={resetPassword.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => resetPassword.mutate()}
              isLoading={resetPassword.isPending}
              disabled={newPassword.length < 8}
            >
              Reset password
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="New password" htmlFor="resetPassword" required hint="Minimum 8 characters.">
            <Input
              id="resetPassword"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </Field>
          {resetError ? <p className="text-xs font-medium text-rose-600">{resetError}</p> : null}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => toggleActive.mutate()}
        title={
          confirmTarget
            ? `${confirmTarget.nextActive ? "Activate" : "Deactivate"} ${confirmTarget.user.name}?`
            : "Update account"
        }
        description={
          confirmTarget?.nextActive
            ? "The user will be able to sign in again with their existing credentials."
            : "The user will be signed out of new sessions and unable to sign in until reactivated."
        }
        confirmLabel={confirmTarget?.nextActive ? "Activate user" : "Deactivate user"}
        tone={confirmTarget?.nextActive ? "primary" : "danger"}
        isLoading={toggleActive.isPending}
      />
    </div>
  );
}
