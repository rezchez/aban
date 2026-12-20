import { Loader2 } from "lucide-react";

export default function BusinessLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-background">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span>در حال بارگذاری اطلاعات کسب‌وکار...</span>
      </div>
    </div>
  );
}
