export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function parsePagination(query: Record<string, unknown>, defaultLimit = 20, maxLimit = 100): PaginationParams {
  const rawPage = Number(query.page ?? 1);
  const rawLimit = Number(query.limit ?? defaultLimit);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), maxLimit) : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

export function parseSort(sort?: unknown, allowed: string[] = [], fallback = '-createdAt'): Record<string, 1 | -1> {
  const raw = typeof sort === 'string' && sort.trim() ? sort.trim() : fallback;
  const fields = raw.split(',').map((f) => f.trim()).filter(Boolean);
  const result: Record<string, 1 | -1> = {};
  for (const field of fields) {
    const desc = field.startsWith('-');
    const name = desc ? field.slice(1) : field;
    if (allowed.length && !allowed.includes(name)) continue;
    result[name] = desc ? -1 : 1;
  }
  if (Object.keys(result).length === 0) {
    const fb = fallback.startsWith('-') ? fallback.slice(1) : fallback;
    result[fb] = fallback.startsWith('-') ? -1 : 1;
  }
  return result;
}

export function dateRange(from?: unknown, to?: unknown): { $gte?: Date; $lte?: Date } | undefined {
  const range: { $gte?: Date; $lte?: Date } = {};
  if (from) {
    const d = new Date(String(from));
    if (!Number.isNaN(d.getTime())) range.$gte = d;
  }
  if (to) {
    const d = new Date(String(to));
    if (!Number.isNaN(d.getTime())) range.$lte = d;
  }
  return Object.keys(range).length ? range : undefined;
}
