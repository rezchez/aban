"use client";

import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

interface ModulePlaceholderPageProps {
  title: string;
  description: string;
  icon: ReactNode;
  action?: ReactNode;
}

export function ModulePlaceholderPage({
  title,
  description,
  icon,
  action,
}: ModulePlaceholderPageProps) {
  return (
    <DashboardShell title={title}>
      <div className="space-y-4">
        {action && <div className="flex justify-end">{action}</div>}
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            {icon}
          </div>
          <h2 className="text-base font-bold text-slate-800">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
      </div>
    </DashboardShell>
  );
}
