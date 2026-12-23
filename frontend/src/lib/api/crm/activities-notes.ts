import { apiRequest } from "@/lib/api/client";
import { base, buildQuery, unwrapItems } from "./helpers";
import type {
  CrmActivity,
  CrmActivityListParams,
  CrmNote,
  CrmNoteAudit,
  CrmNoteComment,
  CrmNoteType,
} from "./types";

export const activitiesNotesApi = {
  /* ------------------------------- Activities ----------------------------- */

  listActivities(businessId: number, params: CrmActivityListParams = {}) {
    return apiRequest<{ items: CrmActivity[]; total: number; page: number; limit: number }>(
      `${base(businessId)}/activities${buildQuery({ ...params })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  getActivity(businessId: number, activityId: number) {
    return apiRequest<CrmActivity>(`${base(businessId)}/activities/${activityId}`, { cacheTtlMs: 15000,
      method: "GET",
    });
  },

  createActivity(
    businessId: number,
    payload: {
      person_id?: number | null;
      lead_id?: number | null;
      code?: string | null;
      activity_type: string;
      subject?: string | null;
      description?: string | null;
      activity_date: string;
      deal_id?: number | null;
      is_task?: boolean;
      due_at?: string | null;
      status?: string | null;
      assigned_to_user_id?: number | null;
      outcome?: string | null;
      priority?: string | null;
    }
  ) {
    return apiRequest<CrmActivity>(`${base(businessId)}/activities`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateActivity(
    businessId: number,
    activityId: number,
    payload: {
      code?: string | null;
      activity_type?: string;
      subject?: string | null;
      description?: string | null;
      activity_date?: string;
      deal_id?: number | null;
      is_task?: boolean;
      due_at?: string | null;
      status?: string | null;
      assigned_to_user_id?: number | null;
      outcome?: string | null;
      priority?: string | null;
    }
  ) {
    return apiRequest<CrmActivity>(`${base(businessId)}/activities/${activityId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteActivity(businessId: number, activityId: number) {
    return apiRequest<unknown>(`${base(businessId)}/activities/${activityId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },


  /* ---------------------------------- Notes ------------------------------- */

  listNoteTypes(businessId: number) {
    return apiRequest<{ items?: CrmNoteType[] } | CrmNoteType[]>(
      `${base(businessId)}/note-types`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmNoteType>(d));
  },

  createNoteType(
    businessId: number,
    payload: {
      code: string;
      title_i18n: Record<string, string>;
      scheduling_mode?: string;
      allow_comments?: boolean;
      sort_order?: number;
    }
  ) {
    return apiRequest<CrmNoteType>(`${base(businessId)}/note-types`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateNoteType(
    businessId: number,
    typeId: number,
    payload: {
      title_i18n?: Record<string, string>;
      scheduling_mode?: string;
      allow_comments?: boolean;
      is_active?: boolean;
      sort_order?: number;
    }
  ) {
    return apiRequest<CrmNoteType>(`${base(businessId)}/note-types/${typeId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteNoteType(businessId: number, typeId: number) {
    return apiRequest<unknown>(`${base(businessId)}/note-types/${typeId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "DELETE",
    });
  },

  listNotes(businessId: number, fromDate: string, toDate: string) {
    return apiRequest<{ items?: CrmNote[] } | CrmNote[]>(
      `${base(businessId)}/notes${buildQuery({ from_date: fromDate, to_date: toDate })}`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmNote>(d));
  },

  getNote(businessId: number, noteId: number) {
    return apiRequest<CrmNote>(`${base(businessId)}/notes/${noteId}`, { cacheTtlMs: 15000, method: "GET" });
  },

  createNote(
    businessId: number,
    payload: {
      note_type_id: number;
      visibility: string;
      title?: string | null;
      body: string;
      occurs_on?: string | null;
      starts_at?: string | null;
      ends_at?: string | null;
      lead_id?: number | null;
      shared_user_ids?: number[] | null;
    }
  ) {
    return apiRequest<CrmNote>(`${base(businessId)}/notes`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateNote(
    businessId: number,
    noteId: number,
    payload: {
      note_type_id?: number;
      visibility?: string;
      title?: string | null;
      body?: string;
      occurs_on?: string | null;
      starts_at?: string | null;
      ends_at?: string | null;
      lead_id?: number | null;
      clear_lead?: boolean;
      status?: string;
      shared_user_ids?: number[] | null;
    }
  ) {
    return apiRequest<CrmNote>(`${base(businessId)}/notes/${noteId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteNote(businessId: number, noteId: number) {
    return apiRequest<unknown>(`${base(businessId)}/notes/${noteId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" });
  },

  listNoteComments(businessId: number, noteId: number) {
    return apiRequest<{ items?: CrmNoteComment[] } | CrmNoteComment[]>(
      `${base(businessId)}/notes/${noteId}/comments`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmNoteComment>(d));
  },

  createNoteComment(businessId: number, noteId: number, body: string) {
    return apiRequest<CrmNoteComment>(`${base(businessId)}/notes/${noteId}/comments`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify({ body }),
    });
  },

  deleteNoteComment(businessId: number, noteId: number, commentId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/notes/${noteId}/comments/${commentId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  listNoteAudit(businessId: number, noteId: number) {
    return apiRequest<{ items?: CrmNoteAudit[] } | CrmNoteAudit[]>(
      `${base(businessId)}/notes/${noteId}/audit`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmNoteAudit>(d));
  },
};
