import { apiRequest } from "@/lib/api/client";
import type { CreatePersonPayload, PersonRecord } from "@/types/person";

export const personsApi = {
  listPersons(
    businessId: number,
    params: { search?: string; page?: number; limit?: number } = {}
  ) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    return apiRequest<PersonRecord[] | { items?: PersonRecord[]; persons?: PersonRecord[] }>(
      `/api/v1/persons/businesses/${businessId}/persons`,
      {
        method: "POST",
        body: JSON.stringify({
          take: limit,
          skip: (page - 1) * limit,
          search: params.search || null,
        }),
      }
    ).then((d) => {
      if (Array.isArray(d)) return d;
      return d.items ?? d.persons ?? [];
    });
  },

  createPerson(businessId: number, payload: CreatePersonPayload) {
    return apiRequest<PersonRecord>(
      `/api/v1/persons/businesses/${businessId}/persons/create`,
      {
        method: "POST",
        body: JSON.stringify({
          alias_name: payload.nikename,
          mobile: payload.mobile,
          phone: payload.tel,
          email: payload.email,
          address: payload.address,
          person_type: payload.person_type,
        }),
      }
    );
  },

  listPersonsPaginated(
    businessId: number,
    params: {
      search?: string;
      page?: number;
      page_size?: number;
      is_active?: boolean;
    } = {}
  ) {
    const page = params.page ?? 1;
    const pageSize = params.page_size ?? 20;
    return apiRequest<{
      items?: PersonRecord[];
      persons?: PersonRecord[];
      total?: number;
    }>(`/api/v1/persons/businesses/${businessId}/persons`, {
      method: "POST",
      body: JSON.stringify({
        page,
        page_size: pageSize,
        take: pageSize,
        skip: (page - 1) * pageSize,
        search: params.search || null,
        ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
      }),
    }).then((d) => {
      const items = d.items ?? d.persons ?? [];
      return {
        items,
        total: d.total ?? items.length,
        page,
        page_size: pageSize,
      };
    });
  },

  bulkDeletePersons(businessId: number, ids: number[]) {
    return apiRequest<{ success?: boolean }>(
      `/api/v1/persons/businesses/${businessId}/persons/bulk-delete`,
      {
        method: "POST",
        body: JSON.stringify({ ids }),
      }
    );
  },

  deletePerson(personId: number) {
    return apiRequest<unknown>(`/api/v1/persons/persons/${personId}`, {
      method: "DELETE",
    });
  },
};
