import type { PaginationMeta } from "./types";

const configuredApiBase = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
const API_BASE = configuredApiBase ? `${configuredApiBase}/api/v1` : "/api/v1";

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface Envelope<T, S = unknown> {
  success: boolean;
  data: T;
  meta?: PaginationMeta;
  summary?: S;
  error?: { code: string; message: string; details?: unknown };
}

export type QueryValue = string | number | boolean | null | undefined | Array<string | number>;

export function buildQuery(query?: Record<string, QueryValue>): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, String(item));
    } else {
      params.append(key, String(value));
    }
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        setTimeout(() => {
          refreshPromise = null;
        }, 0);
      });
  }
  return refreshPromise;
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
  skipAuthRefresh?: boolean;
  headers?: Record<string, string>;
}

async function parseEnvelope<T>(response: Response): Promise<Envelope<T>> {
  const text = await response.text();
  let payload: Envelope<T> | null = null;
  if (text) {
    try {
      payload = JSON.parse(text) as Envelope<T>;
    } catch {
      payload = null;
    }
  }
  if (!response.ok || !payload || payload.success === false) {
    const error = payload?.error;
    throw new ApiError(
      error?.message ?? (response.statusText || "Request failed"),
      error?.code ?? `HTTP_${response.status}`,
      response.status,
      error?.details,
    );
  }
  return payload;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<Envelope<T>> {
  const { method = "GET", body, query, signal, skipAuthRefresh, headers } = options;
  const url = `${API_BASE}${path}${buildQuery(query)}`;

  const execute = () =>
    fetch(url, {
      method,
      credentials: "include",
      signal,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let response = await execute();

  if (response.status === 401 && !skipAuthRefresh) {
    response = await execute().then(async (first) => {
      if (first.status !== 401) return first;
      const refreshed = await tryRefresh();
      if (!refreshed) return first;
      return execute();
    });
  }

  return parseEnvelope<T>(response);
}

export const api = {
  async get<T>(path: string, query?: Record<string, QueryValue>, signal?: AbortSignal): Promise<T> {
    const result = await request<T>(path, { query, signal });
    return result.data;
  },

  async getWithMeta<T, S = unknown>(path: string, query?: Record<string, QueryValue>, signal?: AbortSignal): Promise<Envelope<T, S>> {
    return request<T>(path, { query, signal }) as Promise<Envelope<T, S>>;
  },

  async post<T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">): Promise<T> {
    const result = await request<T>(path, { ...options, method: "POST", body });
    return result.data;
  },

  async patch<T>(path: string, body?: unknown): Promise<T> {
    const result = await request<T>(path, { method: "PATCH", body });
    return result.data;
  },

  async put<T>(path: string, body?: unknown): Promise<T> {
    const result = await request<T>(path, { method: "PUT", body });
    return result.data;
  },

  async del<T>(path: string): Promise<T> {
    const result = await request<T>(path, { method: "DELETE" });
    return result.data;
  },

  async login(email: string, password: string) {
    return request<{ user: import("./types").User }>("/auth/login", {
      method: "POST",
      body: { email, password },
      skipAuthRefresh: true,
    });
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role?: "FARMER" | "OWNER";
    address?: { village?: string; district?: string; state?: string };
  }) {
    return request<{ user: import("./types").User }>("/auth/register", {
      method: "POST",
      body: payload,
      skipAuthRefresh: true,
    });
  },

  async download(path: string, filename: string, query?: Record<string, QueryValue>): Promise<void> {
    const response = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
      credentials: "include",
    });
    if (!response.ok) {
      throw new ApiError("Unable to download the requested file", `HTTP_${response.status}`, response.status);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};
