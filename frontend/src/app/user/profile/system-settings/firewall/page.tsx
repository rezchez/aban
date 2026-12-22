"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, ShieldBan, Loader2 } from "lucide-react";
import { AdminSectionShell } from "@/components/admin/AdminSectionShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { adminRequest, AdminApiError } from "@/lib/api/admin-client";

interface FirewallRule {
  id: number;
  name?: string;
  ip_pattern?: string;
  action?: string;
  priority?: number;
  is_active?: boolean;
  description?: string;
}

export default function FirewallAdminPage() {
  const [rules, setRules] = useState<FirewallRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [newRule, setNewRule] = useState({
    name: "",
    ip_pattern: "",
    action: "block",
    priority: 100,
    is_active: true,
    description: "",
  });

  const [banIp, setBanIp] = useState("");
  const [banReason, setBanReason] = useState("");

  const loadRules = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await adminRequest<FirewallRule[] | { items?: FirewallRule[] }>(
        "/api/v1/admin/firewall/rules"
      );
      const list = Array.isArray(data) ? data : data?.items || [];
      setRules(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت قوانین فایروال");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  async function handleCreateRule(e: React.FormEvent) {
    e.preventDefault();
    if (!newRule.ip_pattern.trim()) {
      setError("الگوی IP الزامی است.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/firewall/rules", {
        method: "POST",
        body: JSON.stringify(newRule),
      });
      setNewRule({ name: "", ip_pattern: "", action: "block", priority: 100, is_active: true, description: "" });
      setSuccess("قانون جدید فایروال ثبت شد.");
      await loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ایجاد قانون فایروال");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteRule(ruleId: number) {
    setError(null);
    setSuccess(null);
    try {
      await adminRequest(`/api/v1/admin/firewall/rules/${ruleId}`, { method: "DELETE" });
      setSuccess("قانون فایروال حذف شد.");
      await loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف قانون");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    }
  }

  async function handleBanIp(e: React.FormEvent) {
    e.preventDefault();
    if (!banIp.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await adminRequest("/api/v1/admin/firewall/ban", {
        method: "POST",
        body: JSON.stringify({ ip: banIp.trim(), reason: banReason.trim() || "Manual ban" }),
      });
      setBanIp("");
      setBanReason("");
      setSuccess("آدرس IP با موفقیت مسدود شد.");
      await loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در مسدودسازی IP");
      setErrorStatus(err instanceof AdminApiError ? err.status : null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AdminSectionShell
      title="فایروال و امنیت"
      description="مدیریت قوانین دسترسی IP، مسدودسازی سریع و سیاست‌های امنیتی"
      loading={loading}
      error={error}
      errorStatus={errorStatus}
      successMessage={success}
      onRefresh={loadRules}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">افزودن قانون جدید</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateRule} className="space-y-3">
              <input
                type="text"
                placeholder="عنوان قانون"
                value={newRule.name}
                onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  dir="ltr"
                  required
                  placeholder="IP / CIDR (e.g. 192.168.1.0/24)"
                  value={newRule.ip_pattern}
                  onChange={(e) => setNewRule({ ...newRule, ip_pattern: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <select
                  value={newRule.action}
                  onChange={(e) => setNewRule({ ...newRule, action: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="block">مسدودسازی (Block)</option>
                  <option value="allow">مجاز (Allow)</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                ثبت قانون
              </button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">مسدودسازی سریع IP</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleBanIp} className="space-y-3">
              <input
                type="text"
                dir="ltr"
                required
                placeholder="IP Address (e.g. 203.0.113.10)"
                value={banIp}
                onChange={(e) => setBanIp(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="دلیل مسدودسازی (اختیاری)"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                <ShieldBan className="h-4 w-4" />
                مسدود کردن IP
              </button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">فهرست قوانین فایروال ({rules.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {rules.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">هیچ قانونی ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-sm">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 font-medium">عنوان</th>
                    <th className="py-2.5 font-medium">الگوی IP</th>
                    <th className="py-2.5 font-medium">عملیات</th>
                    <th className="py-2.5 font-medium">وضعیت</th>
                    <th className="py-2.5 font-medium">اقدام</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rules.map((rule) => (
                    <tr key={rule.id}>
                      <td className="py-2.5 font-medium text-slate-900">{rule.name || "—"}</td>
                      <td className="py-2.5 font-mono text-xs text-slate-700" dir="ltr">
                        {rule.ip_pattern || "—"}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs ${
                            rule.action === "allow"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {rule.action === "allow" ? "مجاز" : "مسدود"}
                        </span>
                      </td>
                      <td className="py-2.5 text-xs text-slate-600">
                        {rule.is_active !== false ? "فعال" : "غیرفعال"}
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          حذف
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminSectionShell>
  );
}
