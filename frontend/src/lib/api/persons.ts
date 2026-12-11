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

  deletePerson(personId: number) {
    return apiRequest<unknown>(`/api/v1/persons/persons/${personId}`, {
      method: "DELETE",
    });
  },
};
