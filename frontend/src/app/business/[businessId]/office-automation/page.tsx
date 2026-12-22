"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Mail, Plus, RefreshCw, AlertTriangle } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { buildBusinessPath, useRequiredBusinessId } from "@/lib/business-route";
import { ApiError, apiRequest } from "@/lib/api/client";

interface Department {
  id: number;
  name: string;
  code?: string | null;
}

interface Position {
  id: number;
  title: string;
  department_id?: number | null;
  holder_name?: string | null;
}

interface Letter {
  id: number;
  letter_number?: string;
  letter_type?: string;
  subject: string;
  priority?: string;
  status?: string;
  external_party?: string | null;
  created_at?: string | null;
}

export default function OfficeAutomationPage() {
  const businessId = useRequiredBusinessId();
  const [tab, setTab] = useState<"letters" | "departments" | "positions">(
    "letters"
  );
  const [letters, setLetters] = useState<Letter[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [newDept, setNewDept] = useState({ name: "", code: "" });
  const [newPos, setNewPos] = useState({
    title: "",
    department_id: "",
    holder_name: "",
  });
  const [newLetter, setNewLetter] = useState({
    subject: "",
    letter_type: "internal",
    priority: "normal",
    external_party: "",
    body: "",
  });

  const loadData = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const [deptRes, posRes, letterRes] = await Promise.all([
        apiRequest<Department[]>(
          `/api/v1/businesses/${businessId}/office-automation/departments`,
          { method: "GET" }
        ),
        apiRequest<Position[]>(
          `/api/v1/businesses/${businessId}/office-automation/positions`,
          { method: "GET" }
        ),
        apiRequest<Letter[]>(
          `/api/v1/businesses/${businessId}/office-automation/letters`,
          { method: "GET" }
        ),
      ]);
      setDepartments(Array.isArray(deptRes) ? deptRes : []);
      setPositions(Array.isArray(posRes) ? posRes : []);
      setLetters(Array.isArray(letterRes) ? letterRes : []);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorStatus(err.status);
      } else {
        setError("خطا در دریافت اطلاعات اتوماسیون اداری.");
      }
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || !newDept.name.trim()) return;
    setSubmitting(true);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/office-automation/departments`,
        {
          method: "POST",
          body: JSON.stringify({
            name: newDept.name.trim(),
            code: newDept.code.trim() || undefined,
          }),
        }
      );
      setNewDept({ name: "", code: "" });
      await loadData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "ثبت واحد سازمانی ناموفق بود."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || !newPos.title.trim()) return;
    setSubmitting(true);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/office-automation/positions`,
        {
          method: "POST",
          body: JSON.stringify({
            title: newPos.title.trim(),
            department_id: newPos.department_id
              ? Number(newPos.department_id)
              : null,
            holder_name: newPos.holder_name.trim() || undefined,
          }),
        }
      );
      setNewPos({ title: "", department_id: "", holder_name: "" });
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ثبت سمت ناموفق بود.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null || !newLetter.subject.trim()) return;
    setSubmitting(true);
    try {
      await apiRequest(
        `/api/v1/businesses/${businessId}/office-automation/letters`,
        {
          method: "POST",
          body: JSON.stringify({
            subject: newLetter.subject.trim(),
            letter_type: newLetter.letter_type,
            priority: newLetter.priority,
            external_party: newLetter.external_party.trim() || undefined,
            body: newLetter.body.trim() || undefined,
          }),
        }
      );
      setNewLetter({
        subject: "",
        letter_type: "internal",
        priority: "normal",
        external_party: "",
        body: "",
      });
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ثبت نامه ناموفق بود.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell title="اتوماسیون اداری">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                اتوماسیون اداری و دبیرخانه
              </h1>
              <p className="text-xs text-slate-500">
                نامه‌ها، واحدهای سازمانی و سمت‌ها
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            بروزرسانی
          </button>
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            {errorStatus === 403 && businessId != null && (
              <Link
                href={buildBusinessPath(businessId, "plugin-marketplace")}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
              >
                مشاهده فروشگاه افزونه‌ها
              </Link>
            )}
          </div>
        )}

        <div className="flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setTab("letters")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === "letters"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500"
            }`}
          >
            نامه‌ها ({letters.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("departments")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === "departments"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500"
            }`}
          >
            واحدهای سازمانی ({departments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("positions")}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === "positions"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500"
            }`}
          >
            سمت‌ها ({positions.length})
          </button>
        </div>

        {tab === "letters" && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateLetter}
              className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-4"
            >
              <input
                type="text"
                required
                placeholder="موضوع نامه *"
                value={newLetter.subject}
                onChange={(e) =>
                  setNewLetter((s) => ({ ...s, subject: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
              />
              <select
                value={newLetter.letter_type}
                onChange={(e) =>
                  setNewLetter((s) => ({ ...s, letter_type: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="internal">داخلی</option>
                <option value="incoming">وارده</option>
                <option value="outgoing">صادره</option>
              </select>
              <select
                value={newLetter.priority}
                onChange={(e) =>
                  setNewLetter((s) => ({ ...s, priority: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="normal">عادی</option>
                <option value="urgent">فوری</option>
                <option value="immediate">آنی</option>
              </select>
              <input
                type="text"
                placeholder="طرف مقابل (برای وارده/صادره)"
                value={newLetter.external_party}
                onChange={(e) =>
                  setNewLetter((s) => ({
                    ...s,
                    external_party: e.target.value,
                  }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="متن خلاصه نامه"
                value={newLetter.body}
                onChange={(e) =>
                  setNewLetter((s) => ({ ...s, body: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm sm:col-span-2"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                ثبت نامه
              </button>
            </form>

            <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">شماره</th>
                    <th className="px-4 py-3">موضوع</th>
                    <th className="px-4 py-3">نوع</th>
                    <th className="px-4 py-3">اولویت</th>
                    <th className="px-4 py-3">وضعیت</th>
                    <th className="px-4 py-3">طرف مقابل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {letters.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        نامه‌ای ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    letters.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs">
                          {l.letter_number || l.id}
                        </td>
                        <td className="px-4 py-3 font-medium">{l.subject}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {l.letter_type || "-"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {l.priority || "-"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {l.status || "-"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {l.external_party || "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "departments" && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateDept}
              className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <input
                type="text"
                required
                placeholder="نام واحد سازمانی *"
                value={newDept.name}
                onChange={(e) =>
                  setNewDept((s) => ({ ...s, name: e.target.value }))
                }
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="کد واحد"
                value={newDept.code}
                onChange={(e) =>
                  setNewDept((s) => ({ ...s, code: e.target.value }))
                }
                className="w-40 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                ثبت واحد
              </button>
            </form>
            <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">نام واحد</th>
                    <th className="px-4 py-3">کد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={2}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        واحدی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    departments.map((d) => (
                      <tr key={d.id}>
                        <td className="px-4 py-3 font-medium">{d.name}</td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {d.code || "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "positions" && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreatePos}
              className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <input
                type="text"
                required
                placeholder="عنوان سمت *"
                value={newPos.title}
                onChange={(e) =>
                  setNewPos((s) => ({ ...s, title: e.target.value }))
                }
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={newPos.department_id}
                onChange={(e) =>
                  setNewPos((s) => ({ ...s, department_id: e.target.value }))
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">واحد سازمانی</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="نام متصدی"
                value={newPos.holder_name}
                onChange={(e) =>
                  setNewPos((s) => ({ ...s, holder_name: e.target.value }))
                }
                className="w-48 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                ثبت سمت
              </button>
            </form>
            <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3">عنوان سمت</th>
                    <th className="px-4 py-3">متصدی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {positions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={2}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        سمتی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    positions.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-medium">{p.title}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {p.holder_name || "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
