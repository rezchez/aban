import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import { AuthGuard } from "@/components/auth/AuthGuard";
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body className="font-sans min-h-screen bg-background text-foreground">
        <AuthGuard>{children}</AuthGuard>
      </body>
    </html>
  );
}
