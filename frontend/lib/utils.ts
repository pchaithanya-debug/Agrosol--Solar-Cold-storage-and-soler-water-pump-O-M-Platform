import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

type RefLike =
  | string
  | null
  | undefined
  | { id?: string | null; _id?: string | null; name?: string | null; code?: string | null; email?: string | null };

export function refId(value: RefLike): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  return value.id ?? value._id ?? undefined;
}

export function refName(value: RefLike): string | undefined {
  if (!value || typeof value === "string") return undefined;
  return value.name ?? value.code ?? value.email ?? undefined;
}

export function refLabel(value: RefLike, fallback = "—"): string {
  return refName(value) ?? refId(value) ?? fallback;
}

export function docId(doc: { id?: string; _id?: string } | null | undefined): string {
  return doc?.id ?? doc?._id ?? "";
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
