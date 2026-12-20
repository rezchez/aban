import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 text-center shadow-sm">
        <p className="mb-2 text-4xl font-bold text-primary">404</p>
        <h1 className="mb-2 text-base font-semibold text-foreground">
          صفحه مورد نظر یافت نشد
        </h1>
        <p className="mb-5 text-xs leading-6 text-muted-foreground">
          ممکن است آدرس تغییر کرده یا این صفحه حذف شده باشد.
        </p>
        <Link
          href="/businesses"
          className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
        >
          بازگشت به لیست کسب‌وکارها
        </Link>
      </div>
    </div>
  );
}
