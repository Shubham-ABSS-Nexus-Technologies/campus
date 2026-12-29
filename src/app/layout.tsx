import type { Metadata, Viewport } from "next";
import { GlobalTopToast } from "@/components/ui/GlobalTopToast";
import "./globals.css";

export const metadata: Metadata = {
  title: "CampusCore — Multi-Tenant K-12 School ERP & AI Platform",
  description: "Modern K-12 School ERP for Nursery to Class 12 institutions.",
  icons: {
    icon: "/images/campuscore-logo.svg",
    apple: "/images/campuscore-logo.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "CampusCore",
  },
};

export const viewport: Viewport = {
  themeColor: "#ca112a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <GlobalTopToast />
        {children}
      </body>
    </html>
  );
}
