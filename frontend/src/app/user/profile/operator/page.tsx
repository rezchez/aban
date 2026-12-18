"use client";

import { useCallback, useEffect, useState } from "react";
import { Inbox, RefreshCw, Search } from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api/client";

interface OperatorTicket {
  id: number;
  title?: string;
  subject?: string;
  status?: string;
  user_name?: string;
  created_at?: string;
}

const INBOX_FILTERS = [
  { key: "all", label: "همه" },
  { key: "mine", label: "تیکت‌های من" },
  { key: "unread", label: "خوانده‌نشده" },
  { key: "unassigned", label: "بدون تخصیص" },
];

export default function ProfileOperatorInboxPage() {
  const [tickets, setTickets] = useState<OperatorTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const filters =
        filter === "all"
          ? undefined
          : [
              {
                property: "assignment",
                operator: "=",
                value: filter,
              },
            ];
      const res = await apiRequest<{ items?: OperatorTicket[] }>(
        "/api/v1/support/operator/tickets/search",
        {
          method: "POST",
          body: JSON.stringify({
            take: 50,
            skip: 0,
            search: search.trim() || undefined,
            filters,
          }),
        }
      );
      setTickets(res.items ?? []);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  return (
    <ProfileShell title="صندوق ورودی اپراتور">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {INBOX_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filter === f.key
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadInbox}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            بروزرسانی
          </button>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Inbox className="h-4 w-4 text-indigo-600" />
              پنل اپراتور — صندوق ورودی
            </CardTitle>
            <div className="relative w-64">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو..."
                className="w-full rounded-lg border border-slate-200 py-1.5 pr-9 pl-3 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-10 text-center text-sm text-slate-500">در حال بارگذاری...</div>
            ) : tickets.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">موردی یافت نشد.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {tickets.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-3">
                    <div>
                      <div className="font-semibold text-slate-800">
                        #{t.id} — {t.title || t.subject || "بدون عنوان"}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {t.user_name ? `${t.user_name} • ` : ""}
                        {t.created_at || "—"}
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {t.status || "باز"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </ProfileShell>
  );
}
