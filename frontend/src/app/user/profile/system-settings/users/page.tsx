"use client";

import { useTopBarSticky } from "@/lib/use-topbar-sticky";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Users,
  Shield,
  KeyRound,
  FileSearch,
  Search,
  Loader2,
  UserX,
  UserCheck,
  LogOut,
  Trash2,
  AlertCircle,
  Check,
  X,
  Plus,
  Edit3,
  Eye,
  UserCog,
  Copy,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { ProfileShell } from "@/components/profile/ProfileShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { clearLegacyTokenStorage } from "@/lib/auth";
import {
  adminUsersApi,
  type AdminUserItem,
  type AuditLogItem,
  type RoleItem,
} from "@/lib/api/admin-users";

type TabKey = "users" | "workgroups" | "roles" | "audit";

export default function SystemUsersPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("users");

  // Users tab state
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [onlineCount, setOnlineCount] = useState<number | null>(null);

  // Workgroups tab state
  const [workgroups, setWorkgroups] = useState<Record<string, unknown>[]>([]);
  const [newWgName, setNewWgName] = useState("");
  const [newWgSlug, setNewWgSlug] = useState("");
  const [creatingWg, setCreatingWg] = useState(false);

  // Roles & Analyzer tab state
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [analyzerUserId, setAnalyzerUserId] = useState("");
  const [analyzerResult, setAnalyzerResult] = useState<Record<string, unknown> | null>(
    null
  );
  const [analyzing, setAnalyzing] = useState(false);

  // Audit tab state
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditCategory, setAuditCategory] = useState("");
  const [auditAction, setAuditAction] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);

  // Common UI state
  const _topBarSticky = useTopBarSticky();
  const [deleteTargetUser, setDeleteTargetUser] = useState<AdminUserItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [passwordModalUser, setPasswordModalUser] =
    useState<AdminUserItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [revokeSessions, setRevokeSessions] = useState(true);
  const [savingPassword, setSavingPassword] = useState(false);

  const [userEditorOpen, setUserEditorOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [formFullName, setFormFullName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formMobile, setFormMobile] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formSuperAdmin, setFormSuperAdmin] = useState(false);
  const [savingUser, setSavingUser] = useState(false);

  const [detailUser, setDetailUser] = useState<Record<string, unknown> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, online] = await Promise.all([
        adminUsersApi.listUsers({ page, limit: 20, q: search }),
        adminUsersApi.getOnlineCount(5),
      ]);
      setUsers(res.items);
      setTotal(res.total);
      setOnlineCount(online);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت لیست کاربران");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  const loadWorkgroups = useCallback(async () => {
    try {
      const wg = await adminUsersApi.listWorkgroups();
      setWorkgroups(wg);
    } catch {
      setWorkgroups([]);
    }
  }, []);

  const loadRoles = useCallback(async () => {
    try {
      const list = await adminUsersApi.listRoles();
      setRoles(list);
    } catch {
      setRoles([]);
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const res = await adminUsersApi.listAuditLogs({
        category: auditCategory,
        action: auditAction,
        page: auditPage,
        limit: 30,
      });
      setAuditLogs(res.items);
      setAuditTotal(res.total);
    } catch {
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  }, [auditCategory, auditAction, auditPage]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (activeTab === "workgroups") loadWorkgroups();
    if (activeTab === "roles") loadRoles();
    if (activeTab === "audit") loadAuditLogs();
  }, [activeTab, loadWorkgroups, loadRoles, loadAuditLogs]);

  function openCreateUser() {
    setEditingUser(null);
    setFormFullName("");
    setFormEmail("");
    setFormMobile("");
    setFormPassword("");
    setFormSuperAdmin(false);
    setUserEditorOpen(true);
  }

  function openEditUser(u: AdminUserItem) {
    setEditingUser(u);
    setFormFullName(
      u.full_name || `${u.first_name || ""} ${u.last_name || ""}`.trim()
    );
    setFormEmail(u.email || "");
    setFormMobile(u.mobile || "");
    setFormPassword("");
    const perms = (u as unknown as { app_permissions?: Record<string, unknown>; is_general_manager?: boolean });
    setFormSuperAdmin(
      Boolean(
        u.is_superadmin ||
          perms.is_general_manager ||
          perms.app_permissions?.superadmin ||
          perms.app_permissions?.general_manager ||
          perms.app_permissions?.["مدیر کل"]
      )
    );
    setUserEditorOpen(true);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    setSavingUser(true);
    setError(null);
    try {
      if (editingUser) {
        await adminUsersApi.updateUser(editingUser.id, {
          full_name: formFullName.trim() || undefined,
          email: formEmail.trim() || undefined,
          mobile: formMobile.trim() || undefined,
          is_superadmin: formSuperAdmin,
        });
        await adminUsersApi.updatePermissions(editingUser.id, {
          is_general_manager: formSuperAdmin,
          permissions: { superadmin: formSuperAdmin },
        });
        showToast("اطلاعات کاربر بروزرسانی شد.");
      } else {
        await adminUsersApi.createUser({
          full_name: formFullName.trim() || undefined,
          email: formEmail.trim() || undefined,
          mobile: formMobile.trim() || undefined,
          password: formPassword,
          is_superadmin: formSuperAdmin,
        });
        showToast("کاربر جدید ایجاد شد.");
      }
      setUserEditorOpen(false);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره کاربر");
    } finally {
      setSavingUser(false);
    }
  }

  async function handleOpenDetail(userId: number) {
    setDetailLoading(true);
    setDetailUser({});
    try {
      const detail = await adminUsersApi.getUserDetail(userId);
      setDetailUser(detail);
    } catch (err) {
      setDetailUser(null);
      setError(err instanceof Error ? err.message : "خطا در دریافت جزئیات کاربر");
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleToggleSuspend(user: AdminUserItem) {
    const suspended =
      user.is_suspended || user.suspended || user.is_active === false || user.active === false;
    try {
      if (suspended) {
        await adminUsersApi.activateUser(user.id);
        showToast("کاربر فعال شد.");
      } else {
        await adminUsersApi.suspendUser(user.id);
        showToast("کاربر معلق شد.");
      }
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر وضعیت کاربر");
    }
  }

  async function handleImpersonate(user: AdminUserItem) {
    try {
      const res = await adminUsersApi.impersonateUser(user.id, 24);
      const token = res.api_key || res.token || res.access_token;
      if (token) {
        clearLegacyTokenStorage();
        showToast("ورود به عنوان کاربر انجام شد.");
        router.push("/user/profile/dashboard");
      } else {
        showToast("توکن ورود دریافت نشد.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ورود به عنوان کاربر");
    }
  }

  async function handleTerminateSessions(user: AdminUserItem) {
    try {
      await adminUsersApi.terminateSessions(user.id);
      showToast("تمامی نشست‌های کاربر بسته شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بستن نشست‌ها");
    }
  }

  function handleDeleteUser(user: AdminUserItem) {
    setDeleteTargetUser(user);
  }

  async function confirmDeleteUser() {
    if (!deleteTargetUser) return;
    const user = deleteTargetUser;
    setDeleteTargetUser(null);
    try {
      await adminUsersApi.deleteUser(user.id, false);
      showToast("کاربر حذف شد.");
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف کاربر");
    }
  }

  async function handleSetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordModalUser || newPassword.length < 6) return;
    setSavingPassword(true);
    try {
      await adminUsersApi.setUserPassword(
        passwordModalUser.id,
        newPassword,
        revokeSessions
      );
      showToast("رمز عبور کاربر تغییر یافت.");
      setPasswordModalUser(null);
      setNewPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در تغییر رمز عبور");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleCreateWorkgroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newWgName.trim() || !newWgSlug.trim()) return;
    setCreatingWg(true);
    try {
      await adminUsersApi.createWorkgroup({
        name: newWgName.trim(),
        slug: newWgSlug.trim(),
      });
      setNewWgName("");
      setNewWgSlug("");
      showToast("گروه کاری ایجاد شد.");
      await loadWorkgroups();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ایجاد گروه کاری");
    } finally {
      setCreatingWg(false);
    }
  }

  async function handleAnalyzeUser(e: React.FormEvent) {
    e.preventDefault();
    const id = Number.parseInt(analyzerUserId, 10);
    if (!Number.isFinite(id) || id <= 0) return;
    setAnalyzing(true);
    try {
      const res = await adminUsersApi.getEffectiveAppPermissions(id);
      setAnalyzerResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در آنالیز دسترسی کاربر");
    } finally {
      setAnalyzing(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <ProfileShell
      title="مدیریت جامع کاربران"
      onRefresh={() => {
        if (activeTab === "users") loadUsers();
        if (activeTab === "workgroups") loadWorkgroups();
        if (activeTab === "roles") loadRoles();
        if (activeTab === "audit") loadAuditLogs();
      }}
      isLoading={loading || auditLoading}
      headerActions={
        <div className="flex items-center gap-2">
          {onlineCount !== null && (
            <span className="rounded-xl bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600">
              آنلاین (۵ دقیقه اخیر): {onlineCount}
            </span>
          )}
          <button
            type="button"
            onClick={() => router.push("/user/profile/system-settings")}
            className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">بازگشت</span>
          </button>
        </div>
      }
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {error && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="rounded p-1 hover:bg-rose-500/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        {toast && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-600">
            <Check className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1.5 overflow-x-auto overscroll-x-contain rounded-2xl border bg-card p-1.5">
          {[
            { key: "users" as TabKey, label: "کاربران", icon: Users },
            { key: "workgroups" as TabKey, label: "گروه‌های کاری", icon: Shield },
            { key: "roles" as TabKey, label: "نقش‌ها و آنالیزور دسترسی", icon: KeyRound },
            { key: "audit" as TabKey, label: "لاگ ممیزی", icon: FileSearch },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* تب ۱: کاربران */}
        {activeTab === "users" && (
          <Card>
            <CardHeader className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <CardTitle className="text-sm font-semibold">
                  لیست کاربران ({total})
                </CardTitle>
                <button
                  type="button"
                  onClick={openCreateUser}
                  className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  کاربر جدید
                </button>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setPage(1);
                    setSearch(e.target.value);
                  }}
                  placeholder="جستجو نام، ایمیل یا موبایل..."
                  className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="flex justify-center py-14">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : users.length === 0 ? (
                <p className="py-12 text-center text-xs text-muted-foreground">
                  کاربری یافت نشد.
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto overscroll-x-contain">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-muted/40 text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3 font-semibold">شناسه</th>
                          <th className="px-4 py-3 font-semibold">نام</th>
                          <th className="px-4 py-3 font-semibold">ایمیل / موبایل</th>
                          <th className="px-4 py-3 font-semibold">وضعیت</th>
                          <th className="px-4 py-3 font-semibold">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {users.map((u) => {
                          const suspended =
                            u.is_suspended ||
                            u.suspended ||
                            u.is_active === false ||
                            u.active === false;
                          const displayName =
                            u.full_name ||
                            `${u.first_name || ""} ${u.last_name || ""}`.trim() ||
                            "-";
                          return (
                            <tr key={u.id} className="hover:bg-muted/20">
                              <td className="px-4 py-3 font-mono">#{u.id}</td>
                              <td className="px-4 py-3 font-medium">
                                {displayName}
                                {u.is_superadmin && (
                                  <span className="mr-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">
                                    سوپرادمین
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {u.email || u.mobile || "-"}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                                    suspended
                                      ? "bg-rose-500/10 text-rose-600"
                                      : "bg-emerald-500/10 text-emerald-600"
                                  }`}
                                >
                                  {suspended ? "معلق" : "فعال"}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenDetail(u.id)}
                                    title="مشاهده جزئیات"
                                    className="rounded-lg p-1.5 hover:bg-muted"
                                  >
                                    <Eye className="h-3.5 w-3.5 text-primary" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditUser(u)}
                                    title="ویرایش"
                                    className="rounded-lg p-1.5 hover:bg-muted"
                                  >
                                    <Edit3 className="h-3.5 w-3.5 text-sky-600" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSuspend(u)}
                                    title={suspended ? "فعال‌سازی" : "تعلیق"}
                                    className="rounded-lg p-1.5 hover:bg-muted"
                                  >
                                    {suspended ? (
                                      <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                                    ) : (
                                      <UserX className="h-3.5 w-3.5 text-amber-600" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPasswordModalUser(u)}
                                    title="تغییر رمز عبور"
                                    className="rounded-lg p-1.5 hover:bg-muted"
                                  >
                                    <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleImpersonate(u)}
                                    title="ورود به عنوان این کاربر"
                                    className="rounded-lg p-1.5 hover:bg-muted"
                                  >
                                    <UserCog className="h-3.5 w-3.5 text-purple-600" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleTerminateSessions(u)}
                                    title="بستن نشست‌ها"
                                    className="rounded-lg p-1.5 hover:bg-muted"
                                  >
                                    <LogOut className="h-3.5 w-3.5 text-muted-foreground" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u)}
                                    title="حذف کاربر"
                                    className="rounded-lg p-1.5 hover:bg-rose-500/10"
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between border-t px-4 py-3 text-xs">
                    <span className="text-muted-foreground">
                      صفحه {page} از {totalPages}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 hover:bg-muted disabled:opacity-40"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                        قبلی
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 hover:bg-muted disabled:opacity-40"
                      >
                        بعدی
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* تب ۲: گروه‌های کاری */}
        {activeTab === "workgroups" && (
          <div className="space-y-4">
            <Card>
              <CardHeader className="border-b px-5 py-4">
                <CardTitle className="text-sm font-semibold">
                  ایجاد گروه کاری جدید
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5">
                <form
                  onSubmit={handleCreateWorkgroup}
                  className="flex flex-col gap-3 sm:flex-row"
                >
                  <input
                    type="text"
                    required
                    value={newWgName}
                    onChange={(e) => setNewWgName(e.target.value)}
                    placeholder="نام گروه کاری (مثلاً حسابداران ارشد)"
                    className="flex-1 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={newWgSlug}
                    onChange={(e) => setNewWgSlug(e.target.value)}
                    placeholder="slug (e.g. senior_accountants)"
                    className="flex-1 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={creatingWg}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {creatingWg ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    ایجاد گروه
                  </button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b px-5 py-4">
                <CardTitle className="text-sm font-semibold">
                  گروه‌های کاری ({workgroups.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y p-0">
                {workgroups.length === 0 ? (
                  <p className="py-10 text-center text-xs text-muted-foreground">
                    گروه کاری ثبت نشده است.
                  </p>
                ) : (
                  workgroups.map((wg, idx) => {
                    const id = Number(wg.id);
                    const members = Array.isArray(wg.members) ? wg.members.length : 0;
                    return (
                      <div
                        key={String(wg.id ?? idx)}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold">
                            {String(wg.icon ?? "")} {String(wg.name ?? "-")}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {String(wg.slug ?? "")} • {members} عضو
                          </p>
                        </div>
                        {Number.isFinite(id) && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUsersApi.cloneWorkgroup(id);
                                showToast("گروه کاری کلون شد.");
                                loadWorkgroups();
                              }}
                              title="کلون"
                              className="rounded-lg p-1.5 hover:bg-muted"
                            >
                              <Copy className="h-3.5 w-3.5 text-sky-600" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUsersApi.deleteWorkgroup(id);
                                showToast("گروه کاری حذف شد.");
                                loadWorkgroups();
                              }}
                              title="حذف"
                              className="rounded-lg p-1.5 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* تب ۳: نقش‌ها و آنالیزور دسترسی */}
        {activeTab === "roles" && (
          <div className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-4">
                <CardTitle className="text-sm font-semibold">
                  نقش‌های سیستم ({roles.length})
                </CardTitle>
                <button
                  type="button"
                  onClick={async () => {
                    await adminUsersApi.resetDefaultRoles();
                    showToast("نقش‌های پیش‌فرض بازنشانی شد.");
                    loadRoles();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  بازنشانی پیش‌فرض‌ها
                </button>
              </CardHeader>
              <CardContent className="divide-y p-0">
                {roles.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    نقشی یافت نشد.
                  </p>
                ) : (
                  roles.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between px-5 py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold">{r.name}</p>
                        {r.description && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {r.description}
                          </p>
                        )}
                      </div>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[10px]">
                        {r.permissions?.length ?? 0} مجوز
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b px-5 py-4">
                <CardTitle className="text-sm font-semibold">
                  آنالیزور دسترسی موثر کاربر
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-5">
                <form onSubmit={handleAnalyzeUser} className="flex gap-2">
                  <input
                    type="number"
                    required
                    min={1}
                    value={analyzerUserId}
                    onChange={(e) => setAnalyzerUserId(e.target.value)}
                    placeholder="شناسه کاربر (مثلاً 1)"
                    className="flex-1 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={analyzing}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {analyzing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    بررسی دسترسی
                  </button>
                </form>

                {analyzerResult && (
                  <pre
                    dir="ltr"
                    className="max-h-72 overflow-auto rounded-xl border bg-muted/30 p-3 font-mono text-[11px]"
                  >
                    {JSON.stringify(analyzerResult, null, 2)}
                  </pre>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* تب ۴: لاگ ممیزی */}
        {activeTab === "audit" && (
          <Card>
            <CardHeader className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-sm font-semibold">
                لاگ ممیزی دسترسی ({auditTotal})
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={auditCategory}
                  onChange={(e) => {
                    setAuditPage(1);
                    setAuditCategory(e.target.value);
                  }}
                  placeholder="فیلتر دسته (category)..."
                  className="rounded-xl border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
                />
                <input
                  type="text"
                  value={auditAction}
                  onChange={(e) => {
                    setAuditPage(1);
                    setAuditAction(e.target.value);
                  }}
                  placeholder="فیلتر عملیات (action)..."
                  className="rounded-xl border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {auditLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : auditLogs.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  رکورد ممیزی یافت نشد.
                </p>
              ) : (
                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-muted/40 text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3 font-semibold">دسته</th>
                        <th className="px-4 py-3 font-semibold">عملیات</th>
                        <th className="px-4 py-3 font-semibold">کاربر عامل</th>
                        <th className="px-4 py-3 font-semibold">تاریخ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {auditLogs.map((log, idx) => (
                        <tr key={log.id ?? idx} className="hover:bg-muted/20">
                          <td className="px-4 py-2.5 font-medium">
                            {log.category || "-"}
                          </td>
                          <td className="px-4 py-2.5 font-mono">
                            {log.action || "-"}
                          </td>
                          <td className="px-4 py-2.5">
                            {log.actor_user_id ? `#${log.actor_user_id}` : "-"}
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground">
                            {log.created_at || "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Modal تغییر رمز عبور */}
      {passwordModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-3.5">
              <CardTitle className="text-sm font-semibold">
                تغییر رمز عبور کاربر #{passwordModalUser.id}
              </CardTitle>
              <button
                type="button"
                onClick={() => setPasswordModalUser(null)}
                className="rounded-lg p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="p-5">
              <form onSubmit={handleSetPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">رمز عبور جدید</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={revokeSessions}
                    onChange={(e) => setRevokeSessions(e.target.checked)}
                    className="rounded"
                  />
                  لغو نشست‌های فعال فعلی کاربر
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPasswordModalUser(null)}
                    className="rounded-xl border px-3.5 py-2 text-xs font-medium hover:bg-muted"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {savingPassword && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    ذخیره
                  </button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal ایجاد/ویرایش کاربر */}
      {userEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-3.5">
              <CardTitle className="text-sm font-semibold">
                {editingUser
                  ? `ویرایش کاربر #${editingUser.id}`
                  : "ایجاد کاربر جدید"}
              </CardTitle>
              <button
                type="button"
                onClick={() => setUserEditorOpen(false)}
                className="rounded-lg p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="p-5">
              <form onSubmit={handleSaveUser} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-medium">نام کامل</label>
                  <input
                    type="text"
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">ایمیل</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">موبایل</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={formMobile}
                    onChange={(e) => setFormMobile(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </div>
                {!editingUser && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium">رمز عبور</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>
                )}
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={formSuperAdmin}
                    onChange={(e) => setFormSuperAdmin(e.target.checked)}
                    className="rounded"
                  />
                  دسترسی سوپرادمین
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setUserEditorOpen(false)}
                    className="rounded-xl border px-3.5 py-2 text-xs font-medium hover:bg-muted"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={savingUser}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {savingUser && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    ذخیره
                  </button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Modal جزئیات کاربر */}
      {detailUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-2xl">
            <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-3.5">
              <CardTitle className="text-sm font-semibold">
                جزئیات کامل کاربر
              </CardTitle>
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="rounded-lg p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="p-5">
              {detailLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <pre
                  dir="ltr"
                  className="max-h-96 overflow-auto rounded-xl border bg-muted/30 p-3 font-mono text-[11px]"
                >
                  {JSON.stringify(detailUser, null, 2)}
                </pre>
              )}
            </CardContent>
          </Card>
        </div>
      )}
      <AlertDialog
        open={Boolean(deleteTargetUser)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDeleteTargetUser(null);
        }}
      >
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأیید حذف کاربر</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTargetUser
                ? `آیا از حذف کاربر #${deleteTargetUser.id} مطمئن هستید؟`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => void confirmDeleteUser()}>
              تأیید و حذف
            </AlertDialogAction>
            <AlertDialogCancel onClick={() => setDeleteTargetUser(null)}>
              انصراف
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ProfileShell>
  );
}
