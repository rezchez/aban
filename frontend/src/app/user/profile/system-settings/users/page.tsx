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
  Download,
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

function toEnglishDigits(input: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  let out = input;
  for (let i = 0; i < 10; i++) {
    out = out.replaceAll(persian[i], String(i)).replaceAll(arabic[i], String(i));
  }
  return out;
}

function formatIranMobile(mobile?: string | null): string {
  if (!mobile) return "";
  const cleaned = toEnglishDigits(mobile).replace(/[\s\-()]/g, "");
  if (cleaned.startsWith("+98") && cleaned.length === 13) {
    return "0" + cleaned.slice(3);
  }
  if (cleaned.startsWith("0098") && cleaned.length === 14) {
    return "0" + cleaned.slice(4);
  }
  if (cleaned.startsWith("98") && cleaned.length === 12) {
    return "0" + cleaned.slice(2);
  }
  if (cleaned.length === 10 && cleaned.startsWith("9")) {
    return "0" + cleaned;
  }
  return cleaned;
}

function getUserRoleBadges(
  u: AdminUserItem
): { label: string; className: string; style?: React.CSSProperties }[] {
  const perms = u.app_permissions ?? {};
  const isSuper = Boolean(
    u.is_superadmin ||
      u.is_general_manager ||
      perms.superadmin ||
      perms.general_manager ||
      perms["مدیر کل"]
  );
  const badges: { label: string; className: string; style?: React.CSSProperties }[] = [];
  if (isSuper) {
    badges.push({
      label: "سوپرادمین",
      className: "bg-primary/10 text-primary border border-primary/20",
    });
  }
  const wgs = Array.isArray(u.workgroups) ? u.workgroups : [];
  for (const wg of wgs) {
    const label = [wg.icon, wg.name].filter(Boolean).join(" ").trim();
    if (!label) continue;
    const color = wg.color || "#0F4C81";
    badges.push({
      label,
      className: "border",
      style: {
        color,
        borderColor: `${color}40`,
        backgroundColor: `${color}14`,
      },
    });
  }
  if (badges.length === 0) {
    badges.push({
      label: "کاربر عادی",
      className: "bg-muted text-muted-foreground border border-transparent",
    });
  }
  return badges;
}

export default function SystemUsersPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("users");

  // Users tab state
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "suspended">("");
  const [roleFilter, setRoleFilter] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [onlineCount, setOnlineCount] = useState<number | null>(null);

  // Sync initial filters from URL query string
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const q = sp.get("q");
    const st = sp.get("status");
    const rl = sp.get("role");
    const pg = Number(sp.get("page"));
    const lm = Number(sp.get("limit"));
    if (q) setSearch(q);
    if (st === "active" || st === "suspended") setStatusFilter(st);
    if (rl) setRoleFilter(rl);
    if (Number.isInteger(pg) && pg > 0) setPage(pg);
    if ([10, 20, 25, 50, 100].includes(lm)) setPageSize(lm);
  }, []);

  // Persist filters in URL query string
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams();
    if (search.trim()) sp.set("q", search.trim());
    if (statusFilter) sp.set("status", statusFilter);
    if (roleFilter) sp.set("role", roleFilter);
    if (page > 1) sp.set("page", String(page));
    if (pageSize !== 20) sp.set("limit", String(pageSize));
    const qs = sp.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [search, statusFilter, roleFilter, page, pageSize]);

  // Workgroups tab state
  const [workgroups, setWorkgroups] = useState<Record<string, unknown>[]>([]);
  const [newWgName, setNewWgName] = useState("");
  const [editingWgId, setEditingWgId] = useState<number | null>(null);
  const [editingWgName, setEditingWgName] = useState("");
  const [savingWgId, setSavingWgId] = useState<number | null>(null);
  const [deletingWgId, setDeletingWgId] = useState<number | null>(null);
  const [expandedWgId, setExpandedWgId] = useState<number | null>(null);
  const [expandedWgMembers, setExpandedWgMembers] = useState<Record<string, unknown>[]>([]);
  const [loadingWgMembers, setLoadingWgMembers] = useState(false);
  const [addMemberUserId, setAddMemberUserId] = useState("");
  const [addingMemberWg, setAddingMemberWg] = useState(false);
  const [transferTargetByMember, setTransferTargetByMember] = useState<Record<number, string>>({});
  const [busyMemberId, setBusyMemberId] = useState<number | null>(null);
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

  // Change user ID state (inside edit modal)
  const [formNewUserId, setFormNewUserId] = useState("");
  const [formIdReason, setFormIdReason] = useState("");
  const [idDryRunResult, setIdDryRunResult] = useState<{
    old_id: number;
    new_id: number;
    total_dependent_records: number;
    affected_tables: { table: string; column: string; count: number }[];
    warning?: string | null;
  } | null>(null);
  const [checkingIdDryRun, setCheckingIdDryRun] = useState(false);

  const [detailUser, setDetailUser] = useState<Record<string, unknown> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  function showToast(msg: string, _type?: "success" | "error" | "info") {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }

  function handleCopyText(text: string, label = "مقدار") {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      showToast(`${label} کپی شد.`);
    }).catch(() => {});
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setUserEditorOpen(false);
        setPasswordModalUser(null);
        setDetailUser(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, online] = await Promise.all([
        adminUsersApi.listUsers({
          page,
          limit: pageSize,
          q: toEnglishDigits(search),
          is_active:
            statusFilter === "active"
              ? true
              : statusFilter === "suspended"
              ? false
              : undefined,
          role: roleFilter || undefined,
        }),
        adminUsersApi.getOnlineCount(5),
      ]);
      setUsers(res.items);
      setTotal(res.total);
      setOnlineCount(online);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت لیست کاربران");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusFilter, roleFilter]);

  function handleClearFilters() {
    setSearch("");
    setStatusFilter("");
    setRoleFilter("");
    setPage(1);
  }

  function toggleSelectUser(userId: number) {
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  }

  function toggleSelectAll() {
    if (selectedIds.length === users.length && users.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(users.map((u) => u.id));
    }
  }

  async function handleBulkAction(action: "activate" | "suspend") {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setError(null);
    let ok = 0;
    const failed: number[] = [];
    for (const id of selectedIds) {
      try {
        if (action === "activate") {
          await adminUsersApi.activateUser(id);
        } else {
          await adminUsersApi.suspendUser(id, "تعلیق گروهی توسط مدیر سیستم");
        }
        ok++;
      } catch {
        failed.push(id);
      }
    }
    setBulkBusy(false);
    setSelectedIds([]);
    if (failed.length === 0) {
      showToast(
        `${ok} کاربر با موفقیت ${action === "activate" ? "فعال" : "تعلیق"} شدند.`
      );
    } else {
      setError(
        `${ok} کاربر موفق و ${failed.length} کاربر ناموفق بودند (${failed.map((x) => `#${x}`).join(", ")}).`
      );
    }
    await loadUsers();
  }

  function handleExportCsv() {
    const source =
      selectedIds.length > 0
        ? users.filter((u) => selectedIds.includes(u.id))
        : users;
    if (source.length === 0) {
      showToast("کاربری برای خروجی وجود ندارد.");
      return;
    }
    const headers = ["شناسه", "نام کامل", "ایمیل", "موبایل", "وضعیت", "سوپرادمین"];
    const rows = source.map((u) => {
      const suspended =
        u.is_suspended || u.suspended || u.is_active === false || u.active === false;
      const fullName =
        u.full_name || `${u.first_name || ""} ${u.last_name || ""}`.trim() || "-";
      return [
        String(u.id),
        fullName,
        u.email || "",
        formatIranMobile(u.mobile) || "",
        suspended ? "معلق" : "فعال",
        u.is_superadmin ? "بله" : "خیر",
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`خروجی CSV برای ${source.length} کاربر آماده شد.`);
  }

  function handleJumpToAnalyzer(userId: number) {
    setAnalyzerUserId(String(userId));
    setActiveTab("roles");
    showToast(`کاربر #${userId} برای آنالیز دسترسی انتخاب شد.`);
  }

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
    setFormNewUserId("");
    setFormIdReason("");
    setIdDryRunResult(null);
    setUserEditorOpen(true);
  }

  function openEditUser(u: AdminUserItem) {
    setEditingUser(u);
    setFormFullName(
      u.full_name || `${u.first_name || ""} ${u.last_name || ""}`.trim()
    );
    setFormEmail(u.email || "");
    setFormMobile(formatIranMobile(u.mobile));
    setFormPassword("");
    setFormNewUserId(String(u.id));
    setFormIdReason("");
    setIdDryRunResult(null);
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

  async function handlePreviewUserIdChange() {
    if (!editingUser) return;
    const parsedNewId = Number(toEnglishDigits(formNewUserId).trim());
    if (!Number.isInteger(parsedNewId) || parsedNewId <= 0) {
      setError("شناسه جدید باید عدد صحیح مثبت و بزرگ‌تر از صفر باشد.");
      return;
    }
    if (parsedNewId === editingUser.id) {
      setIdDryRunResult(null);
      showToast("شناسه جدید با شناسه فعلی یکسان است.");
      return;
    }
    setCheckingIdDryRun(true);
    setError(null);
    try {
      const res = await adminUsersApi.changeUserId(editingUser.id, {
        new_id: parsedNewId,
        reason: formIdReason.trim() || undefined,
        dry_run: true,
      });
      setIdDryRunResult(res);
    } catch (err) {
      setIdDryRunResult(null);
      setError(err instanceof Error ? err.message : "خطا در پیش‌بررسی تغییر شناسه");
    } finally {
      setCheckingIdDryRun(false);
    }
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    setSavingUser(true);
    setError(null);
    try {
      if (editingUser) {
        const cleanedMobile = toEnglishDigits(formMobile).trim();
        await adminUsersApi.updateUser(editingUser.id, {
          full_name: formFullName.trim() || undefined,
          email: formEmail.trim() || undefined,
          mobile: cleanedMobile || undefined,
          is_superadmin: formSuperAdmin,
        });
        await adminUsersApi.updatePermissions(editingUser.id, {
          is_general_manager: formSuperAdmin,
          permissions: { superadmin: formSuperAdmin },
        });

        const parsedNewId = Number(toEnglishDigits(formNewUserId).trim());
        if (
          formNewUserId.trim() !== "" &&
          Number.isInteger(parsedNewId) &&
          parsedNewId > 0 &&
          parsedNewId !== editingUser.id
        ) {
          await adminUsersApi.changeUserId(editingUser.id, {
            new_id: parsedNewId,
            reason: formIdReason.trim() || undefined,
            dry_run: false,
          });
          showToast(
            `اطلاعات کاربر ذخیره شد و شناسه از #${editingUser.id} به #${parsedNewId} تغییر یافت.`
          );
        } else {
          showToast("اطلاعات کاربر بروزرسانی شد.");
        }
      } else {
        await adminUsersApi.createUser({
          full_name: formFullName.trim() || undefined,
          email: formEmail.trim() || undefined,
          mobile: toEnglishDigits(formMobile).trim() || undefined,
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

  async function loadWorkgroupMembers(workgroupId: number) {
    setLoadingWgMembers(true);
    try {
      const detail = await adminUsersApi.getWorkgroup(workgroupId);
      const list = Array.isArray(detail?.members)
        ? (detail.members as Record<string, unknown>[])
        : [];
      setExpandedWgMembers(list);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "خطا در دریافت اعضای گروه کاری",
        "error"
      );
      setExpandedWgMembers([]);
    } finally {
      setLoadingWgMembers(false);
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
      title="کاربران و دسترسی‌ها"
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
            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="hidden sm:inline">آنلاین (۵ دقیقه اخیر):</span>
              <span className="sm:hidden">آنلاین:</span>
              <span>{onlineCount}</span>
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
            <CardHeader className="flex flex-col gap-3 border-b px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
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
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>خروجی CSV</span>
                </button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setPage(1);
                      setSearch(e.target.value);
                    }}
                    placeholder="جستجو نام، شناسه، ایمیل یا موبایل..."
                    className="w-full rounded-xl border bg-background py-2 pr-9 pl-3 text-xs outline-none focus:border-primary"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setPage(1);
                    setStatusFilter(e.target.value as "" | "active" | "suspended");
                  }}
                  className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه وضعیت‌ها</option>
                  <option value="active">فعال</option>
                  <option value="suspended">معلق</option>
                </select>
                <select
                  value={roleFilter}
                  onChange={(e) => {
                    setPage(1);
                    setRoleFilter(e.target.value);
                  }}
                  className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
                >
                  <option value="">همه نقش‌ها</option>
                  <option value="superadmin">سوپرادمین</option>
                  {workgroups
                    .filter((wg) => wg && wg.business_id == null && wg.is_active !== false)
                    .map((wg) => {
                      const wgId = String(wg.id ?? "");
                      const label = [wg.icon, wg.name].filter(Boolean).join(" ").trim();
                      return (
                        <option key={wgId} value={`wg:${wgId}`}>
                          {label || `گروه #${wgId}`}
                        </option>
                      );
                    })}
                  <option value="normal">کاربر عادی</option>
                </select>
                {(search || statusFilter || roleFilter) && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="rounded-xl border px-3 py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    پاک کردن فیلتر
                  </button>
                )}
              </div>
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs">
                  <span className="font-medium text-primary">
                    {selectedIds.length} کاربر انتخاب شده
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkAction("activate")}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
                    >
                      فعال‌سازی گروهی
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkAction("suspend")}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
                    >
                      تعلیق گروهی
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="rounded-lg border bg-background px-2.5 py-1 text-[11px] hover:bg-muted"
                    >
                      لغو انتخاب
                    </button>
                  </div>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="divide-y">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5">
                      <div className="h-4 w-16 animate-pulse rounded bg-muted" />
                      <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                      <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                      <div className="h-5 w-14 animate-pulse rounded-md bg-muted" />
                    </div>
                  ))}
                </div>
              ) : users.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-12 text-center">
                  <p className="text-xs text-muted-foreground">کاربری با این شرایط یافت نشد.</p>
                  {(search || statusFilter || roleFilter) && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      پاک کردن فیلترها
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* نمایش کارتی در موبایل */}
                  <div className="divide-y md:hidden">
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
                      const contactText = u.email || formatIranMobile(u.mobile) || "-";
                      return (
                        <div key={`m-${u.id}`} className="space-y-2.5 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-xs font-semibold text-muted-foreground">
                                  #{u.id}
                                </span>
                                <span className="truncate text-sm font-semibold">
                                  {displayName}
                                </span>
                                {u.is_superadmin && (
                                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">
                                    سوپرادمین
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <span dir="ltr" className="truncate font-mono">
                                  {contactText}
                                </span>
                                {contactText !== "-" && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText(contactText, "اطلاعات تماس")}
                                    className="rounded p-0.5 hover:bg-muted"
                                    title="کپی"
                                  >
                                    <Copy className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-medium ${
                                suspended
                                  ? "bg-rose-500/10 text-rose-600"
                                  : "bg-emerald-500/10 text-emerald-600"
                              }`}
                            >
                              {suspended ? "معلق" : "فعال"}
                            </span>
                          </div>
                          <div className="flex items-center justify-end gap-1 border-t pt-2">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(u.id)}
                              title="مشاهده جزئیات"
                              className="rounded-lg p-1.5 hover:bg-muted"
                            >
                              <Eye className="h-4 w-4 text-primary" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditUser(u)}
                              title="ویرایش نام، تماس و شناسه"
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-600 hover:bg-sky-500/20"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>ویرایش</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSuspend(u)}
                              title={suspended ? "فعال‌سازی" : "تعلیق"}
                              className="rounded-lg p-1.5 hover:bg-muted"
                            >
                              {suspended ? (
                                <UserCheck className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <UserX className="h-4 w-4 text-amber-600" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPasswordModalUser(u)}
                              title="تغییر رمز عبور"
                              className="rounded-lg p-1.5 hover:bg-muted"
                            >
                              <KeyRound className="h-4 w-4 text-indigo-600" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              title="حذف کاربر"
                              className="rounded-lg p-1.5 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-4 w-4 text-rose-600" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* نمایش جدولی در دسکتاپ */}
                  <div className="hidden overflow-x-auto overscroll-x-contain md:block">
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
                          const contactText = u.email || formatIranMobile(u.mobile) || "-";
                          return (
                            <tr key={u.id} className="hover:bg-muted/20">
                              <td className="px-4 py-3 font-mono">
                                <span className="inline-flex items-center gap-1">
                                  #{u.id}
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText(String(u.id), "شناسه")}
                                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                    title="کپی شناسه"
                                  >
                                    <Copy className="h-3 w-3" />
                                  </button>
                                </span>
                              </td>
                              <td className="px-4 py-3 font-medium">
                                {displayName}
                                <span className="inline-flex flex-wrap items-center gap-1 mr-2">
                                  {getUserRoleBadges(u).map((badge) => (
                                    <span
                                      key={badge.label}
                                      style={badge.style}
                                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${badge.className}`}
                                    >
                                      {badge.label}
                                    </span>
                                  ))}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                <span dir="ltr" className="inline-flex items-center gap-1.5 font-mono">
                                  {contactText}
                                  {contactText !== "-" && (
                                    <button
                                      type="button"
                                      onClick={() => handleCopyText(contactText, "اطلاعات تماس")}
                                      className="rounded p-0.5 hover:bg-muted hover:text-foreground"
                                      title="کپی"
                                    >
                                      <Copy className="h-3 w-3" />
                                    </button>
                                  )}
                                </span>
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
                                    onClick={() => handleJumpToAnalyzer(u.id)}
                                    title="آنالیز دسترسی این کاربر"
                                    className="rounded-lg p-1.5 hover:bg-muted"
                                  >
                                    <FileSearch className="h-3.5 w-3.5 text-teal-600" />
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
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <span>
                        صفحه {page} از {totalPages}
                      </span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPage(1);
                          setPageSize(Number(e.target.value));
                        }}
                        className="rounded-lg border bg-background px-2 py-1 text-[11px] outline-none focus:border-primary"
                        aria-label="تعداد ردیف در صفحه"
                      >
                        <option value={10}>۱۰ ردیف</option>
                        <option value={20}>۲۰ ردیف</option>
                        <option value={25}>۲۵ ردیف</option>
                        <option value={50}>۵۰ ردیف</option>
                        <option value={100}>۱۰۰ ردیف</option>
                      </select>
                    </div>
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
                    const currentName = String(wg.name ?? "");
                    const isEditing = Number.isFinite(id) && editingWgId === id;
                    const isSaving = savingWgId === id;
                    const isDeleting = deletingWgId === id;

                    const saveRename = async () => {
                      const trimmed = editingWgName.trim();
                      if (!trimmed) {
                        showToast("نام گروه کاری نمی‌تواند خالی باشد.", "error");
                        return;
                      }
                      if (trimmed === currentName.trim()) {
                        setEditingWgId(null);
                        return;
                      }
                      setSavingWgId(id);
                      try {
                        await adminUsersApi.updateWorkgroup(id, { name: trimmed });
                        showToast("نام گروه کاری ویرایش شد.");
                        setEditingWgId(null);
                        await loadWorkgroups();
                      } catch (err) {
                        showToast(
                          err instanceof Error ? err.message : "خطا در ویرایش نام گروه کاری",
                          "error"
                        );
                      } finally {
                        setSavingWgId(null);
                      }
                    };

                    const isExpanded = Number.isFinite(id) && expandedWgId === id;
                    const memberUserIds = new Set(
                      expandedWgMembers.map((m) => Number(m.user_id))
                    );
                    const availableUsers = isExpanded
                      ? users.filter((u) => !memberUserIds.has(u.id))
                      : [];
                    const otherWorkgroups = workgroups.filter(
                      (other) => Number(other.id) !== id && Number.isFinite(Number(other.id))
                    );

                    return (
                      <div key={String(wg.id ?? idx)} className="text-xs">
                        <div className="flex items-center justify-between gap-3 px-5 py-3.5">
                          <div className="min-w-0 flex-1">
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingWgName}
                                  onChange={(e) => setEditingWgName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      void saveRename();
                                    } else if (e.key === "Escape") {
                                      setEditingWgId(null);
                                    }
                                  }}
                                  disabled={isSaving}
                                  className="w-full max-w-xs rounded-lg border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                                  placeholder="نام جدید گروه کاری"
                                />
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void saveRename()}
                                  title="ذخیره"
                                  className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  {isSaving ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => setEditingWgId(null)}
                                  title="انصراف"
                                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <p className="font-semibold">
                                {String(wg.icon ?? "")} {currentName || "-"}
                              </p>
                            )}
                            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                              {String(wg.slug ?? "")} • {members} عضو
                            </p>
                          </div>
                          {Number.isFinite(id) && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isExpanded) {
                                    setExpandedWgId(null);
                                    setExpandedWgMembers([]);
                                    setAddMemberUserId("");
                                  } else {
                                    setExpandedWgId(id);
                                    setAddMemberUserId("");
                                    setTransferTargetByMember({});
                                    void loadWorkgroupMembers(id);
                                  }
                                }}
                                title="مشاهده و مدیریت اعضا"
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors ${
                                  isExpanded
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-muted/70 text-foreground hover:bg-muted"
                                }`}
                              >
                                <Users className="h-3.5 w-3.5" />
                                اعضا
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWgId(id);
                                  setEditingWgName(currentName);
                                }}
                                title="ویرایش نام"
                                className="rounded-lg p-1.5 hover:bg-muted"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-amber-600" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await adminUsersApi.cloneWorkgroup(id);
                                    showToast("گروه کاری کلون شد.");
                                    await loadWorkgroups();
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error ? err.message : "خطا در کلون کردن گروه کاری",
                                      "error"
                                    );
                                  }
                                }}
                                title="کلون"
                                className="rounded-lg p-1.5 hover:bg-muted"
                              >
                                <Copy className="h-3.5 w-3.5 text-sky-600" />
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={async () => {
                                  const ok = window.confirm(
                                    `آیا از حذف گروه کاری «${currentName || wg.slug}» مطمئن هستید؟`
                                  );
                                  if (!ok) return;
                                  setDeletingWgId(id);
                                  try {
                                    await adminUsersApi.deleteWorkgroup(id);
                                    showToast("گروه کاری حذف شد.");
                                    if (editingWgId === id) setEditingWgId(null);
                                    if (expandedWgId === id) setExpandedWgId(null);
                                    await loadWorkgroups();
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error ? err.message : "خطا در حذف گروه کاری",
                                      "error"
                                    );
                                  } finally {
                                    setDeletingWgId(null);
                                  }
                                }}
                                title="حذف"
                                className="rounded-lg p-1.5 hover:bg-rose-500/10 disabled:opacity-50"
                              >
                                {isDeleting ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {isExpanded && (
                          <div className="border-t bg-muted/20 px-5 py-3.5 space-y-3">
                            {/* افزودن کاربر جدید به این گروه */}
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                              <select
                                value={addMemberUserId}
                                onChange={(e) => setAddMemberUserId(e.target.value)}
                                className="flex-1 rounded-lg border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                              >
                                <option value="">انتخاب کاربر برای افزودن به این گروه...</option>
                                {availableUsers.map((u) => (
                                  <option key={u.id} value={String(u.id)}>
                                    {(u.full_name || `${u.first_name ?? ""} ${u.last_name ?? ""}`.trim() || `کاربر #${u.id}`)}
                                    {u.mobile ? ` — ${u.mobile}` : ""}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!addMemberUserId || addingMemberWg}
                                onClick={async () => {
                                  const uid = Number.parseInt(addMemberUserId, 10);
                                  if (!Number.isFinite(uid)) return;
                                  setAddingMemberWg(true);
                                  try {
                                    await adminUsersApi.syncUserWorkgroups(uid, [id]);
                                    showToast("کاربر فقط به این گروه کاری اختصاص داده شد و دسترسی‌های قبلی گروه‌های دیگر لغو گردید.");
                                    setAddMemberUserId("");
                                    await Promise.all([loadWorkgroupMembers(id), loadWorkgroups()]);
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error ? err.message : "خطا در افزودن کاربر به گروه",
                                      "error"
                                    );
                                  } finally {
                                    setAddingMemberWg(false);
                                  }
                                }}
                                className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                              >
                                {addingMemberWg ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Plus className="h-3.5 w-3.5" />
                                )}
                                افزودن کاربر
                              </button>
                            </div>

                            {/* لیست اعضای فعلی */}
                            {loadingWgMembers ? (
                              <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                در حال دریافت اعضا...
                              </div>
                            ) : expandedWgMembers.length === 0 ? (
                              <p className="py-3 text-center text-muted-foreground">
                                هنوز کاربری در این گروه عضو نیست.
                              </p>
                            ) : (
                              <div className="divide-y rounded-lg border bg-background">
                                {expandedWgMembers.map((m) => {
                                  const membershipId = Number(m.id);
                                  const memberUserId = Number(m.user_id);
                                  const userInfo = (m.user as Record<string, unknown> | undefined) ?? {};
                                  const displayName =
                                    String(userInfo.full_name ?? "").trim() || `کاربر #${memberUserId}`;
                                  const subInfo =
                                    String(userInfo.mobile ?? userInfo.email ?? "").trim();
                                  const targetWgId = transferTargetByMember[membershipId] ?? "";
                                  const isBusy = busyMemberId === membershipId;

                                  return (
                                    <div
                                      key={membershipId}
                                      className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                      <div className="min-w-0">
                                        <p className="font-medium truncate">{displayName}</p>
                                        {subInfo && (
                                          <p className="text-[11px] text-muted-foreground truncate">
                                            {subInfo}
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                        {otherWorkgroups.length > 0 && (
                                          <>
                                            <select
                                              value={targetWgId}
                                              disabled={isBusy}
                                              onChange={(e) =>
                                                setTransferTargetByMember((prev) => ({
                                                  ...prev,
                                                  [membershipId]: e.target.value,
                                                }))
                                              }
                                              className="rounded-lg border bg-background px-2 py-1 text-[11px] outline-none focus:border-primary"
                                            >
                                              <option value="">انتقال به...</option>
                                              {otherWorkgroups.map((target) => (
                                                <option
                                                  key={String(target.id)}
                                                  value={String(target.id)}
                                                >
                                                  {String(target.name ?? target.slug)}
                                                </option>
                                              ))}
                                            </select>
                                            <button
                                              type="button"
                                              disabled={!targetWgId || isBusy}
                                              onClick={async () => {
                                                const destId = Number.parseInt(targetWgId, 10);
                                                if (!Number.isFinite(destId)) return;
                                                setBusyMemberId(membershipId);
                                                try {
                                                  await adminUsersApi.syncUserWorkgroups(memberUserId, [destId]);
                                                  showToast("کاربر به گروه جدید منتقل شد و فقط دسترسی‌های این گروه را خواهد داشت.");
                                                  await Promise.all([
                                                    loadWorkgroupMembers(id),
                                                    loadWorkgroups(),
                                                  ]);
                                                } catch (err) {
                                                  showToast(
                                                    err instanceof Error
                                                      ? err.message
                                                      : "خطا در انتقال کاربر",
                                                    "error"
                                                  );
                                                } finally {
                                                  setBusyMemberId(null);
                                                }
                                              }}
                                              className="rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                                            >
                                              انتقال
                                            </button>
                                          </>
                                        )}
                                        <button
                                          type="button"
                                          disabled={isBusy}
                                          onClick={async () => {
                                            const ok = window.confirm(
                                              `آیا از حذف «${displayName}» از این گروه کاری مطمئن هستید؟`
                                            );
                                            if (!ok) return;
                                            setBusyMemberId(membershipId);
                                            try {
                                              await adminUsersApi.removeWorkgroupMember(membershipId);
                                              showToast("کاربر از گروه کاری حذف شد.");
                                              await Promise.all([
                                                loadWorkgroupMembers(id),
                                                loadWorkgroups(),
                                              ]);
                                            } catch (err) {
                                              showToast(
                                                err instanceof Error
                                                  ? err.message
                                                  : "خطا در حذف کاربر از گروه",
                                                "error"
                                              );
                                            } finally {
                                              setBusyMemberId(null);
                                            }
                                          }}
                                          title="حذف از گروه"
                                          className="rounded-lg p-1.5 hover:bg-rose-500/10 disabled:opacity-50"
                                        >
                                          {isBusy ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
                                          ) : (
                                            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                          )}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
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
                {editingUser && (
                  <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                        شناسه عددی کاربر (مخصوص سوپرادمین)
                      </label>
                      <button
                        type="button"
                        onClick={handlePreviewUserIdChange}
                        disabled={checkingIdDryRun}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-background px-2 py-1 text-[11px] font-medium hover:bg-muted disabled:opacity-50"
                      >
                        {checkingIdDryRun && <Loader2 className="h-3 w-3 animate-spin" />}
                        پیش‌بررسی
                      </button>
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      value={formNewUserId}
                      onChange={(e) => {
                        setFormNewUserId(toEnglishDigits(e.target.value));
                        setIdDryRunResult(null);
                      }}
                      placeholder={String(editingUser.id)}
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-sm outline-none focus:border-primary"
                    />
                    {toEnglishDigits(formNewUserId).trim() !== String(editingUser.id) &&
                      toEnglishDigits(formNewUserId).trim() !== "" && (
                        <>
                          <input
                            type="text"
                            value={formIdReason}
                            onChange={(e) => setFormIdReason(e.target.value)}
                            placeholder="علت تغییر شناسه (اختیاری - ثبت در لاگ ممیزی)"
                            className="w-full rounded-xl border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
                          />
                          <p className="text-[11px] text-amber-700 dark:text-amber-400">
                            قبل: #{editingUser.id} ← بعد: #{toEnglishDigits(formNewUserId).trim()} (تمام نشست‌های فعال کاربر باطل می‌شوند)
                          </p>
                        </>
                      )}
                    {idDryRunResult && (
                      <div className="space-y-1 rounded-lg border bg-background p-2 text-[11px]">
                        <p className="font-medium">
                          پیش‌بررسی: #{idDryRunResult.old_id} ← #{idDryRunResult.new_id} ({idDryRunResult.total_dependent_records} رکورد وابسته)
                        </p>
                        {idDryRunResult.warning && (
                          <p className="text-rose-600">{idDryRunResult.warning}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {!editingUser && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium">رمز عبور</label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const chars =
                              "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
                            let pwd = "";
                            for (let i = 0; i < 12; i++) {
                              pwd += chars[Math.floor(Math.random() * chars.length)];
                            }
                            setFormPassword(pwd);
                            handleCopyText(pwd, "رمز عبور تصادفی");
                          }}
                          className="rounded-lg border bg-background px-2 py-0.5 text-[10px] font-medium text-primary hover:bg-muted"
                        >
                          تولید رمز قوی + کپی
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      minLength={6}
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 font-mono text-sm outline-none focus:border-primary"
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
