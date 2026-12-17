"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Mail, MapPin, Phone, ShieldCheck, UserCircle } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { formatDate, initials, timeAgo } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/labels";
import type { User } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { SectionCard } from "@/components/query-state";

const ROLE_SCOPE: Record<string, string> = {
  SUPER_ADMIN: "Full platform access including users, settings, fault rules and audit logs.",
  OWNER: "Oversight of installations, alerts, maintenance, financing and reports for owned sites.",
  FARMER: "Access to assigned installations, alerts, maintenance requests, financing and subsidies.",
  TECHNICIAN: "Assigned work orders, installation telemetry and maintenance records.",
  FINANCE: "Loan applications, repayments, subsidies, plans and financial reports.",
};

export default function ProfilePage() {
  const { user, refreshSession } = useAuth();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<{
    name?: string;
    phone?: string;
    village?: string;
    district?: string;
    state?: string;
  }>({});
  const [profileError, setProfileError] = useState<string | null>(null);

  const name = form.name ?? user?.name ?? "";
  const phone = form.phone ?? user?.phone ?? "";
  const village = form.village ?? user?.address?.village ?? "";
  const district = form.district ?? user?.address?.district ?? "";
  const state = form.state ?? user?.address?.state ?? "";

  const saveProfile = useMutation({
    mutationFn: () =>
      api.patch<User>("/auth/me", {
        name: name.trim(),
        phone: phone.trim() || undefined,
        address: {
          village: village.trim() || undefined,
          district: district.trim() || undefined,
          state: state.trim() || undefined,
        },
      }),
    onSuccess: (result) => {
      toast.success("Profile updated");
      queryClient.setQueryData(qk.session, result);
      setForm({});
      setProfileError(null);
      refreshSession();
    },
    onError: (error: Error) => setProfileError(error.message),
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const passwordMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;
  const canChangePassword = currentPassword.length > 0 && newPassword.length >= 8 && newPassword === confirmPassword;

  const changePassword = useMutation({
    mutationFn: () =>
      api.post("/auth/change-password", {
        currentPassword,
        newPassword,
      }),
    onSuccess: () => {
      toast.success("Password changed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordError(null);
    },
    onError: (error: Error) => setPasswordError(error.message),
  });

  if (!user) return null;

  const location = [user.address?.village, user.address?.district, user.address?.state].filter(Boolean).join(", ");
  const profileDirty =
    name !== user.name ||
    phone !== (user.phone ?? "") ||
    village !== (user.address?.village ?? "") ||
    district !== (user.address?.district ?? "") ||
    state !== (user.address?.state ?? "");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Profile"
        description="Manage your personal details, contact information and account security."
      />

      <div className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-600 text-lg font-semibold text-white">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-ink-900">{user.name}</h2>
            <p className="text-sm text-slate-500">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge tone="brand">{ROLE_LABELS[user.role]}</Badge>
              <Badge tone={user.active ? "success" : "neutral"} dot>
                {user.active ? "Active" : "Inactive"}
              </Badge>
              {user.lastLoginAt ? (
                <span className="text-[11px] text-slate-400">Last login {timeAgo(user.lastLoginAt)}</span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionCard title="Personal details" description="Update how your name and contact details appear across Sunphora.">
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Full name" htmlFor="profileName" required>
                  <Input
                    id="profileName"
                    value={name}
                    onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))}
                  />
                </Field>
                <Field label="Phone" htmlFor="profilePhone">
                  <Input
                    id="profilePhone"
                    value={phone}
                    onChange={(event) => setForm((previous) => ({ ...previous, phone: event.target.value }))}
                  />
                </Field>
              </div>
              <Field label="Email" htmlFor="profileEmail" hint="Email changes are managed by an administrator.">
                <Input id="profileEmail" value={user.email} readOnly disabled />
              </Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Village" htmlFor="profileVillage">
                  <Input
                    id="profileVillage"
                    value={village}
                    onChange={(event) => setForm((previous) => ({ ...previous, village: event.target.value }))}
                  />
                </Field>
                <Field label="District" htmlFor="profileDistrict">
                  <Input
                    id="profileDistrict"
                    value={district}
                    onChange={(event) => setForm((previous) => ({ ...previous, district: event.target.value }))}
                  />
                </Field>
                <Field label="State" htmlFor="profileState">
                  <Input
                    id="profileState"
                    value={state}
                    onChange={(event) => setForm((previous) => ({ ...previous, state: event.target.value }))}
                  />
                </Field>
              </div>
              {profileError ? <p className="text-xs font-medium text-rose-600">{profileError}</p> : null}
            </div>
            <div className="mt-4 flex items-center justify-end gap-2 border-t border-ink-100 pt-3">
              <Button
                variant="secondary"
                onClick={() => {
                  setForm({});
                  setProfileError(null);
                }}
                disabled={!profileDirty || saveProfile.isPending}
              >
                Reset
              </Button>
              <Button
                onClick={() => saveProfile.mutate()}
                isLoading={saveProfile.isPending}
                disabled={!profileDirty || name.trim().length < 2}
              >
                Save changes
              </Button>
            </div>
          </SectionCard>

          <SectionCard title="Change password" description="Use a strong password of at least 8 characters.">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Current password" htmlFor="currentPassword" required>
                <Input
                  id="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </Field>
              <Field label="New password" htmlFor="newPassword" required>
                <Input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </Field>
              <Field
                label="Confirm new password"
                htmlFor="confirmPassword"
                required
                error={passwordMismatch ? "Passwords do not match" : undefined}
              >
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </Field>
            </div>
            {passwordError ? <p className="mt-2 text-xs font-medium text-rose-600">{passwordError}</p> : null}
            <div className="mt-4 flex items-center justify-end border-t border-ink-100 pt-3">
              <Button
                onClick={() => changePassword.mutate()}
                isLoading={changePassword.isPending}
                disabled={!canChangePassword}
                leftIcon={<KeyRound className="h-4 w-4" />}
              >
                Change password
              </Button>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="Account" description="Role and access information.">
            <dl className="space-y-3 text-xs">
              <div className="flex items-start gap-2">
                <UserCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-slate-500">Role</dt>
                  <dd className="mt-0.5 font-medium text-ink-900">{ROLE_LABELS[user.role]}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="mt-0.5 truncate font-medium text-ink-900">{user.email}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-slate-500">Phone</dt>
                  <dd className="mt-0.5 font-medium text-ink-900">{user.phone || "Not provided"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-slate-500">Location</dt>
                  <dd className="mt-0.5 font-medium text-ink-900">{location || "Not provided"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-slate-500">Member since</dt>
                  <dd className="mt-0.5 font-medium text-ink-900">
                    {user.createdAt ? formatDate(user.createdAt) : "—"}
                  </dd>
                </div>
              </div>
            </dl>
          </SectionCard>

          <SectionCard title="Access scope" description="What this role can do.">
            <p className="text-xs text-slate-600">{ROLE_SCOPE[user.role] ?? "Access is scoped to assigned resources."}</p>
            <p className="mt-3 text-[11px] text-slate-400">
              Contact a super administrator if you need additional access or an account change.
            </p>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
