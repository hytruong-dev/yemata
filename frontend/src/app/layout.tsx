import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { AppProviders } from "@/providers/app-providers";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "YÊMATA — Kết nối bàn nhậu văn minh",
  description:
    "Nền tảng kết nối bạn nhậu, ghép bàn, chia tiền Campuchia VietQR và An Toàn Về Nhà.",
  icons: {
    icon: [{ url: "/assets/icons/logo-z.png", type: "image/png" }],
    shortcut: "/favicon.ico",
    apple: "/assets/icons/logo-z.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={cn("dark", "font-sans", geist.variable)}
      suppressHydrationWarning
    >
      <body
        className={`${inter.variable} min-h-screen bg-[#071124] text-[#F8FAFC]`}
        suppressHydrationWarning
      >
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

