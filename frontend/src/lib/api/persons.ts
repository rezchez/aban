import { apiRequest } from "@/lib/api/client";
import type {
  CreatePersonPayload,
  PersonGroupRecord,
  PersonRecord,
  PersonsListResult,
} from "@/types/person";

interface RawPersonsResponse {
  items?: PersonRecord[];
  persons?: PersonRecord[];
  pagination?: {
    total?: number;
    page?: number;
    per_page?: number;
    total_pages?: number;
    has_next?: boolean;
    has_prev?: boolean;
  };
}

export const personsApi = {
  listPersons(
    businessId: number,
    params: {
      search?: string;
      page?: number;
      limit?: number;
      groupId?: number | null;
      sortBy?: string;
      sortDesc?: boolean;
    } = {}
  ): Promise<PersonsListResult> {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;

    const filter: Record<string, unknown> = {};
    if (params.groupId != null) {
      filter.group_id = params.groupId;
    }

    const body: Record<string, unknown> = {
      take: limit,
      skip: (page - 1) * limit,
      search: params.search?.trim() || null,
    };

    if (Object.keys(filter).length > 0) {
      body.filter = filter;
    }
    if (params.sortBy) {
      body.sort_by = params.sortBy;
      body.sort_desc = Boolean(params.sortDesc);
    }

    return apiRequest<PersonRecord[] | RawPersonsResponse>(
      `/api/v1/persons/businesses/${businessId}/persons`,
      {
        method: "POST",
        skipCacheInvalidation: true,
        body: JSON.stringify(body),
      }
    ).then((d) => {
      if (Array.isArray(d)) {
        return {
          items: d,
          pagination: {
            total: d.length,
            page,
            per_page: limit,
            total_pages: Math.max(1, Math.ceil(d.length / limit)),
            has_next: false,
            has_prev: page > 1,
          },
        };
      }
      const items = d.items ?? d.persons ?? [];
      const total = d.pagination?.total ?? items.length;
      const perPage = d.pagination?.per_page ?? limit;
      const totalPages =
        d.pagination?.total_pages ?? Math.max(1, Math.ceil(total / perPage));
      return {
        items,
        pagination: {
          total,
          page: d.pagination?.page ?? page,
          per_page: perPage,
          total_pages: totalPages,
          has_next: d.pagination?.has_next ?? page < totalPages,
          has_prev: d.pagination?.has_prev ?? page > 1,
        },
      };
    });
  },

  listPersonGroups(businessId: number): Promise<PersonGroupRecord[]> {
    return apiRequest<
      PersonGroupRecord[] | { items?: PersonGroupRecord[]; groups?: PersonGroupRecord[] }
    >(`/api/v1/persons/businesses/${businessId}/person-groups`, {
      method: "GET",
    })
      .then((d) => {
        if (Array.isArray(d)) return d;
        return d.items ?? d.groups ?? [];
      })
      .catch(() => []);
  },

  createPersonGroup(
    businessId: number,
    payload: {
      name: string;
      code?: string;
      description?: string;
      sort_order?: number;
      is_active?: boolean;
      profile_defaults?: Record<string, unknown>;
    }
  ): Promise<PersonGroupRecord> {
    return apiRequest<PersonGroupRecord>(
      `/api/v1/persons/businesses/${businessId}/person-groups`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/persons/businesses/${businessId}/person-groups`,
        ],
        body: JSON.stringify(payload),
      }
    );
  },

  updatePersonGroup(
    businessId: number,
    groupId: number,
    payload: {
      name: string;
      code?: string;
      description?: string;
      sort_order?: number;
      is_active?: boolean;
      profile_defaults?: Record<string, unknown>;
    }
  ): Promise<PersonGroupRecord> {
    return apiRequest<PersonGroupRecord>(
      `/api/v1/persons/businesses/${businessId}/person-groups/${groupId}`,
      {
        method: "PUT",
        invalidatePrefixes: [
          `/api/v1/persons/businesses/${businessId}/person-groups`,
          `/api/v1/persons/businesses/${businessId}/persons`,
        ],
        body: JSON.stringify(payload),
      }
    );
  },

  deletePersonGroup(businessId: number, groupId: number) {
    return apiRequest<unknown>(
      `/api/v1/persons/businesses/${businessId}/person-groups/${groupId}`,
      {
        method: "DELETE",
        invalidatePrefixes: [
          `/api/v1/persons/businesses/${businessId}/person-groups`,
          `/api/v1/persons/businesses/${businessId}/persons`,
        ],
      }
    );
  },

  createPerson(businessId: number, payload: CreatePersonPayload & Record<string, unknown>) {
    const body: Record<string, unknown> = {
      alias_name: payload.alias_name ?? payload.nikename,
      mobile: payload.mobile,
      phone: payload.phone ?? payload.tel,
      email: payload.email,
      address: payload.address,
      person_type: payload.person_type,
      ...payload,
    };
    delete body.nikename;
    delete body.tel;
    return apiRequest<PersonRecord>(
      `/api/v1/persons/businesses/${businessId}/persons/create`,
      {
        method: "POST",
        invalidatePrefixes: [
          `/api/v1/persons/businesses/${businessId}/persons`,
        ],
        body: JSON.stringify(body),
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
      skipCacheInvalidation: true,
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
        invalidatePrefixes: [
          `/api/v1/persons/businesses/${businessId}/persons`,
        ],
        body: JSON.stringify({ ids }),
      }
    );
  },

  deletePerson(personId: number) {
    return apiRequest<unknown>(`/api/v1/persons/persons/${personId}`, {
      method: "DELETE",
      invalidatePrefixes: ["/api/v1/persons/"],
    });
  },

};
