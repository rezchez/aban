"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Loader2,
  Map,
  Package,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Route,
  Settings,
  ShoppingCart,
  Tag,
  Target,
  Trash2,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { useRequiredBusinessId } from "@/lib/business-route";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { personsApi } from "@/lib/api/persons";
import { productsApi } from "@/lib/api/products";
import type { PersonRecord } from "@/types/person";
import type { ProductRecord } from "@/types/product";
import {
  distributionApi,
  type DistributionDashboardReport,
  type DistributionOrder,
  type DistributionRoute,
  type DistributionSettings,
  type DistributionSummary,
  type DistributionVan,
  type DistributionVisit,
  type DeliveryTrip,
  type OrderStatus,
  type Promotion,
  type ReturnRequest,
  type SalesTarget,
  type Settlement,
  type SettlementPreview,
  type Territory,
  type VanStock,
} from "@/lib/api/distribution";

type TabKey =
  | "orders"
  | "routes"
  | "vans"
  | "trips"
  | "visits"
  | "settlements"
  | "returns"
  | "promotions"
  | "targets"
  | "settings";

const TABS: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "orders", label: "سفارش‌ها", icon: ShoppingCart },
  { key: "routes", label: "مسیرها و مناطق", icon: Route },
  { key: "vans", label: "ون‌ها", icon: Truck },
  { key: "trips", label: "سفرهای تحویل", icon: Package },
  { key: "visits", label: "ویزیت‌ها", icon: Map },
  { key: "settlements", label: "تسویه‌ها", icon: Wallet },
  { key: "returns", label: "مرجوعی‌ها", icon: RotateCcw },
  { key: "promotions", label: "تخفیف‌ها", icon: Tag },
  { key: "targets", label: "اهداف فروش", icon: Target },
  { key: "settings", label: "تنظیمات", icon: Settings },
];

const ORDER_STATUS: Record<string, string> = {
  draft: "پیش‌نویس",
  confirmed: "تأییدشده",
  picking: "در حال جمع‌آوری",
  loaded: "بارگیری‌شده",
  out_for_delivery: "در مسیر تحویل",
  delivered: "تحویل‌شده",
  cancelled: "لغوشده",
};

const ORDER_STATUSES: OrderStatus[] = [
  "draft",
  "confirmed",
  "picking",
  "loaded",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

const inp =
  "w-full rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary";
const btnP =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50";
const btnB = "inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs hover:bg-secondary";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}
function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}
function personLabel(p: PersonRecord): string {
  return p.alias_name || p.name || p.company_name || p.nikename || `#${p.id}`;
}
function fmt(v?: string | null): string {
  return v ? v.slice(0, 16).replace("T", " ") : "—";
}

function Banner({ text, type }: { text: string; type: "error" | "success" }) {
  return (
    <div
      className={`rounded-xl border px-3 py-2 text-xs ${
        type === "error"
          ? "border-rose-500/30 bg-rose-500/10 text-rose-700"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
      }`}
    >
      {text}
    </div>
  );
}

/* ================================================================== */
/* Orders                                                             */
/* ================================================================== */

function OrdersSection({ businessId }: { businessId: number }) {
  const [orders, setOrders] = useState<DistributionOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const [personId, setPersonId] = useState("");
  const [lines, setLines] = useState<{ productId: string; qty: string; price: string }[]>([
    { productId: "", qty: "1", price: "" },
  ]);
  const [notes, setNotes] = useState("");
  const [confirmNow, setConfirmNow] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setOrders(await distributionApi.listOrders(businessId, { status: statusFilter || undefined }));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت سفارش‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    personsApi
      .listPersons(businessId, { limit: 100 })
      .then((r) => setPersons(r.items ?? []))
      .catch(() => setPersons([]));
    productsApi
      .searchProducts(businessId, { limit: 100 })
      .then((r) => setProducts(r ?? []))
      .catch(() => setProducts([]));
  }, [businessId]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!personId) {
      setError("شخص را انتخاب کنید");
      return;
    }
    const payloadLines = lines
      .filter((l) => l.productId && Number(l.qty) > 0)
      .map((l) => ({
        product_id: Number(l.productId),
        quantity: Number(l.qty),
        ...(l.price.trim() ? { unit_price: Number(l.price) } : {}),
      }));
    if (payloadLines.length === 0) {
      setError("حداقل یک قلم کالا با تعداد معتبر لازم است");
      return;
    }
    setBusy(true);
    try {
      await distributionApi.createOrder(businessId, {
        person_id: Number(personId),
        lines: payloadLines,
        notes: notes.trim() || undefined,
        confirm: confirmNow,
      });
      setShowForm(false);
      setPersonId("");
      setLines([{ productId: "", qty: "1", price: "" }]);
      setNotes("");
      setConfirmNow(false);
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت سفارش"));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm(order: DistributionOrder) {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.confirmOrder(businessId, order.id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تأیید سفارش"));
    } finally {
      setBusy(false);
    }
  }

  async function handleStatus(order: DistributionOrder, status: OrderStatus) {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.setOrderStatus(businessId, order.id, status);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تغییر وضعیت سفارش"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">سفارش‌های ویزیت ({formatNumber(orders.length)})</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
          >
            <option value="">همه وضعیت‌ها</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS[s]}
              </option>
            ))}
          </select>
          <button type="button" className={btnB} onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
            بروزرسانی
          </button>
          <button type="button" className={btnP} onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-3.5 w-3.5" />
            سفارش جدید
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}

        {showForm && (
          <form onSubmit={handleCreate} className="space-y-3 rounded-xl border p-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">شخص *</label>
                <select value={personId} onChange={(e) => setPersonId(e.target.value)} className={inp}>
                  <option value="">انتخاب کنید...</option>
                  {persons.map((p) => (
                    <option key={p.id} value={p.id}>
                      {personLabel(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">توضیحات</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inp} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">اقلام سفارش</span>
                <button
                  type="button"
                  className={btnB}
                  onClick={() =>
                    setLines((prev) => [...prev, { productId: "", qty: "1", price: "" }])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  افزودن قلم
                </button>
              </div>
              {lines.map((ln, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2">
                  <select
                    value={ln.productId}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, productId: e.target.value } : x))
                      )
                    }
                    className={`${inp} col-span-6`}
                  >
                    <option value="">انتخاب کالا...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={ln.qty}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, qty: e.target.value } : x))
                      )
                    }
                    placeholder="تعداد"
                    className={`${inp} col-span-2 font-mono`}
                  />
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={ln.price}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, price: e.target.value } : x))
                      )
                    }
                    placeholder="قیمت واحد (اختیاری)"
                    className={`${inp} col-span-3 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 rounded-lg p-2 text-rose-600 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={confirmNow}
                onChange={(e) => setConfirmNow(e.target.checked)}
              />
              تأیید فوری سفارش پس از ثبت
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className={btnP}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                ثبت سفارش
              </button>
              <button type="button" className={btnB} onClick={() => setShowForm(false)}>
                انصراف
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : orders.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">سفارشی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">شخص</th>
                  <th className="px-2 py-2 font-medium">ویزیتور</th>
                  <th className="px-2 py-2 font-medium">وضعیت</th>
                  <th className="px-2 py-2 font-medium">اقلام</th>
                  <th className="px-2 py-2 font-medium">تخفیف</th>
                  <th className="px-2 py-2 font-medium">مبلغ خالص</th>
                  <th className="px-2 py-2 font-medium">تاریخ</th>
                  <th className="px-2 py-2 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-secondary/40">
                    <td className="px-2 py-2">{o.person_name || `#${o.person_id}`}</td>
                    <td className="px-2 py-2">{o.user_name || `#${o.user_id}`}</td>
                    <td className="px-2 py-2">
                      <select
                        value={o.status}
                        disabled={busy}
                        onChange={(e) => void handleStatus(o, e.target.value as OrderStatus)}
                        className="rounded-lg border bg-background px-2 py-1 text-[11px] outline-none"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {ORDER_STATUS[s]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2">{formatNumber((o.lines ?? []).length)}</td>
                    <td className="px-2 py-2 font-mono">{formatCurrency(o.discount_total)}</td>
                    <td className="px-2 py-2 font-mono font-semibold">
                      {formatCurrency(o.net_total)}
                    </td>
                    <td className="px-2 py-2 font-mono">{fmt(o.created_at)}</td>
                    <td className="px-2 py-2">
                      {o.status === "draft" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleConfirm(o)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2 py-1 text-[11px] text-emerald-700 hover:bg-emerald-500/10 disabled:opacity-40"
                        >
                          <Check className="h-3.5 w-3.5" />
                          تأیید
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ================================================================== */
/* Routes & Territories                                               */
/* ================================================================== */

function RoutesSection({ businessId }: { businessId: number }) {
  const [territories, setTerritories] = useState<Territory[]>([]);
  const [routes, setRoutes] = useState<DistributionRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tCode, setTCode] = useState("");
  const [tName, setTName] = useState("");
  const [rCode, setRCode] = useState("");
  const [rName, setRName] = useState("");
  const [rTerritory, setRTerritory] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, r] = await Promise.all([
        distributionApi.listTerritories(businessId),
        distributionApi.listRoutes(businessId),
      ]);
      setTerritories(t);
      setRoutes(r);
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت مسیرها"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addTerritory(e: React.FormEvent) {
    e.preventDefault();
    if (!tCode.trim() || !tName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await distributionApi.createTerritory(businessId, {
        code: tCode.trim(),
        name: tName.trim(),
      });
      setTCode("");
      setTName("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت منطقه"));
    } finally {
      setBusy(false);
    }
  }

  async function addRoute(e: React.FormEvent) {
    e.preventDefault();
    if (!rCode.trim() || !rName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await distributionApi.createRoute(businessId, {
        code: rCode.trim(),
        name: rName.trim(),
        territory_id: rTerritory ? Number(rTerritory) : undefined,
      });
      setRCode("");
      setRName("");
      setRTerritory("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت مسیر"));
    } finally {
      setBusy(false);
    }
  }

  async function removeTerritory(id: number) {
    if (!window.confirm("این منطقه حذف شود؟")) return;
    setBusy(true);
    try {
      await distributionApi.deleteTerritory(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در حذف منطقه"));
    } finally {
      setBusy(false);
    }
  }

  async function removeRoute(id: number) {
    if (!window.confirm("این مسیر حذف شود؟")) return;
    setBusy(true);
    try {
      await distributionApi.deleteRoute(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در حذف مسیر"));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && <Banner type="error" text={error} />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">مناطق ({formatNumber(territories.length)})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={addTerritory} className="grid grid-cols-12 gap-2">
              <input
                value={tCode}
                onChange={(e) => setTCode(e.target.value)}
                placeholder="کد"
                className={`${inp} col-span-3 font-mono`}
              />
              <input
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="نام منطقه"
                className={`${inp} col-span-6`}
              />
              <button type="submit" disabled={busy} className={`${btnP} col-span-3`}>
                <Plus className="h-3.5 w-3.5" />
                افزودن
              </button>
            </form>
            {territories.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">منطقه‌ای ثبت نشده است.</p>
            ) : (
              <div className="divide-y text-xs">
                {territories.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-2">
                    <div>
                      <span className="font-mono text-muted-foreground">{t.code}</span> —{" "}
                      <span className="font-medium">{t.name}</span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void removeTerritory(t.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">مسیرها ({formatNumber(routes.length)})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={addRoute} className="grid grid-cols-12 gap-2">
              <input
                value={rCode}
                onChange={(e) => setRCode(e.target.value)}
                placeholder="کد"
                className={`${inp} col-span-3 font-mono`}
              />
              <input
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                placeholder="نام مسیر"
                className={`${inp} col-span-5`}
              />
              <select
                value={rTerritory}
                onChange={(e) => setRTerritory(e.target.value)}
                className={`${inp} col-span-4`}
              >
                <option value="">بدون منطقه</option>
                {territories.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={busy} className={`${btnP} col-span-12`}>
                <Plus className="h-3.5 w-3.5" />
                افزودن مسیر
              </button>
            </form>
            {routes.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">مسیری ثبت نشده است.</p>
            ) : (
              <div className="divide-y text-xs">
                {routes.map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-2">
                    <div>
                      <span className="font-mono text-muted-foreground">{r.code}</span> —{" "}
                      <span className="font-medium">{r.name}</span>
                      {r.territory_name && (
                        <span className="mr-2 text-[10px] text-muted-foreground">
                          ({r.territory_name})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void removeRoute(r.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Vans                                                               */
/* ================================================================== */

function VansSection({ businessId }: { businessId: number }) {
  const [vans, setVans] = useState<DistributionVan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [stock, setStock] = useState<VanStock | null>(null);
  const [stockLoading, setStockLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setVans(await distributionApi.listVans(businessId));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت ون‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addVan(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await distributionApi.createVan(businessId, {
        code: code.trim(),
        name: name.trim(),
        plate_number: plate.trim() || undefined,
      });
      setCode("");
      setName("");
      setPlate("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت ون"));
    } finally {
      setBusy(false);
    }
  }

  async function toggleVan(v: DistributionVan) {
    setBusy(true);
    try {
      await distributionApi.updateVan(businessId, v.id, { is_active: !v.is_active });
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تغییر وضعیت ون"));
    } finally {
      setBusy(false);
    }
  }

  async function viewStock(v: DistributionVan) {
    setStockLoading(true);
    setError(null);
    setStock(null);
    try {
      setStock(await distributionApi.getVanStock(businessId, v.id));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت موجودی ون"));
    } finally {
      setStockLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Banner type="error" text={error} />}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">ون‌های توزیع ({formatNumber(vans.length)})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={addVan} className="grid grid-cols-12 gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="کد"
              className={`${inp} col-span-3 font-mono`}
            />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="نام ون"
              className={`${inp} col-span-4`}
            />
            <input
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="شماره پلاک"
              className={`${inp} col-span-3`}
            />
            <button type="submit" disabled={busy} className={`${btnP} col-span-2`}>
              <Plus className="h-3.5 w-3.5" />
              ثبت
            </button>
          </form>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : vans.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">ونی ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-xs">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="px-2 py-2 font-medium">کد</th>
                    <th className="px-2 py-2 font-medium">نام</th>
                    <th className="px-2 py-2 font-medium">پلاک</th>
                    <th className="px-2 py-2 font-medium">راننده</th>
                    <th className="px-2 py-2 font-medium">وضعیت</th>
                    <th className="px-2 py-2 font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {vans.map((v) => (
                    <tr key={v.id}>
                      <td className="px-2 py-2 font-mono">{v.code}</td>
                      <td className="px-2 py-2">{v.name}</td>
                      <td className="px-2 py-2 font-mono">{v.plate_number || "—"}</td>
                      <td className="px-2 py-2">{v.user_name || "—"}</td>
                      <td className="px-2 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] ${
                            v.is_active
                              ? "bg-emerald-500/15 text-emerald-700"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {v.is_active ? "فعال" : "غیرفعال"}
                        </span>
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void viewStock(v)}
                            className="rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary"
                          >
                            موجودی
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleVan(v)}
                            className="rounded-lg border px-2 py-1 text-[11px] hover:bg-secondary"
                          >
                            {v.is_active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {(stockLoading || stock) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              موجودی ون {stock?.plate_number ? `(${stock.plate_number})` : ""}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stockLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : stock && stock.items.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">موجودی خالی است.</p>
            ) : stock ? (
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full text-right text-xs">
                  <thead className="border-b text-muted-foreground">
                    <tr>
                      <th className="px-2 py-2 font-medium">کالا</th>
                      <th className="px-2 py-2 font-medium">کد</th>
                      <th className="px-2 py-2 font-medium">تعداد</th>
                      <th className="px-2 py-2 font-medium">قیمت واحد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {stock.items.map((it) => (
                      <tr key={it.product_id}>
                        <td className="px-2 py-2">{it.product_name}</td>
                        <td className="px-2 py-2 font-mono">{it.code || "—"}</td>
                        <td className="px-2 py-2 font-mono">{formatNumber(it.quantity)}</td>
                        <td className="px-2 py-2 font-mono">{formatCurrency(it.unit_price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* ================================================================== */
/* Delivery trips                                                     */
/* ================================================================== */

function TripsSection({ businessId }: { businessId: number }) {
  const [trips, setTrips] = useState<DeliveryTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tripDate, setTripDate] = useState(todayIso());
  const [filterDate, setFilterDate] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTrips(await distributionApi.listDeliveryTrips(businessId, filterDate || undefined));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت سفرهای تحویل"));
    } finally {
      setLoading(false);
    }
  }, [businessId, filterDate]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addTrip(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await distributionApi.createDeliveryTrip(businessId, {
        trip_date: tripDate || undefined,
        notes: notes.trim() || undefined,
      });
      setNotes("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت سفر"));
    } finally {
      setBusy(false);
    }
  }

  async function startTrip(id: number) {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.startDeliveryTrip(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در شروع سفر"));
    } finally {
      setBusy(false);
    }
  }

  async function completeStop(stopId: number, status: "delivered" | "failed") {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.completeDeliveryStop(businessId, stopId, { status });
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تکمیل توقف"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">سفرهای تحویل ({formatNumber(trips.length)})</CardTitle>
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          className="rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none"
        />
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        <form onSubmit={addTrip} className="grid grid-cols-12 items-center gap-2">
          <input
            type="date"
            value={tripDate}
            onChange={(e) => setTripDate(e.target.value)}
            className={`${inp} col-span-3 font-mono`}
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="توضیحات سفر"
            className={`${inp} col-span-6`}
          />
          <button type="submit" disabled={busy} className={`${btnP} col-span-3`}>
            <Plus className="h-3.5 w-3.5" />
            ثبت سفر
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : trips.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">سفری ثبت نشده است.</p>
        ) : (
          <div className="space-y-3">
            {trips.map((t) => (
              <div key={t.id} className="rounded-xl border p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold">#{t.id}</span>
                    <span className="font-mono">{t.trip_date}</span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px]">
                      {t.status}
                    </span>
                    {t.driver_name && <span className="text-muted-foreground">{t.driver_name}</span>}
                    <span className="text-muted-foreground">
                      توقف‌ها: {formatNumber((t.stops ?? []).length)}
                    </span>
                  </div>
                  {(t.status === "draft" || t.status === "in_progress") && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void startTrip(t.id)}
                      className={btnP}
                    >
                      <Play className="h-3.5 w-3.5" />
                      شروع سفر
                    </button>
                  )}
                </div>
                {t.notes && <p className="mt-1 text-muted-foreground">{t.notes}</p>}
                {(t.stops ?? []).length > 0 && (
                  <div className="mt-2 overflow-x-auto overscroll-x-contain">
                    <table className="w-full text-right text-[11px]">
                      <thead className="border-b text-muted-foreground">
                        <tr>
                          <th className="px-2 py-1 font-medium">شخص</th>
                          <th className="px-2 py-1 font-medium">وضعیت</th>
                          <th className="px-2 py-1 font-medium">مبلغ</th>
                          <th className="px-2 py-1 font-medium">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(t.stops ?? []).map((s) => (
                          <tr key={s.id}>
                            <td className="px-2 py-1">{s.person_name || `#${s.person_id}`}</td>
                            <td className="px-2 py-1">{s.status}</td>
                            <td className="px-2 py-1 font-mono">
                              {s.net_total != null ? formatCurrency(s.net_total) : "—"}
                            </td>
                            <td className="px-2 py-1">
                              {s.status === "pending" && (
                                <div className="flex gap-1">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void completeStop(s.id, "delivered")}
                                    className="rounded-lg border border-emerald-300 px-2 py-0.5 text-[10px] text-emerald-700 hover:bg-emerald-500/10"
                                  >
                                    تحویل شد
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void completeStop(s.id, "failed")}
                                    className="rounded-lg border border-rose-300 px-2 py-0.5 text-[10px] text-rose-700 hover:bg-rose-500/10"
                                  >
                                    ناموفق
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ================================================================== */
/* Visits                                                             */
/* ================================================================== */

function VisitsSection({ businessId }: { businessId: number }) {
  const [visits, setVisits] = useState<DistributionVisit[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await distributionApi.listVisits(businessId, {
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        limit: 100,
      });
      setVisits(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت ویزیت‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">ویزیت‌های میدانی ({formatNumber(total)})</CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border bg-background px-2 py-1.5 font-mono text-xs outline-none"
          />
          <span className="text-xs text-muted-foreground">تا</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border bg-background px-2 py-1.5 font-mono text-xs outline-none"
          />
          <button type="button" className={btnB} onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : visits.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">ویزیتی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">شخص</th>
                  <th className="px-2 py-2 font-medium">وضعیت</th>
                  <th className="px-2 py-2 font-medium">نتیجه</th>
                  <th className="px-2 py-2 font-medium">شروع</th>
                  <th className="px-2 py-2 font-medium">پایان</th>
                  <th className="px-2 py-2 font-medium">مدت (ثانیه)</th>
                  <th className="px-2 py-2 font-medium">سند</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visits.map((v) => (
                  <tr key={v.id}>
                    <td className="px-2 py-2">{v.person_name || `#${v.person_id}`}</td>
                    <td className="px-2 py-2">{v.status}</td>
                    <td className="px-2 py-2">{v.outcome || "—"}</td>
                    <td className="px-2 py-2 font-mono">{fmt(v.started_at)}</td>
                    <td className="px-2 py-2 font-mono">{fmt(v.ended_at)}</td>
                    <td className="px-2 py-2 font-mono">
                      {v.time_in_store_seconds != null
                        ? formatNumber(v.time_in_store_seconds)
                        : "—"}
                    </td>
                    <td className="px-2 py-2 font-mono">{v.document_id ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ================================================================== */
/* Settlements                                                        */
/* ================================================================== */

function SettlementsSection({ businessId }: { businessId: number }) {
  const [items, setItems] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [settlementDate, setSettlementDate] = useState(todayIso());
  const [preview, setPreview] = useState<SettlementPreview | null>(null);
  const [cash, setCash] = useState("");
  const [cheque, setCheque] = useState("");
  const [card, setCard] = useState("");
  const [other, setOther] = useState("");
  const [expenses, setExpenses] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await distributionApi.listSettlements(businessId));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت تسویه‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function loadPreview() {
    setBusy(true);
    setError(null);
    try {
      const p = await distributionApi.previewSettlement(businessId, {
        settlement_date: settlementDate,
      });
      setPreview(p);
      if (p.existing) {
        setCash(String(p.existing.cash_collected ?? ""));
        setCheque(String(p.existing.cheque_collected ?? ""));
        setCard(String(p.existing.card_collected ?? ""));
        setOther(String(p.existing.other_collected ?? ""));
        setExpenses(String(p.existing.expenses ?? ""));
        setNotes(p.existing.notes || "");
      }
    } catch (e) {
      setError(errMsg(e, "خطا در پیش‌نمایش تسویه"));
    } finally {
      setBusy(false);
    }
  }

  async function saveSettlement(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await distributionApi.upsertSettlement(businessId, {
        settlement_date: settlementDate,
        cash_collected: Number(cash) || 0,
        cheque_collected: Number(cheque) || 0,
        card_collected: Number(card) || 0,
        other_collected: Number(other) || 0,
        expenses: Number(expenses) || 0,
      });
      setPreview(null);
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت تسویه"));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(id: number) {
    if (!window.confirm("تأیید تسویه انجام شود؟")) return;
    setBusy(true);
    setError(null);
    try {
      await distributionApi.confirmSettlement(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در تأیید تسویه"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <Banner type="error" text={error} />}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">تسویه روزانه ({formatNumber(items.length)})</CardTitle>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={settlementDate}
              onChange={(e) => setSettlementDate(e.target.value)}
              className="rounded-xl border bg-background px-3 py-2 font-mono text-xs outline-none"
            />
            <button type="button" disabled={busy} onClick={() => void loadPreview()} className={btnP}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              پیش‌نمایش
            </button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {preview && (
            <form onSubmit={saveSettlement} className="space-y-3 rounded-xl border p-3">
              <div className="grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
                <div className="rounded-lg bg-secondary/40 p-2">
                  <p className="text-muted-foreground">فروش مورد انتظار</p>
                  <p className="mt-1 font-mono font-semibold">
                    {formatCurrency(preview.expected_sales)}
                  </p>
                </div>
                <div className="rounded-lg bg-secondary/40 p-2">
                  <p className="text-muted-foreground">تعداد بازدید</p>
                  <p className="mt-1 font-mono font-semibold">
                    {formatNumber(preview.visit_snapshot.length)}
                  </p>
                </div>
                <div className="rounded-lg bg-secondary/40 p-2">
                  <p className="text-muted-foreground">ویزیتور</p>
                  <p className="mt-1 font-semibold">{preview.user_name}</p>
                </div>
                <div className="rounded-lg bg-secondary/40 p-2">
                  <p className="text-muted-foreground">تسویه موجود</p>
                  <p className="mt-1 font-semibold">
                    {preview.existing ? preview.existing.status : "جدید"}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium">نقد</label>
                  <input type="number" value={cash} onChange={(e) => setCash(e.target.value)} className={`${inp} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">چک</label>
                  <input type="number" value={cheque} onChange={(e) => setCheque(e.target.value)} className={`${inp} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">کارت</label>
                  <input type="number" value={card} onChange={(e) => setCard(e.target.value)} className={`${inp} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">سایر</label>
                  <input type="number" value={other} onChange={(e) => setOther(e.target.value)} className={`${inp} font-mono`} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">هزینه‌ها</label>
                  <input type="number" value={expenses} onChange={(e) => setExpenses(e.target.value)} className={`${inp} font-mono`} />
                </div>
              </div>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="توضیحات"
                className={inp}
              />
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className={btnP}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  ثبت / بروزرسانی تسویه
                </button>
                <button type="button" className={btnB} onClick={() => setPreview(null)}>
                  انصراف
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">تسویه‌ای ثبت نشده است.</p>
          ) : (
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full text-right text-xs">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="px-2 py-2 font-medium">تاریخ</th>
                    <th className="px-2 py-2 font-medium">ویزیتور</th>
                    <th className="px-2 py-2 font-medium">وضعیت</th>
                    <th className="px-2 py-2 font-medium">فروش مورد انتظار</th>
                    <th className="px-2 py-2 font-medium">جمع دریافتی</th>
                    <th className="px-2 py-2 font-medium">مغایرت</th>
                    <th className="px-2 py-2 font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((s) => (
                    <tr key={s.id}>
                      <td className="px-2 py-2 font-mono">{s.settlement_date || "—"}</td>
                      <td className="px-2 py-2">{s.user_name || `#${s.user_id}`}</td>
                      <td className="px-2 py-2">{s.status === "confirmed" ? "تأییدشده" : "پیش‌نویس"}</td>
                      <td className="px-2 py-2 font-mono">{formatCurrency(s.expected_sales)}</td>
                      <td className="px-2 py-2 font-mono">{formatCurrency(s.total_collected)}</td>
                      <td className="px-2 py-2 font-mono">{formatCurrency(s.variance)}</td>
                      <td className="px-2 py-2">
                        {s.status !== "confirmed" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void confirm(s.id)}
                            className="rounded-lg border border-emerald-300 px-2 py-1 text-[11px] text-emerald-700 hover:bg-emerald-500/10"
                          >
                            تأیید
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ================================================================== */
/* Return requests                                                    */
/* ================================================================== */

function ReturnsSection({ businessId }: { businessId: number }) {
  const [items, setItems] = useState<ReturnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [persons, setPersons] = useState<PersonRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [personId, setPersonId] = useState("");
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState("1");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await distributionApi.listReturnRequests(businessId, statusFilter || undefined));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت مرجوعی‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    personsApi
      .listPersons(businessId, { limit: 100 })
      .then((r) => setPersons(r.items ?? []))
      .catch(() => setPersons([]));
    productsApi
      .searchProducts(businessId, { limit: 100 })
      .then((r) => setProducts(r ?? []))
      .catch(() => setProducts([]));
  }, [businessId]);

  async function createReturn(e: React.FormEvent) {
    e.preventDefault();
    if (!personId || !productId || Number(qty) <= 0) {
      setError("شخص، کالا و تعداد معتبر الزامی است");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await distributionApi.createReturnRequest(businessId, {
        person_id: Number(personId),
        lines: [
          {
            product_id: Number(productId),
            quantity: Number(qty),
            reason: reason.trim() || undefined,
          },
        ],
      });
      setPersonId("");
      setProductId("");
      setQty("1");
      setReason("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت درخواست مرجوعی"));
    } finally {
      setBusy(false);
    }
  }

  async function resolve(id: number, status: "approved" | "rejected") {
    setBusy(true);
    setError(null);
    try {
      await distributionApi.resolveReturnRequest(businessId, id, { status });
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در بررسی مرجوعی"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">درخواست‌های مرجوعی ({formatNumber(items.length)})</CardTitle>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border bg-background px-3 py-2 text-xs outline-none"
        >
          <option value="">همه</option>
          <option value="pending">در انتظار</option>
          <option value="approved">تأییدشده</option>
          <option value="rejected">ردشده</option>
        </select>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        <form onSubmit={createReturn} className="grid grid-cols-12 gap-2 rounded-xl border p-3">
          <select value={personId} onChange={(e) => setPersonId(e.target.value)} className={`${inp} col-span-4`}>
            <option value="">شخص...</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {personLabel(p)}
              </option>
            ))}
          </select>
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className={`${inp} col-span-4`}>
            <option value="">کالا...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            step="any"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="تعداد"
            className={`${inp} col-span-2 font-mono`}
          />
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="دلیل"
            className={`${inp} col-span-2`}
          />
          <button type="submit" disabled={busy} className={`${btnP} col-span-12`}>
            <Plus className="h-3.5 w-3.5" />
            ثبت درخواست مرجوعی
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">درخواستی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">شخص</th>
                  <th className="px-2 py-2 font-medium">وضعیت</th>
                  <th className="px-2 py-2 font-medium">اقلام</th>
                  <th className="px-2 py-2 font-medium">ثبت‌کننده</th>
                  <th className="px-2 py-2 font-medium">تاریخ</th>
                  <th className="px-2 py-2 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((r) => (
                  <tr key={r.id}>
                    <td className="px-2 py-2">{r.person_name || `#${r.person_id}`}</td>
                    <td className="px-2 py-2">
                      {r.status === "pending"
                        ? "در انتظار"
                        : r.status === "approved"
                          ? "تأییدشده"
                          : "ردشده"}
                    </td>
                    <td className="px-2 py-2">{formatNumber((r.lines ?? []).length)}</td>
                    <td className="px-2 py-2">{r.created_by_user_name || "—"}</td>
                    <td className="px-2 py-2 font-mono">{fmt(r.created_at)}</td>
                    <td className="px-2 py-2">
                      {r.status === "pending" && (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void resolve(r.id, "approved")}
                            className="rounded-lg border border-emerald-300 px-2 py-1 text-[11px] text-emerald-700 hover:bg-emerald-500/10"
                          >
                            تأیید
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void resolve(r.id, "rejected")}
                            className="rounded-lg border border-rose-300 px-2 py-1 text-[11px] text-rose-700 hover:bg-rose-500/10"
                          >
                            رد
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ================================================================== */
/* Promotions                                                         */
/* ================================================================== */

function PromotionsSection({ businessId }: { businessId: number }) {
  const [items, setItems] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(true);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [mechanic, setMechanic] = useState<"percent_off" | "amount_off" | "bxgy" | "foc">("percent_off");
  const [value, setValue] = useState("10");
  const [validFrom, setValidFrom] = useState(todayIso());
  const [validTo, setValidTo] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await distributionApi.listPromotions(businessId, includeInactive));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت تخفیف‌ها"));
    } finally {
      setLoading(false);
    }
  }, [businessId, includeInactive]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addPromo(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setError("کد و نام تخفیف الزامی است");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const config: Record<string, unknown> =
        mechanic === "percent_off"
          ? { percent: Number(value) || 0 }
          : mechanic === "amount_off"
            ? { amount: Number(value) || 0 }
            : {};
      await distributionApi.createPromotion(businessId, {
        code: code.trim(),
        name: name.trim(),
        mechanic,
        config,
        valid_from: validFrom,
        valid_to: validTo || undefined,
      });
      setCode("");
      setName("");
      setValidTo("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت تخفیف"));
    } finally {
      setBusy(false);
    }
  }

  async function removePromo(id: number) {
    if (!window.confirm("این تخفیف حذف شود؟")) return;
    setBusy(true);
    try {
      await distributionApi.deletePromotion(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در حذف تخفیف"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">تخفیف‌های فروش ({formatNumber(items.length)})</CardTitle>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
          />
          نمایش غیرفعال‌ها
        </label>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        <form onSubmit={addPromo} className="grid grid-cols-12 gap-2 rounded-xl border p-3">
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="کد" className={`${inp} col-span-2 font-mono`} />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام" className={`${inp} col-span-4`} />
          <select
            value={mechanic}
            onChange={(e) => setMechanic(e.target.value as typeof mechanic)}
            className={`${inp} col-span-2`}
          >
            <option value="percent_off">درصدی</option>
            <option value="amount_off">مبلغ ثابت</option>
            <option value="bxgy">خرید X دریافت Y</option>
            <option value="foc">رایگان</option>
          </select>
          <input
            type="number"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="مقدار"
            className={`${inp} col-span-2 font-mono`}
          />
          <input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className={`${inp} col-span-1 font-mono`} />
          <input type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} className={`${inp} col-span-1 font-mono`} />
          <button type="submit" disabled={busy} className={`${btnP} col-span-12`}>
            <Plus className="h-3.5 w-3.5" />
            ثبت تخفیف
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">تخفیفی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">کد</th>
                  <th className="px-2 py-2 font-medium">نام</th>
                  <th className="px-2 py-2 font-medium">مکانیزم</th>
                  <th className="px-2 py-2 font-medium">اعتبار</th>
                  <th className="px-2 py-2 font-medium">وضعیت</th>
                  <th className="px-2 py-2 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((p) => (
                  <tr key={p.id}>
                    <td className="px-2 py-2 font-mono">{p.code}</td>
                    <td className="px-2 py-2">{p.name}</td>
                    <td className="px-2 py-2">{p.mechanic}</td>
                    <td className="px-2 py-2 font-mono">
                      {p.valid_from} → {p.valid_to || "∞"}
                    </td>
                    <td className="px-2 py-2">{p.is_active ? "فعال" : "غیرفعال"}</td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void removePromo(p.id)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
  );
}

/* ================================================================== */
/* Targets                                                            */
/* ================================================================== */

function TargetsSection({ businessId }: { businessId: number }) {
  const [items, setItems] = useState<SalesTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [userId, setUserId] = useState("");
  const [periodType, setPeriodType] = useState<"day" | "month">("month");
  const [periodStart, setPeriodStart] = useState(todayIso());
  const [amount, setAmount] = useState("");
  const [metric, setMetric] = useState<"amount" | "visits" | "sku_qty" | "coverage_pct">("amount");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await distributionApi.listTargets(businessId));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت اهداف فروش"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || Number(amount) <= 0) {
      setError("شناسه کاربر و مبلغ هدف الزامی است");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await distributionApi.upsertTarget(businessId, {
        user_id: Number(userId),
        period_type: periodType,
        period_start: periodStart,
        target_amount: Number(amount),
        metric,
        notes: notes.trim() || undefined,
      });
      setUserId("");
      setAmount("");
      setNotes("");
      await load();
    } catch (e2) {
      setError(errMsg(e2, "خطا در ثبت هدف فروش"));
    } finally {
      setBusy(false);
    }
  }

  async function removeTarget(id: number) {
    if (!window.confirm("این هدف حذف شود؟")) return;
    setBusy(true);
    try {
      await distributionApi.deleteTarget(businessId, id);
      await load();
    } catch (e) {
      setError(errMsg(e, "خطا در حذف هدف"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">اهداف فروش ({formatNumber(items.length)})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <Banner type="error" text={error} />}
        <form onSubmit={addTarget} className="grid grid-cols-12 gap-2 rounded-xl border p-3">
          <input
            type="number"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="شناسه کاربر ویزیتور"
            className={`${inp} col-span-2 font-mono`}
          />
          <select
            value={periodType}
            onChange={(e) => setPeriodType(e.target.value as "day" | "month")}
            className={`${inp} col-span-2`}
          >
            <option value="month">ماهانه</option>
            <option value="day">روزانه</option>
          </select>
          <input
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
            className={`${inp} col-span-2 font-mono`}
          />
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="مبلغ هدف"
            className={`${inp} col-span-2 font-mono`}
          />
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as typeof metric)}
            className={`${inp} col-span-2`}
          >
            <option value="amount">مبلغ</option>
            <option value="visits">تعداد ویزیت</option>
            <option value="sku_qty">تعداد کالا</option>
            <option value="coverage_pct">درصد پوشش</option>
          </select>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="توضیحات"
            className={`${inp} col-span-2`}
          />
          <button type="submit" disabled={busy} className={`${btnP} col-span-12`}>
            <Plus className="h-3.5 w-3.5" />
            ثبت هدف
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">هدفی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-right text-xs">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-medium">ویزیتور</th>
                  <th className="px-2 py-2 font-medium">دوره</th>
                  <th className="px-2 py-2 font-medium">شاخص</th>
                  <th className="px-2 py-2 font-medium">هدف</th>
                  <th className="px-2 py-2 font-medium">تحقق</th>
                  <th className="px-2 py-2 font-medium">درصد</th>
                  <th className="px-2 py-2 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((t) => (
                  <tr key={t.id}>
                    <td className="px-2 py-2">{t.user_name || `#${t.user_id}`}</td>
                    <td className="px-2 py-2 font-mono">
                      {t.period_type === "month" ? "ماهانه" : "روزانه"} — {t.period_start}
                    </td>
                    <td className="px-2 py-2">{t.metric}</td>
                    <td className="px-2 py-2 font-mono">{formatCurrency(t.target_amount)}</td>
                    <td className="px-2 py-2 font-mono">
                      {t.actual_amount != null ? formatCurrency(t.actual_amount) : "—"}
                    </td>
                    <td className="px-2 py-2 font-mono">
                      {t.achievement_percent != null ? `${formatNumber(t.achievement_percent)}%` : "—"}
                    </td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void removeTarget(t.id)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
  );
}

/* ================================================================== */
/* Settings                                                           */
/* ================================================================== */

function SettingsSection({ businessId }: { businessId: number }) {
  const [draft, setDraft] = useState<Partial<DistributionSettings>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDraft(await distributionApi.getSettings(businessId));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت تنظیمات"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  function set<K extends keyof DistributionSettings>(key: K, value: DistributionSettings[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setOk(null);
    try {
      const updated = await distributionApi.updateSettings(businessId, draft);
      setDraft(updated);
      setOk("تنظیمات پخش مویرگی ذخیره شد");
    } catch (e2) {
      setError(errMsg(e2, "خطا در ذخیره تنظیمات"));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const boolFields: { key: keyof DistributionSettings; label: string }[] = [
    { key: "shared_routing_catalog", label: "کاتالوگ مسیر مشترک" },
    { key: "require_visit_in_daily_plan", label: "الزام ویزیت در برنامه روزانه" },
    { key: "require_geofence", label: "الزام محدوده جغرافیایی" },
    { key: "enable_van_sales", label: "فروش از ون" },
    { key: "enable_presell", label: "پیش‌فروش" },
    { key: "enable_promotions", label: "تخفیف‌ها" },
    { key: "enable_suggested_order", label: "پیشنهاد سفارش" },
    { key: "auto_apply_promotions", label: "اعمال خودکار تخفیف" },
    { key: "share_live_location", label: "اشتراک موقعیت زنده" },
    { key: "carry_over_missed_visits", label: "انتقال ویزیت‌های جامانده" },
    { key: "require_pod_signature", label: "الزام امضای تحویل" },
    { key: "require_pod_photo", label: "الزام عکس تحویل" },
    { key: "enable_perfect_store", label: "ویترین کامل (Perfect Store)" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">تنظیمات پخش مویرگی</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-4">
          {error && <Banner type="error" text={error} />}
          {ok && <Banner type="success" text={ok} />}

          <div className="flex flex-wrap gap-4">
            {boolFields.map((f) => (
              <label key={f.key} className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(draft[f.key])}
                  onChange={(e) => set(f.key, e.target.checked as DistributionSettings[typeof f.key])}
                />
                {f.label}
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 border-t pt-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">شعاع محدوده (متر)</label>
              <input
                type="number"
                value={draft.geofence_radius_meters ?? 0}
                onChange={(e) => set("geofence_radius_meters", Number(e.target.value))}
                className={`${inp} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">حداکثر تخفیف ویزیتور (درصد)</label>
              <input
                type="number"
                step="any"
                value={draft.visitor_max_discount_percent ?? 0}
                onChange={(e) => set("visitor_max_discount_percent", Number(e.target.value))}
                className={`${inp} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">انبار پیش‌فرض مبدأ</label>
              <input
                type="number"
                value={draft.default_source_warehouse_id ?? ""}
                onChange={(e) =>
                  set(
                    "default_source_warehouse_id",
                    e.target.value ? Number(e.target.value) : null
                  )
                }
                className={`${inp} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">روزهای انتقال ویزیت جامانده</label>
              <input
                type="number"
                value={draft.carry_over_days ?? 7}
                onChange={(e) => set("carry_over_days", Number(e.target.value))}
                className={`${inp} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">هشدار نزدیکی انقضا (روز)</label>
              <input
                type="number"
                value={draft.near_expiry_days ?? 14}
                onChange={(e) => set("near_expiry_days", Number(e.target.value))}
                className={`${inp} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">منبع نقشه</label>
              <select
                value={draft.map_tile_source ?? "osm"}
                onChange={(e) =>
                  set("map_tile_source", e.target.value as DistributionSettings["map_tile_source"])
                }
                className={inp}
              >
                <option value="osm">OpenStreetMap</option>
                <option value="memaps">Memaps</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">برنامه ناوبری</label>
              <select
                value={draft.nav_provider ?? "neshan"}
                onChange={(e) =>
                  set("nav_provider", e.target.value as DistributionSettings["nav_provider"])
                }
                className={inp}
              >
                <option value="neshan">نشان</option>
                <option value="google">گوگل</option>
                <option value="waze">ویز</option>
              </select>
            </div>
          </div>

          <button type="submit" disabled={saving} className={btnP}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            ذخیره تنظیمات
          </button>
        </form>
      </CardContent>
    </Card>
  );
}

/* ================================================================== */
/* Main page                                                          */
/* ================================================================== */

export default function DistributionPage() {
  const businessId = useRequiredBusinessId();
  const [tab, setTab] = useState<TabKey>("orders");
  const [summary, setSummary] = useState<DistributionSummary | null>(null);
  const [report, setReport] = useState<DistributionDashboardReport | null>(null);
  const [fromDate, setFromDate] = useState(daysAgoIso(30));
  const [toDate, setToDate] = useState(todayIso());
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      setSummary(await distributionApi.getSummary(businessId));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت خلاصه پخش مویرگی"));
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  const loadReport = useCallback(async () => {
    if (businessId == null) return;
    if (!fromDate || !toDate || fromDate > toDate) return;
    setReportLoading(true);
    try {
      setReport(await distributionApi.getDashboardReport(businessId, fromDate, toDate));
    } catch (e) {
      setError(errMsg(e, "خطا در دریافت گزارش داشبورد"));
    } finally {
      setReportLoading(false);
    }
  }, [businessId, fromDate, toDate]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const kpis = useMemo(
    () => [
      {
        label: "ویزیت‌های امروز",
        value: summary ? formatNumber(summary.visits_today) : "—",
        icon: Map,
      },
      {
        label: "ویزیت‌های تکمیل‌شده امروز",
        value: summary ? formatNumber(summary.completed_visits_today) : "—",
        icon: Check,
      },
      {
        label: "مسیرهای فعال",
        value: summary ? formatNumber(summary.active_routes) : "—",
        icon: Route,
      },
      {
        label: "مرجوعی‌های در انتظار",
        value: summary ? formatNumber(summary.pending_return_requests) : "—",
        icon: RotateCcw,
      },
    ],
    [summary]
  );

  if (businessId == null) return null;

  return (
    <DashboardShell
      pageTitle="پخش مویرگی و ویزیتوری"
      onRefresh={() => {
        void loadSummary();
        void loadReport();
      }}
      isLoading={loading}
    >
      <div className="space-y-4">
        {error && <Banner type="error" text={error} />}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <Card key={k.label}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground">{k.label}</p>
                    <p className="mt-1 text-xl font-bold">{k.value}</p>
                  </div>
                  <Icon className="h-5 w-5 text-primary" />
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" />
              گزارش عملکرد بازه
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border bg-background px-2 py-1.5 font-mono text-xs outline-none"
              />
              <span className="text-xs text-muted-foreground">تا</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border bg-background px-2 py-1.5 font-mono text-xs outline-none"
              />
              <button type="button" className={btnB} onClick={() => void loadReport()}>
                {reportLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </CardHeader>
          <CardContent>
            {reportLoading && !report ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              </div>
            ) : report ? (
              <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">ویزیت‌ها (تکمیل / کل)</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatNumber(report.visits.completed)} /{" "}
                    {formatNumber(report.visits.total_records)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">نرخ سفارش</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {report.visits.order_rate_percent != null
                      ? `${formatNumber(report.visits.order_rate_percent)}%`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">پوشش مسیر</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {report.visits.coverage_percent != null
                      ? `${formatNumber(report.visits.coverage_percent)}%`
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">فروش لینک‌شده</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatCurrency(report.visits.sales_linked_net_total)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">مرجوعی (در انتظار / تأیید / رد)</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatNumber(report.returns.pending)} / {formatNumber(report.returns.approved)}{" "}
                    / {formatNumber(report.returns.rejected)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">تسویه‌ها (پیش‌نویس / تأییدشده)</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatNumber(report.settlements.draft_count)} /{" "}
                    {formatNumber(report.settlements.confirmed_count)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">جمع وصولی تأییدشده</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatCurrency(report.settlements.confirmed_collected_total)}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary/40 p-3">
                  <p className="text-muted-foreground">مغایرت مطلق تأییدشده</p>
                  <p className="mt-1 font-mono text-base font-bold">
                    {formatCurrency(report.settlements.confirmed_variance_abs_total)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-muted-foreground">
                بازه تاریخ معتبر نیست.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  tab === t.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-secondary"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === "orders" && <OrdersSection businessId={businessId} />}
        {tab === "routes" && <RoutesSection businessId={businessId} />}
        {tab === "vans" && <VansSection businessId={businessId} />}
        {tab === "trips" && <TripsSection businessId={businessId} />}
        {tab === "visits" && <VisitsSection businessId={businessId} />}
        {tab === "settlements" && <SettlementsSection businessId={businessId} />}
        {tab === "returns" && <ReturnsSection businessId={businessId} />}
        {tab === "promotions" && <PromotionsSection businessId={businessId} />}
        {tab === "targets" && <TargetsSection businessId={businessId} />}
        {tab === "settings" && <SettingsSection businessId={businessId} />}
      </div>
    </DashboardShell>
  );
}
