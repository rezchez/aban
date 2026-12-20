"use client";

import { memo } from "react";

import { Activity as ActivityIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Activity } from "@/types/dashboard";

interface RecentActivitiesWidgetProps {
  activities: Activity[];
}

export const RecentActivitiesWidget = memo(function RecentActivitiesWidget({
  activities,
}: RecentActivitiesWidgetProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>آخرین فعالیت‌ها</CardTitle>
      </CardHeader>
      <CardContent>
        {activities.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            هنوز فعالیتی ثبت نشده است.
          </p>
        ) : (
          <div className="space-y-4">
            {activities.map((act) => (
              <div key={act.id} className="flex items-start gap-3">
                <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary">
                  <ActivityIcon className="h-4 w-4" />
                </div>
                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{act.title}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {act.time_ago}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {act.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
});
