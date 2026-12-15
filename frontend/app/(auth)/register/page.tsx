"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { ROLE_LABELS } from "@/lib/labels";

interface FormState {
  name: string;
  email: string;
  phone: string;
  role: "FARMER" | "OWNER";
  password: string;
  confirmPassword: string;
  village: string;
  district: string;
  state: string;
}

const INITIAL: FormState = {
  name: "",
  email: "",
  phone: "",
  role: "FARMER",
  password: "",
  confirmPassword: "",
  village: "",
  district: "",
  state: "",
};

export default function RegisterPage() {
  const { register, user } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState<FormState>(INITIAL);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) router.replace("/dashboard");
  }, [user, router]);

  const update = (key: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const address =
        form.village || form.district || form.state
          ? {
              village: form.village || undefined,
              district: form.district || undefined,
              state: form.state || undefined,
            }
          : undefined;
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim() || undefined,
        role: form.role,
        address,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-rise">
      <div className="rounded-2xl border border-ink-200 bg-white p-6 shadow-card sm:p-8">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink-900">Create your account</h1>
            <p className="mt-1 text-sm text-slate-500">
              Register as a farm owner or farmer to access your installations.
            </p>
          </div>
          <Link href="/" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-ink-200 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700">
            <ArrowLeft className="h-3.5 w-3.5" /> Landing page
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="name" required>
              <Input id="name" required autoComplete="name" placeholder="Ravi Kumar" value={form.name} onChange={update("name")} />
            </Field>
            <Field label="Phone" htmlFor="phone">
              <Input id="phone" autoComplete="tel" placeholder="+91 98765 43210" value={form.phone} onChange={update("phone")} />
            </Field>
          </div>

          <Field label="Email address" htmlFor="email" required>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={update("email")}
            />
          </Field>

          <Field label="Account type" htmlFor="role" required>
            <Select id="role" value={form.role} onChange={update("role")}>
              <option value="FARMER">{ROLE_LABELS.FARMER}</option>
              <option value="OWNER">{ROLE_LABELS.OWNER}</option>
            </Select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Password" htmlFor="password" hint="Minimum 8 characters" required>
              <Input
                id="password"
                type="password"
                required
                autoComplete="new-password"
                placeholder="••••••••"
                value={form.password}
                onChange={update("password")}
              />
            </Field>
            <Field label="Confirm password" htmlFor="confirmPassword" required>
              <Input
                id="confirmPassword"
                type="password"
                required
                autoComplete="new-password"
                placeholder="••••••••"
                value={form.confirmPassword}
                onChange={update("confirmPassword")}
              />
            </Field>
          </div>

          <fieldset className="space-y-3 rounded-lg border border-ink-200 bg-ink-50/50 p-3">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Address (optional)
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Village" htmlFor="village">
                <Input id="village" placeholder="Village" value={form.village} onChange={update("village")} />
              </Field>
              <Field label="District" htmlFor="district">
                <Input id="district" placeholder="District" value={form.district} onChange={update("district")} />
              </Field>
              <Field label="State" htmlFor="state">
                <Input id="state" placeholder="State" value={form.state} onChange={update("state")} />
              </Field>
            </div>
          </fieldset>

          {error ? (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <Button type="submit" className="w-full" size="lg" isLoading={submitting}>
            Create account
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:text-brand-800">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
