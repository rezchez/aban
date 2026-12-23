"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  distributionApi,
  type DistributionSettings,
} from "@/lib/api/distribution";
import { inp, btnP, errMsg, Banner } from "./shared";

export function SettingsSection({ businessId }: { businessId: number }) {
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
