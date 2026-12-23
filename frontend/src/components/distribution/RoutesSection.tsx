"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/utils";
import {
  distributionApi,
  type DistributionRoute,
  type Territory,
} from "@/lib/api/distribution";
import { inp, btnP, errMsg, Banner } from "./shared";

export function RoutesSection({ businessId }: { businessId: number }) {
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
