import type { Metadata } from "next";
import { headers } from "next/headers";
import { Vazirmatn } from "next/font/google";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PersianDigitsEnforcer } from "@/components/common/PersianDigitsEnforcer";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazirmatn",
  display: "swap",
});

export const metadata: Metadata = {
  title: "آبان | داشبورد کسب‌وکار",
  description: "پنل مدیریت و حسابداری ابری آبان",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Reading headers forces per-request rendering so Next.js attaches the CSP nonce to inline scripts.
  await headers();
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body className="font-sans min-h-screen bg-background text-foreground">
        <PersianDigitsEnforcer />
        <AuthGuard>{children}</AuthGuard>
      </body>
    </html>
  );
}
