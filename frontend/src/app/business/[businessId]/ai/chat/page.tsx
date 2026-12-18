"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  User,
  AlertTriangle,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRequiredBusinessId } from "@/lib/business-route";
import {
  aiApi,
  type AiAvailability,
  type AiChatMessage,
  type AiChatSession,
  type AiChatSuggestion,
  type AiModelInfo,
  type AiModelsResponse,
} from "@/lib/api/ai";
import { cn } from "@/lib/utils";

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

export default function AiChatPage() {
  const businessId = useRequiredBusinessId();

  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<AiChatSuggestion[]>([]);
  const [models, setModels] = useState<AiModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [availability, setAvailability] = useState<AiAvailability | null>(null);

  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [composer, setComposer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadSessions = useCallback(async () => {
    if (businessId == null) return;
    setLoadingSessions(true);
    try {
      const list = await aiApi.chat.listSessions(businessId);
      setSessions(list);
      setActiveSessionId((prev) => {
        if (prev != null && list.some((s) => s.id === prev)) return prev;
        return list.length > 0 ? list[0].id : null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت گفتگوها");
    } finally {
      setLoadingSessions(false);
    }
  }, [businessId]);

  const loadMessages = useCallback(async (sessionId: number) => {
    setLoadingMessages(true);
    try {
      const list = await aiApi.chat.listMessages(sessionId, { limit: 100 });
      setMessages(list);
    } catch (err) {
      setMessages([]);
      setError(err instanceof Error ? err.message : "خطا در دریافت پیام‌ها");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const loadMeta = useCallback(async () => {
    if (businessId == null) return;
    const [sug, mods, avail] = await Promise.all([
      aiApi.chat.suggestions(businessId).catch(() => [] as AiChatSuggestion[]),
      aiApi.chat
        .listModels(businessId)
        .catch(() => ({ models: [] as AiModelInfo[] }) as AiModelsResponse),
      aiApi.chat.checkAvailability(businessId).catch(() => null as AiAvailability | null),
    ]);
    setSuggestions(sug);
    setModels(mods.models || []);
    setAvailability(avail);
    if (mods.preferred_model_code) {
      setSelectedModel(mods.preferred_model_code);
    } else if (mods.models && mods.models.length > 0) {
      const def = mods.models.find((m) => m.is_default) || mods.models[0];
      setSelectedModel(def.code);
    }
  }, [businessId]);

  const loadAll = useCallback(async () => {
    setError(null);
    await Promise.all([loadSessions(), loadMeta()]);
  }, [loadSessions, loadMeta]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (activeSessionId == null) {
      setMessages([]);
      return;
    }
    setError(null);
    void loadMessages(activeSessionId);
  }, [activeSessionId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function handleCreateSession() {
    if (businessId == null) return;
    setCreating(true);
    setError(null);
    try {
      const created = await aiApi.chat.createSession(businessId);
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
      setMessages([]);
      setNotice("گفتگوی جدید ایجاد شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ایجاد گفتگو");
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteSession(sessionId: number) {
    if (typeof window !== "undefined" && !window.confirm("این گفتگو حذف شود؟")) {
      return;
    }
    setDeletingId(sessionId);
    setError(null);
    try {
      await aiApi.chat.deleteSession(sessionId);
      const rest = sessions.filter((s) => s.id !== sessionId);
      setSessions(rest);
      if (activeSessionId === sessionId) {
        setActiveSessionId(rest.length > 0 ? rest[0].id : null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف گفتگو");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSend(textOverride?: string) {
    const content = (textOverride ?? composer).trim();
    if (!content || sending || businessId == null) return;

    setSending(true);
    setError(null);
    setNotice(null);

    let sessionId = activeSessionId;
    try {
      if (sessionId == null) {
        const created = await aiApi.chat.createSession(businessId);
        setSessions((prev) => [created, ...prev]);
        setActiveSessionId(created.id);
        sessionId = created.id;
        setMessages([]);
      }

      const tempUser: AiChatMessage = {
        id: -Date.now(),
        session_id: sessionId,
        role: "user",
        content,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, tempUser]);
      setComposer("");

      const result = await aiApi.chat.sendMessage(sessionId, {
        content,
        model: selectedModel || undefined,
      });

      // Sync from server (includes persisted user + assistant message); fall back
      // to the response payload if the list endpoint fails.
      try {
        const fresh = await aiApi.chat.listMessages(sessionId, { limit: 100 });
        setMessages(fresh);
      } catch {
        if (result.message) {
          setMessages((prev) => [...prev, result.message]);
        }
      }

      // Session title may have been generated; refresh the sidebar list silently.
      aiApi.chat
        .listSessions(businessId)
        .then((list) => setSessions(list))
        .catch(() => undefined);

      if (result.usage) {
        setNotice(
          `پاسخ دریافت شد — توکن مصرفی: ${result.usage.total_tokens.toLocaleString("fa-IR")}`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارسال پیام به دستیار");
      if (sessionId != null) {
        await loadMessages(sessionId).catch(() => undefined);
      }
    } finally {
      setSending(false);
    }
  }

  if (businessId == null) return null;

  const activeSession = sessions.find((s) => s.id === activeSessionId) || null;
  const unavailable = availability && availability.can_use === false;

  return (
    <DashboardShell
      pageTitle="دستیار هوشمند"
      onRefresh={() => void loadAll()}
      isLoading={loadingSessions && sessions.length === 0}
    >
      <div className="space-y-4">
        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700">
            <span className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="rounded-lg border border-rose-500/30 bg-white px-2.5 py-1 hover:bg-rose-50"
            >
              بستن
            </button>
          </div>
        )}

        {unavailable && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800">
            امکان استفاده از دستیار در حال حاضر فراهم نیست
            {availability?.reason ? ` (کد: ${availability.reason})` : ""}. برای فعال‌سازی به
            صفحه اشتراک AI مراجعه کنید یا تنظیمات ارائه‌دهنده را بررسی کنید.
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          {/* Session list */}
          <Card className="lg:col-span-1">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm">گفتگوها</CardTitle>
              <button
                type="button"
                onClick={() => void handleCreateSession()}
                disabled={creating}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {creating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                )}
                گفتگوی جدید
              </button>
            </CardHeader>
            <CardContent className="max-h-[60vh] space-y-2 overflow-y-auto">
              {loadingSessions && sessions.length === 0 ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : sessions.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  هنوز گفتگویی ندارید. یک گفتگوی جدید بسازید.
                </p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className={cn(
                      "group flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition",
                      activeSessionId === s.id
                        ? "border-primary/50 bg-primary/5"
                        : "hover:bg-secondary/50"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveSessionId(s.id)}
                      className="min-w-0 flex-1 text-right"
                    >
                      <span className="block truncate font-medium">{s.title || "بدون عنوان"}</span>
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        {formatDateTime(s.updated_at || s.created_at)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSession(s.id)}
                      disabled={deletingId === s.id}
                      title="حذف گفتگو"
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-50"
                    >
                      {deletingId === s.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Chat area */}
          <Card className="flex min-h-[65vh] flex-col lg:col-span-3">
            <CardHeader className="flex-row items-center justify-between space-y-0 border-b">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Bot className="h-4 w-4 text-primary" />
                {activeSession ? activeSession.title || "گفتگو" : "دستیار هوشمند آبان"}
              </CardTitle>
              <div className="flex items-center gap-2">
                {models.length > 0 && (
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    disabled={sending}
                    className="max-w-[180px] rounded-lg border bg-background px-2 py-1.5 text-[11px] outline-none focus:border-primary"
                    title="مدل"
                  >
                    {models.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.display_name || m.code}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (activeSessionId != null) void loadMessages(activeSessionId);
                  }}
                  disabled={activeSessionId == null || loadingMessages}
                  title="بروزرسانی پیام‌ها"
                  className="rounded-lg border p-1.5 text-muted-foreground hover:bg-secondary disabled:opacity-50"
                >
                  <RefreshCw
                    className={cn("h-3.5 w-3.5", loadingMessages && "animate-spin")}
                  />
                </button>
              </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col gap-3 overflow-hidden p-4">
              <div className="min-h-[300px] flex-1 space-y-3 overflow-y-auto pl-1 pr-1">
                {loadingMessages ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="space-y-4 py-8 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
                      <Sparkles className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">چطور می‌توانم کمک کنم؟</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        سوال خود را بپرسید یا یکی از پیشنهادهای زیر را انتخاب کنید.
                      </p>
                    </div>
                    {suggestions.length > 0 && (
                      <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-2">
                        {suggestions.map((s, idx) => (
                          <button
                            key={`${s.label}-${idx}`}
                            type="button"
                            onClick={() => setComposer(s.prompt || s.label)}
                            className="rounded-full border bg-background px-3 py-1.5 text-[11px] text-muted-foreground transition hover:border-primary/40 hover:text-primary"
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  messages.map((m) => {
                    const isUser = m.role === "user";
                    return (
                      <div
                        key={m.id}
                        className={cn(
                          "flex items-start gap-2",
                          isUser ? "flex-row-reverse" : "flex-row"
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                            isUser
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-primary"
                          )}
                        >
                          {isUser ? (
                            <User className="h-3.5 w-3.5" />
                          ) : (
                            <Bot className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div
                          className={cn(
                            "max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-6",
                            isUser
                              ? "bg-primary text-primary-foreground"
                              : "border bg-background"
                          )}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {m.content || (isUser ? "" : "—")}
                          </p>
                          {!isUser && m.tokens_used ? (
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              {m.tokens_used.toLocaleString("fa-IR")} توکن
                            </p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                )}
                {sending && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Bot className="h-4 w-4 text-primary" />
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    دستیار در حال فکر کردن است...
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {suggestions.length > 0 && messages.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.slice(0, 4).map((s, idx) => (
                    <button
                      key={`${s.label}-${idx}`}
                      type="button"
                      onClick={() => setComposer(s.prompt || s.label)}
                      disabled={sending}
                      className="rounded-full border bg-background px-2.5 py-1 text-[10px] text-muted-foreground hover:border-primary/40 hover:text-primary disabled:opacity-50"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="flex items-end gap-2 border-t pt-3"
              >
                <textarea
                  value={composer}
                  onChange={(e) => setComposer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  rows={2}
                  disabled={sending}
                  placeholder="پیام خود را بنویسید... (Enter برای ارسال، Shift+Enter برای خط جدید)"
                  className="min-h-[48px] flex-1 resize-none rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sending || !composer.trim()}
                  className="inline-flex h-[48px] items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  ارسال
                </button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
