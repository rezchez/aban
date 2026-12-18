"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Code2,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBusiness } from "@/components/business/BusinessContext";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  crmApi,
  type CrmChatConversation,
  type CrmChatMessage,
  type CrmChatSettings,
  type CrmChatWidget,
} from "@/lib/api/crm";
import { formatNumber } from "@/lib/utils";

const CONV_STATUSES = [
  { value: "open", label: "باز" },
  { value: "pending", label: "در انتظار" },
  { value: "resolved", label: "حل‌شده" },
];

function statusLabel(value: string): string {
  return CONV_STATUSES.find((s) => s.value === value)?.label || value;
}

function statusClass(value: string): string {
  switch (value) {
    case "resolved":
      return "bg-emerald-500/10 text-emerald-700 border-emerald-500/30";
    case "pending":
      return "bg-amber-500/10 text-amber-700 border-amber-500/30";
    default:
      return "bg-sky-500/10 text-sky-700 border-sky-500/30";
  }
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function visitorName(c: CrmChatConversation): string {
  const full = [c.visitor_first_name, c.visitor_last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return full || c.visitor_email || c.visitor_phone || `مکالمه #${c.id}`;
}

export default function CrmWebChatPage() {
  const businessId = useRequiredBusinessId();
  const { canAddSection } = useBusiness();

  const [tab, setTab] = useState<"conversations" | "widgets" | "settings">(
    "conversations"
  );

  // conversations
  const [conversations, setConversations] = useState<CrmChatConversation[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [convLoading, setConvLoading] = useState(true);
  const [convError, setConvError] = useState<string | null>(null);
  const [convStatus, setConvStatus] = useState("");
  const [convSearch, setConvSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [selectedConv, setSelectedConv] = useState<CrmChatConversation | null>(null);
  const [messages, setMessages] = useState<CrmChatMessage[]>([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [msgError, setMsgError] = useState<string | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<number | null>(null);
  const [editBody, setEditBody] = useState("");

  // widgets
  const [widgets, setWidgets] = useState<CrmChatWidget[]>([]);
  const [widgetsLoading, setWidgetsLoading] = useState(false);
  const [widgetsError, setWidgetsError] = useState<string | null>(null);
  const [widgetModalOpen, setWidgetModalOpen] = useState(false);
  const [editingWidget, setEditingWidget] = useState<CrmChatWidget | null>(null);
  const [widgetName, setWidgetName] = useState("");
  const [widgetOrigins, setWidgetOrigins] = useState("");
  const [widgetSettings, setWidgetSettings] = useState("{}");
  const [widgetActive, setWidgetActive] = useState(true);
  const [widgetSaving, setWidgetSaving] = useState(false);
  const [widgetFormError, setWidgetFormError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // settings
  const [settings, setSettings] = useState<CrmChatSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsInfo, setSettingsInfo] = useState<string | null>(null);
  const [allowUpload, setAllowUpload] = useState(false);
  const [allowVoice, setAllowVoice] = useState(false);

  const loadConversations = useCallback(
    async (nextOffset = 0, append = false) => {
      if (businessId == null) return;
      setConvLoading(true);
      setConvError(null);
      try {
        const res = await crmApi.listChatConversations(businessId, {
          status: convStatus || undefined,
          search: appliedSearch.trim() || undefined,
          limit: 30,
          offset: nextOffset,
        });
        setConversations((prev) => (append ? [...prev, ...res.items] : res.items));
        setHasMore(Boolean(res.has_more));
        setOffset(nextOffset);
      } catch (err) {
        setConvError(err instanceof Error ? err.message : "خطا در دریافت مکالمات");
      } finally {
        setConvLoading(false);
      }
    },
    [businessId, convStatus, appliedSearch]
  );

  function applyConversationSearch() {
    const next = convSearch.trim();
    if (next === appliedSearch) {
      void loadConversations(0, false);
    } else {
      setAppliedSearch(next);
    }
  }

  useEffect(() => {
    if (businessId == null || tab !== "conversations") return;
    void loadConversations(0, false);
  }, [businessId, tab, loadConversations]);

  const loadWidgets = useCallback(async () => {
    if (businessId == null) return;
    setWidgetsLoading(true);
    setWidgetsError(null);
    try {
      const res = await crmApi.listChatWidgets(businessId);
      setWidgets(res);
    } catch (err) {
      setWidgetsError(err instanceof Error ? err.message : "خطا در دریافت ویجت‌ها");
    } finally {
      setWidgetsLoading(false);
    }
  }, [businessId]);

  const loadSettings = useCallback(async () => {
    if (businessId == null) return;
    setSettingsLoading(true);
    setSettingsError(null);
    try {
      const res = await crmApi.getChatSettings(businessId);
      setSettings(res);
      setAllowUpload(Boolean(res.allow_web_chat_file_upload));
      setAllowVoice(Boolean(res.allow_web_chat_voice));
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "خطا در دریافت تنظیمات");
    } finally {
      setSettingsLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    if (tab === "widgets") void loadWidgets();
    if (tab === "settings") void loadSettings();
  }, [tab, loadWidgets, loadSettings]);

  async function loadMessages(conv: CrmChatConversation, beforeId?: number) {
    if (businessId == null) return;
    setMsgLoading(true);
    setMsgError(null);
    try {
      const res = await crmApi.listChatMessages(businessId, conv.id, {
        limit: 80,
        before_message_id: beforeId ?? null,
      });
      setMessages((prev) =>
        beforeId != null ? [...res.items, ...prev] : res.items
      );
      setHasOlder(Boolean(res.has_more_older));
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : "خطا در دریافت پیام‌ها");
    } finally {
      setMsgLoading(false);
    }
  }

  function selectConversation(conv: CrmChatConversation) {
    setSelectedConv(conv);
    setMessages([]);
    setHasOlder(false);
    setEditingMsgId(null);
    setReplyBody("");
    void loadMessages(conv);
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null || selectedConv == null) return;
    if (!replyBody.trim()) return;
    setSending(true);
    setMsgError(null);
    try {
      const msg = await crmApi.postChatMessage(businessId, selectedConv.id, {
        body: replyBody.trim(),
      });
      setMessages((prev) => [...prev, msg]);
      setReplyBody("");
      void loadConversations(0, false);
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : "خطا در ارسال پیام");
    } finally {
      setSending(false);
    }
  }

  async function markRead() {
    if (businessId == null || selectedConv == null) return;
    const incoming = messages.filter((m) => m.sender_role === "visitor");
    const last = incoming[incoming.length - 1];
    if (!last) return;
    setBusy(true);
    try {
      await crmApi.markChatRead(businessId, selectedConv.id, last.id);
      setMessages((prev) =>
        prev.map((m) =>
          m.sender_role === "visitor" && m.id <= last.id && !m.read_at
            ? { ...m, read_at: new Date().toISOString() }
            : m
        )
      );
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : "خطا در علامت‌گذاری خوانده‌شده");
    } finally {
      setBusy(false);
    }
  }

  async function patchConvStatus(status: string) {
    if (businessId == null || selectedConv == null) return;
    setBusy(true);
    setConvError(null);
    try {
      const updated = await crmApi.patchChatConversation(
        businessId,
        selectedConv.id,
        { status }
      );
      setSelectedConv(updated);
      setConversations((prev) =>
        prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c))
      );
    } catch (err) {
      setConvError(err instanceof Error ? err.message : "خطا در تغییر وضعیت مکالمه");
    } finally {
      setBusy(false);
    }
  }

  async function deleteConversation(conv: CrmChatConversation) {
    if (businessId == null) return;
    if (!window.confirm(`حذف مکالمه «${visitorName(conv)}» و همه پیام‌های آن؟`)) return;
    setBusy(true);
    setConvError(null);
    try {
      await crmApi.deleteChatConversation(businessId, conv.id);
      if (selectedConv?.id === conv.id) {
        setSelectedConv(null);
        setMessages([]);
      }
      await loadConversations(0, false);
    } catch (err) {
      setConvError(err instanceof Error ? err.message : "خطا در حذف مکالمه");
    } finally {
      setBusy(false);
    }
  }

  async function deleteBulk() {
    if (businessId == null) return;
    const scope = convStatus ? `وضعیت «${statusLabel(convStatus)}»` : "همه مکالمات";
    if (!window.confirm(`حذف ${scope}؟ این عملیات قابل بازگشت نیست.`)) return;
    setBusy(true);
    setConvError(null);
    try {
      await crmApi.deleteChatConversationsBulk(businessId, convStatus || undefined);
      setSelectedConv(null);
      setMessages([]);
      await loadConversations(0, false);
    } catch (err) {
      setConvError(err instanceof Error ? err.message : "خطا در حذف مکالمات");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMessage(messageId: number) {
    if (businessId == null || selectedConv == null) return;
    if (!window.confirm("حذف این پیام؟")) return;
    try {
      await crmApi.deleteChatMessage(businessId, selectedConv.id, messageId);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, body: "", is_deleted: true, deleted_at: new Date().toISOString() }
            : m
        )
      );
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : "خطا در حذف پیام");
    }
  }

  async function saveMessageEdit(messageId: number) {
    if (businessId == null || selectedConv == null) return;
    if (!editBody.trim()) return;
    try {
      const updated = await crmApi.patchChatMessage(
        businessId,
        selectedConv.id,
        messageId,
        { body: editBody.trim() }
      );
      setMessages((prev) => prev.map((m) => (m.id === messageId ? updated : m)));
      setEditingMsgId(null);
      setEditBody("");
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : "خطا در ویرایش پیام");
    }
  }

  function openWidgetModal(widget?: CrmChatWidget) {
    setEditingWidget(widget || null);
    setWidgetFormError(null);
    if (widget) {
      setWidgetName(widget.name);
      setWidgetOrigins((widget.allowed_origins || []).join("\n"));
      setWidgetSettings(JSON.stringify(widget.settings || {}, null, 2));
      setWidgetActive(widget.is_active);
    } else {
      setWidgetName("");
      setWidgetOrigins("");
      setWidgetSettings("{}");
      setWidgetActive(true);
    }
    setWidgetModalOpen(true);
  }

  async function saveWidget(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    if (!widgetName.trim()) {
      setWidgetFormError("نام ویجت الزامی است.");
      return;
    }
    let parsedSettings: Record<string, unknown>;
    try {
      const raw = widgetSettings.trim() || "{}";
      const parsed = JSON.parse(raw);
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("settings must be object");
      }
      parsedSettings = parsed as Record<string, unknown>;
    } catch {
      setWidgetFormError("تنظیمات باید یک شیء JSON معتبر باشد.");
      return;
    }
    const origins = widgetOrigins
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    setWidgetSaving(true);
    setWidgetFormError(null);
    try {
      if (editingWidget) {
        await crmApi.updateChatWidget(businessId, editingWidget.id, {
          name: widgetName.trim(),
          allowed_origins: origins,
          settings: parsedSettings,
          is_active: widgetActive,
        });
      } else {
        await crmApi.createChatWidget(businessId, {
          name: widgetName.trim(),
          allowed_origins: origins,
          settings: parsedSettings,
          is_active: widgetActive,
        });
      }
      setWidgetModalOpen(false);
      await loadWidgets();
    } catch (err) {
      setWidgetFormError(err instanceof Error ? err.message : "خطا در ذخیره ویجت");
    } finally {
      setWidgetSaving(false);
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (businessId == null) return;
    setSettingsSaving(true);
    setSettingsError(null);
    setSettingsInfo(null);
    try {
      const res = await crmApi.updateChatSettings(businessId, {
        allow_web_chat_file_upload: allowUpload,
        allow_web_chat_voice: allowVoice,
      });
      setSettings(res);
      setSettingsInfo("تنظیمات چت وب ذخیره شد.");
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات");
    } finally {
      setSettingsSaving(false);
    }
  }

  if (businessId == null) return null;

  return (
    <DashboardShell
      pageTitle="چت وب CRM"
      onRefresh={() => {
        if (tab === "conversations") void loadConversations(0, false);
        else if (tab === "widgets") void loadWidgets();
        else void loadSettings();
      }}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl border bg-background p-1">
            {(
              [
                { key: "conversations", label: "مکالمات", icon: MessageSquare },
                { key: "widgets", label: "ویجت‌ها", icon: Code2 },
                { key: "settings", label: "تنظیمات", icon: Settings },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    tab === t.key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ----------------------------- Conversations ----------------------------- */}
        {tab === "conversations" && (
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={convSearch}
                    onChange={(e) => setConvSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") applyConversationSearch();
                    }}
                    placeholder="جستجوی نام، ایمیل، موبایل یا شناسه مکالمه..."
                    className="min-w-48 flex-1 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                  <select
                    value={convStatus}
                    onChange={(e) => setConvStatus(e.target.value)}
                    className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  >
                    <option value="">همه وضعیت‌ها</option>
                    {CONV_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => applyConversationSearch()}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                  >
                    <Search className="h-3.5 w-3.5" />
                    جستجو
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadConversations(0, false)}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                    title="به‌روزرسانی"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteBulk()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 px-3 py-2 text-xs text-rose-600 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف گروهی
                  </button>
                </div>
                {convError && (
                  <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
                    {convError}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Conversation list */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    مکالمات ({formatNumber(conversations.length)}
                    {hasMore ? "+" : ""})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {convLoading && conversations.length === 0 ? (
                    <div className="flex items-center justify-center py-10">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>
                  ) : conversations.length === 0 ? (
                    <div className="py-10 text-center text-xs text-muted-foreground">
                      مکالمه‌ای یافت نشد.
                    </div>
                  ) : (
                    <div className="max-h-[32rem] divide-y overflow-y-auto">
                      {conversations.map((conv) => (
                        <div
                          key={conv.id}
                          className={`flex cursor-pointer items-start justify-between gap-2 py-3 text-xs ${
                            selectedConv?.id === conv.id
                              ? "bg-primary/5"
                              : "hover:bg-secondary/40"
                          }`}
                          onClick={() => selectConversation(conv)}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{visitorName(conv)}</p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {conv.visitor_phone || conv.visitor_email || `#${conv.id}`}
                            </p>
                            <span
                              className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] ${statusClass(
                                conv.status
                              )}`}
                            >
                              {statusLabel(conv.status)}
                            </span>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span className="whitespace-nowrap font-mono text-[10px] text-muted-foreground">
                              {formatDateTime(conv.last_message_at || conv.created_at)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void deleteConversation(conv);
                              }}
                              className="rounded-lg p-1 text-rose-600 hover:bg-rose-500/10"
                              title="حذف مکالمه"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {hasMore && (
                        <button
                          type="button"
                          onClick={() => void loadConversations(offset + 30, true)}
                          disabled={convLoading}
                          className="mt-2 w-full rounded-xl border px-3 py-2 text-xs hover:bg-secondary disabled:opacity-50"
                        >
                          {convLoading ? "در حال بارگذاری..." : "بارگذاری بیشتر"}
                        </button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Messages panel */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">
                      {selectedConv
                        ? `گفتگو با ${visitorName(selectedConv)}`
                        : "یک مکالمه را انتخاب کنید"}
                    </CardTitle>
                    {selectedConv && (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={selectedConv.status}
                          onChange={(e) => void patchConvStatus(e.target.value)}
                          disabled={busy}
                          className="rounded-lg border bg-background px-2 py-1 text-[11px] outline-none focus:border-primary"
                        >
                          {CONV_STATUSES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void markRead()}
                          disabled={busy}
                          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary disabled:opacity-50"
                        >
                          <Check className="h-3 w-3" />
                          خوانده شد
                        </button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {!selectedConv ? (
                    <div className="py-16 text-center text-xs text-muted-foreground">
                      برای مشاهده پیام‌ها یک مکالمه را از فهرست انتخاب کنید.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedConv.page_url && (
                        <p className="truncate rounded-lg bg-secondary/50 px-3 py-1.5 text-[11px] text-muted-foreground">
                          صفحه: {selectedConv.page_url}
                        </p>
                      )}

                      <div className="max-h-96 space-y-2 overflow-y-auto rounded-xl border p-3">
                        {hasOlder && (
                          <button
                            type="button"
                            onClick={() => {
                              const first = messages[0];
                              if (first) void loadMessages(selectedConv, first.id);
                            }}
                            disabled={msgLoading}
                            className="mx-auto block rounded-lg border px-3 py-1 text-[11px] hover:bg-secondary disabled:opacity-50"
                          >
                            بارگذاری پیام‌های قدیمی‌تر
                          </button>
                        )}
                        {msgLoading && messages.length === 0 ? (
                          <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-5 w-5 animate-spin text-primary" />
                          </div>
                        ) : messages.length === 0 ? (
                          <div className="py-10 text-center text-xs text-muted-foreground">
                            پیامی وجود ندارد.
                          </div>
                        ) : (
                          messages.map((msg) => {
                            const isAgent = msg.sender_role === "agent";
                            return (
                              <div
                                key={msg.id}
                                className={`flex ${isAgent ? "justify-end" : "justify-start"}`}
                              >
                                <div
                                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs ${
                                    isAgent
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-secondary text-foreground"
                                  }`}
                                >
                                  {msg.is_deleted ? (
                                    <p className="italic opacity-70">این پیام حذف شد.</p>
                                  ) : editingMsgId === msg.id ? (
                                    <div className="space-y-2">
                                      <textarea
                                        rows={2}
                                        value={editBody}
                                        onChange={(e) => setEditBody(e.target.value)}
                                        className="w-full rounded-lg border bg-white px-2 py-1 text-xs text-foreground outline-none"
                                      />
                                      <div className="flex justify-end gap-1">
                                        <button
                                          type="button"
                                          onClick={() => setEditingMsgId(null)}
                                          className="rounded bg-white/20 px-2 py-0.5 text-[10px]"
                                        >
                                          انصراف
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void saveMessageEdit(msg.id)}
                                          className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-primary"
                                        >
                                          ذخیره
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <>
                                      {msg.body && (
                                        <p className="whitespace-pre-wrap break-words">
                                          {msg.body}
                                        </p>
                                      )}
                                      {msg.file && (
                                        <p className="mt-1 text-[10px] opacity-80">
                                          پیوست: {msg.file.original_name || msg.file.id}
                                        </p>
                                      )}
                                    </>
                                  )}
                                  <div
                                    className={`mt-1 flex items-center justify-between gap-2 text-[9px] ${
                                      isAgent ? "opacity-80" : "text-muted-foreground"
                                    }`}
                                  >
                                    <span>
                                      {msg.sender_name ||
                                        (isAgent ? "اپراتور" : "بازدیدکننده")}
                                      {" • "}
                                      {formatDateTime(msg.created_at)}
                                      {msg.edited_at ? " • ویرایش‌شده" : ""}
                                    </span>
                                    {isAgent && !msg.is_deleted && (
                                      <span className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingMsgId(msg.id);
                                            setEditBody(msg.body || "");
                                          }}
                                          className="underline"
                                        >
                                          ویرایش
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void deleteMessage(msg.id)}
                                          className="underline"
                                        >
                                          حذف
                                        </button>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {msgError && (
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700">
                          {msgError}
                        </div>
                      )}

                      <form onSubmit={sendReply} className="flex items-end gap-2">
                        <textarea
                          rows={2}
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                          placeholder="پاسخ خود را بنویسید..."
                          className="flex-1 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                        />
                        <button
                          type="submit"
                          disabled={sending || !replyBody.trim()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                        >
                          {sending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          ارسال
                        </button>
                      </form>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* --------------------------------- Widgets -------------------------------- */}
        {tab === "widgets" && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Code2 className="h-4 w-4 text-primary" />
                  ویجت‌های چت ({formatNumber(widgets.length)})
                </CardTitle>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadWidgets()}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs hover:bg-secondary"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    به‌روزرسانی
                  </button>
                  {canAddSection("crm") && (
                    <button
                      type="button"
                      onClick={() => openWidgetModal()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
                    >
                      <Plus className="h-4 w-4" />
                      ویجت جدید
                    </button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {widgetsError && (
                <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
                  {widgetsError}
                </div>
              )}
              {widgetsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : widgets.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  ویجتی تعریف نشده است.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {widgets.map((w) => (
                    <div key={w.id} className="rounded-xl border p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{w.name}</p>
                          <span
                            className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] ${
                              w.is_active
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                                : "border-slate-500/30 bg-slate-500/10 text-slate-600"
                            }`}
                          >
                            {w.is_active ? "فعال" : "غیرفعال"}
                          </span>
                        </div>
                        {canAddSection("crm") && (
                          <button
                            type="button"
                            onClick={() => openWidgetModal(w)}
                            className="rounded-lg border px-2.5 py-1 text-[11px] hover:bg-secondary"
                          >
                            ویرایش
                          </button>
                        )}
                      </div>
                      <div className="mt-3 space-y-1.5">
                        <p className="text-muted-foreground">کلید عمومی:</p>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 truncate rounded-lg bg-secondary px-2 py-1 font-mono text-[10px]">
                            {w.public_key}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard
                                ?.writeText(w.public_key)
                                .then(() => {
                                  setCopiedKey(w.public_key);
                                  setTimeout(() => setCopiedKey(null), 1500);
                                })
                                .catch(() => undefined);
                            }}
                            className="rounded-lg border px-2 py-1 text-[10px] hover:bg-secondary"
                          >
                            {copiedKey === w.public_key ? "کپی شد" : "کپی"}
                          </button>
                        </div>
                        <p className="text-muted-foreground">
                          دامنه‌های مجاز:{" "}
                          {w.allowed_origins && w.allowed_origins.length > 0
                            ? w.allowed_origins.join("، ")
                            : "همه"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* -------------------------------- Settings -------------------------------- */}
        {tab === "settings" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings className="h-4 w-4 text-primary" />
                تنظیمات چت وب
              </CardTitle>
            </CardHeader>
            <CardContent>
              {settingsError && (
                <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
                  {settingsError}
                </div>
              )}
              {settingsInfo && (
                <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700">
                  {settingsInfo}
                </div>
              )}
              {settingsLoading && !settings ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <form onSubmit={saveSettings} className="max-w-xl space-y-4">
                  <label className="flex items-start justify-between gap-4 rounded-xl border p-4 text-xs">
                    <div>
                      <p className="font-medium">ارسال فایل توسط بازدیدکننده</p>
                      <p className="mt-0.5 text-muted-foreground">
                        در صورت فعال بودن، بازدیدکنندگان می‌توانند در چت وب فایل ارسال
                        کنند.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={allowUpload}
                      onChange={(e) => setAllowUpload(e.target.checked)}
                    />
                  </label>
                  <label className="flex items-start justify-between gap-4 rounded-xl border p-4 text-xs">
                    <div>
                      <p className="font-medium">ارسال پیام صوتی</p>
                      <p className="mt-0.5 text-muted-foreground">
                        فعال‌سازی ارسال پیام صوتی برای بازدیدکننده و اعمال محدودیت نوع صوت.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={allowVoice}
                      onChange={(e) => setAllowVoice(e.target.checked)}
                    />
                  </label>
                  <div className="flex items-center justify-between border-t pt-4">
                    <span className="text-[11px] text-muted-foreground">
                      آخرین بروزرسانی: {formatDateTime(settings?.updated_at)}
                    </span>
                    <button
                      type="submit"
                      disabled={settingsSaving}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {settingsSaving && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      ذخیره تنظیمات
                    </button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Widget modal */}
      {widgetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setWidgetModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-800">
                {editingWidget ? "ویرایش ویجت" : "ویجت جدید"}
              </h3>
              <button
                type="button"
                onClick={() => setWidgetModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {widgetFormError && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {widgetFormError}
              </div>
            )}

            <form onSubmit={saveWidget} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium">نام ویجت *</label>
                <input
                  type="text"
                  value={widgetName}
                  onChange={(e) => setWidgetName(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  دامنه‌های مجاز (هر خط یا با کاما)
                </label>
                <textarea
                  rows={3}
                  value={widgetOrigins}
                  onChange={(e) => setWidgetOrigins(e.target.value)}
                  dir="ltr"
                  placeholder={"https://example.com\nhttps://shop.example.com"}
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  تنظیمات (JSON)
                </label>
                <textarea
                  rows={4}
                  value={widgetSettings}
                  onChange={(e) => setWidgetSettings(e.target.value)}
                  dir="ltr"
                  className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none focus:border-primary"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={widgetActive}
                  onChange={(e) => setWidgetActive(e.target.checked)}
                />
                ویجت فعال باشد
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setWidgetModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={widgetSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {widgetSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingWidget ? "بروزرسانی" : "ایجاد ویجت"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
