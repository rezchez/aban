export function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "boolean") {
      qs.set(key, value ? "true" : "false");
    } else {
      qs.set(key, String(value));
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export function base(businessId: number): string {
  return `/api/v1/crm/businesses/${businessId}`;
}

export function unwrapItems<T>(data: { items?: T[] } | T[]): T[] {
  return Array.isArray(data) ? data : data.items ?? [];
}

/* -------------------------------------------------------------------------- */
/*                                   API                                      */
/* -------------------------------------------------------------------------- */
