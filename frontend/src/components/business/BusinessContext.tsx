"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  dashboardApi,
  type BusinessInfoWithPermissions,
} from "@/lib/api/dashboard";
import { ApiError } from "@/lib/api/client";
import {
  FISCAL_YEAR_ID_KEY,
  hasClientSession,
  setSelectedBusiness,
} from "@/lib/auth";
import type { FiscalYear } from "@/types/dashboard";

interface BusinessContextValue {
  businessId: number;
  businessName: string;
  isOwner: boolean;
  permissions: Record<string, Record<string, boolean> | boolean>;
  fiscalYears: FiscalYear[];
  selectedFiscalYearId: number | null;
  setSelectedFiscalYearId: (id: number) => void;
  canReadSection: (section: string) => boolean;
  canAddSection: (section: string) => boolean;
  canDeleteSection: (section: string) => boolean;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

export function BusinessProvider({
  businessId,
  children,
}: {
  businessId: number;
  children: ReactNode;
}) {
  const router = useRouter();
  const [info, setInfo] = useState<BusinessInfoWithPermissions | null>(null);
  const [fiscalYears, setFiscalYears] = useState<FiscalYear[]>([]);
  const [selectedFiscalYearId, setSelectedFiscalYearIdState] = useState<
    number | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hasClientSession()) {
      router.replace("/login");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [permInfo, fyList] = await Promise.all([
        dashboardApi.getBusinessInfoWithPermissions(businessId),
        dashboardApi.listFiscalYears(businessId).catch(() => [] as FiscalYear[]),
      ]);

      setInfo(permInfo);
      setSelectedBusiness(businessId, permInfo.business_info.name);
      setFiscalYears(fyList);

      const savedFy =
        typeof window !== "undefined"
          ? Number(localStorage.getItem(FISCAL_YEAR_ID_KEY))
          : NaN;
      const validSaved = fyList.find((f) => f.id === savedFy);
      const currentFy = fyList.find((f) => f.is_current) ?? fyList[0];
      const nextFyId = validSaved?.id ?? currentFy?.id ?? null;
      setSelectedFiscalYearIdState(nextFyId);
      if (nextFyId != null && typeof window !== "undefined") {
        localStorage.setItem(FISCAL_YEAR_ID_KEY, String(nextFyId));
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setError(
        err instanceof Error ? err.message : "خطا در بارگذاری اطلاعات کسب‌وکار"
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const setSelectedFiscalYearId = useCallback((id: number) => {
    setSelectedFiscalYearIdState(id);
    if (typeof window !== "undefined") {
      localStorage.setItem(FISCAL_YEAR_ID_KEY, String(id));
    }
  }, []);

  const canReadSection = useCallback(
    (section: string): boolean => {
      if (!info) return false;
      if (info.is_owner) return true;
      const perms = info.user_permissions?.[section];
      if (!perms) return false;
      if (typeof perms === "boolean") return perms;
      return Boolean(perms.view || perms.read || perms.join || perms.all);
    },
    [info]
  );

  const canAddSection = useCallback(
    (section: string): boolean => {
      if (!info) return false;
      if (info.is_owner) return true;
      const perms = info.user_permissions?.[section];
      if (!perms) return false;
      if (typeof perms === "boolean") return perms;
      return Boolean(perms.add || perms.write || perms.create || perms.all);
    },
    [info]
  );

  const canDeleteSection = useCallback(
    (section: string): boolean => {
      if (!info) return false;
      if (info.is_owner) return true;
      const perms = info.user_permissions?.[section];
      if (!perms) return false;
      if (typeof perms === "boolean") return perms;
      return Boolean(perms.delete || perms.remove || perms.all);
    },
    [info]
  );

  const contextValue = useMemo<BusinessContextValue>(
    () => ({
      businessId,
      businessName: info?.business_info.name || `کسب‌وکار #${businessId}`,
      isOwner: info?.is_owner ?? false,
      permissions: info?.user_permissions ?? {},
      fiscalYears,
      selectedFiscalYearId,
      setSelectedFiscalYearId,
      canReadSection,
      canAddSection,
      canDeleteSection,
      loading,
      error,
      reload: load,
    }),
    [
      businessId,
      info,
      fiscalYears,
      selectedFiscalYearId,
      setSelectedFiscalYearId,
      canReadSection,
      canAddSection,
      canDeleteSection,
      loading,
      error,
      load,
    ]
  );

  return (
    <BusinessContext.Provider value={contextValue}>
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const ctx = useContext(BusinessContext);
  if (!ctx) {
    throw new Error("useBusiness must be used within BusinessProvider");
  }
  return ctx;
}

export function useOptionalBusiness() {
  return useContext(BusinessContext);
}
