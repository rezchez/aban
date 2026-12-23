import { apiRequest } from "@/lib/api/client";
import { base, buildQuery, unwrapItems } from "./helpers";
import type {
  CrmChatConversation,
  CrmChatMessage,
  CrmChatSettings,
  CrmChatWidget,
} from "./types";

export const chatApi = {
  /* -------------------------------- Web Chat ------------------------------ */

  getChatSettings(businessId: number) {
    return apiRequest<CrmChatSettings>(`${base(businessId)}/chat/crm-settings`, { cacheTtlMs: 30000,
      method: "GET",
    });
  },

  updateChatSettings(
    businessId: number,
    payload: { allow_web_chat_file_upload?: boolean; allow_web_chat_voice?: boolean }
  ) {
    return apiRequest<CrmChatSettings>(`${base(businessId)}/chat/crm-settings`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  listChatWidgets(businessId: number) {
    return apiRequest<{ items?: CrmChatWidget[] } | CrmChatWidget[]>(
      `${base(businessId)}/chat/widgets`,
      { cacheTtlMs: 15000, method: "GET" }
    ).then((d) => unwrapItems<CrmChatWidget>(d));
  },

  createChatWidget(
    businessId: number,
    payload: {
      name: string;
      allowed_origins?: string[] | null;
      settings?: Record<string, unknown> | null;
      is_active?: boolean;
    }
  ) {
    return apiRequest<CrmChatWidget>(`${base(businessId)}/chat/widgets`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateChatWidget(
    businessId: number,
    widgetId: number,
    payload: {
      name?: string;
      allowed_origins?: string[] | null;
      settings?: Record<string, unknown> | null;
      is_active?: boolean;
    }
  ) {
    return apiRequest<CrmChatWidget>(`${base(businessId)}/chat/widgets/${widgetId}`, { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`],
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  listChatConversations(
    businessId: number,
    params: { status?: string; limit?: number; offset?: number; search?: string } = {}
  ) {
    return apiRequest<{ items: CrmChatConversation[]; has_more: boolean }>(
      `${base(businessId)}/chat/conversations${buildQuery({ ...params })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  deleteChatConversation(businessId: number, conversationId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/chat/conversations/${conversationId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  deleteChatConversationsBulk(businessId: number, status?: string) {
    return apiRequest<{ deleted?: number }>(
      `${base(businessId)}/chat/conversations${buildQuery({ status })}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  patchChatConversation(
    businessId: number,
    conversationId: number,
    payload: {
      status?: string;
      assigned_to_user_id?: number;
      lead_id?: number;
      person_id?: number;
    }
  ) {
    return apiRequest<CrmChatConversation>(
      `${base(businessId)}/chat/conversations/${conversationId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "PATCH", body: JSON.stringify(payload) }
    );
  },

  listChatMessages(
    businessId: number,
    conversationId: number,
    params: { limit?: number; before_message_id?: number | null } = {}
  ) {
    return apiRequest<{ items: CrmChatMessage[]; has_more_older: boolean }>(
      `${base(businessId)}/chat/conversations/${conversationId}/messages${buildQuery({
        ...params,
      })}`,
      { cacheTtlMs: 15000, method: "GET" }
    );
  },

  postChatMessage(businessId: number, conversationId: number, payload: { body: string }) {
    return apiRequest<CrmChatMessage>(
      `${base(businessId)}/chat/conversations/${conversationId}/messages`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify(payload) }
    );
  },

  patchChatMessage(
    businessId: number,
    conversationId: number,
    messageId: number,
    payload: { body: string }
  ) {
    return apiRequest<CrmChatMessage>(
      `${base(businessId)}/chat/conversations/${conversationId}/messages/${messageId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "PATCH", body: JSON.stringify(payload) }
    );
  },

  deleteChatMessage(businessId: number, conversationId: number, messageId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/chat/conversations/${conversationId}/messages/${messageId}`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "DELETE" }
    );
  },

  markChatRead(businessId: number, conversationId: number, upToMessageId: number) {
    return apiRequest<unknown>(
      `${base(businessId)}/chat/conversations/${conversationId}/read`,
      { invalidatePrefixes: [`/api/v1/crm/businesses/${businessId}`], method: "POST", body: JSON.stringify({ up_to_message_id: upToMessageId }) }
    );
  },
};
