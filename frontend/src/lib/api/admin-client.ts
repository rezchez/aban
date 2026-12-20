import { ApiError, apiRequest } from "@/lib/api/client";

export class AdminApiError extends Error {
  status: number;
  detail?: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.detail = detail;
  }
}

export async function adminRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  try {
    return await apiRequest<T>(path, { ...options, fiscalYearId: null });
  } catch (err) {
    if (err instanceof ApiError) {
      throw new AdminApiError(err.message, err.status, err.detail);
    }
    throw err;
  }
}
