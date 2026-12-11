"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, LogOut, ArrowLeft, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authApi, type UserBusinessItem } from "@/lib/api/auth";
import { buildBusinessPath } from "@/lib/business-route";
import {
  clearAuthSession,
  getAuthToken,
  setSelectedBusiness,
} from "@/lib/auth";

export default function BusinessesPage() {
  const router = useRouter();
  const [businesses, setBusinesses] = useState<UserBusinessItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.replace("/login");
      return;
    }

    authApi
      .getUserBusinesses()
      .then((list) => setBusinesses(list))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "خطا در دریافت کسب‌وکارها")
      )
      .finally(() => setLoading(false));
  }, [router]);

  function handleSelect(b: UserBusinessItem) {
    setSelectedBusiness(b.id, b.name);
    router.push(buildBusinessPath(b.id, "dashboard"));
  }

  function handleLogout() {
    clearAuthSession();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">انتخاب کسب‌وکار</h1>
            <p className="text-xs text-muted-foreground">
              کسب‌وکار مورد نظر خود را برای ورود به داشبورد انتخاب کنید
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" />
            خروج
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : error ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-rose-600">
              {error}
            </CardContent>
          </Card>
        ) : businesses.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              هیچ کسب‌وکاری برای حساب شما ثبت نشده است.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {businesses.map((b) => (
              <Card
                key={b.id}
                onClick={() => handleSelect(b)}
                className="cursor-pointer transition-all hover:border-primary hover:shadow-md"
              >
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{b.name}</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {b.business_type || "کسب‌وکار"}
                      </p>
                    </div>
                  </div>
                  <ArrowLeft className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent className="pt-2 text-xs text-muted-foreground">
                  {b.role ? `نقش: ${b.role}` : "کلیک برای ورود به داشبورد"}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
