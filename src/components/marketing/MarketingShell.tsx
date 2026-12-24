"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ExternalLink, Mail, MessageCircle } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/features", label: "Features" },
  { href: "/roles", label: "Role Portals" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About & Security" },
];

export function MarketingShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/campuscore-logo.jpg"
              alt="CampusCore Logo"
              className="h-9 w-9 rounded-lg object-contain bg-white p-0.5 border border-slate-200 shadow-xs"
            />
            <span className="text-lg font-bold tracking-tight text-slate-900">CampusCore</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`transition-colors ${
                    active ? "text-red-600 font-semibold" : "text-slate-600 hover:text-red-600"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <a
              href="https://demo.campuscore.website"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Live Demo <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <Link
              href="/book-demo"
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 shadow-xs"
            >
              Book Free Demo
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="md:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Hamburger Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 shadow-lg">
            <div className="flex flex-col space-y-2.5 text-sm font-medium">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`py-1 ${
                      active ? "text-red-600 font-semibold" : "text-slate-700 hover:text-red-600"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 py-2.5 text-xs font-semibold text-slate-700"
              >
                Live Demo <ExternalLink className="h-3 w-3" />
              </a>
              <Link
                href="/book-demo"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center rounded-lg bg-red-600 py-2.5 text-xs font-semibold text-white"
              >
                Book Free Demo
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-950 text-slate-300 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/campuscore-logo.jpg"
                alt="CampusCore Logo"
                className="h-7 w-7 rounded-md object-contain bg-white p-0.5"
              />
              CampusCore
            </div>
            <p className="text-slate-400">Operated by ABS Nexus Technologies</p>
            <a
              href="mailto:support@campuscore.website"
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white"
            >
              <Mail className="h-3.5 w-3.5 text-red-400" /> support@campuscore.website
            </a>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-white uppercase tracking-wider text-[11px]">Platform</p>
            <div className="flex flex-col space-y-1.5">
              <Link href="/features" className="hover:text-white">Features</Link>
              <Link href="/roles" className="hover:text-white">7 Role Portals</Link>
              <Link href="/pricing" className="hover:text-white">INR Pricing &amp; Calculator</Link>
              <Link href="/about" className="hover:text-white">About &amp; Security</Link>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-white uppercase tracking-wider text-[11px]">Quick Access</p>
            <div className="flex flex-col space-y-1.5">
              <Link href="/book-demo" className="hover:text-white">Book Free Demo</Link>
              <Link href="/login" className="hover:text-white">Find School Portal</Link>
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                Live Sandbox
              </a>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-white uppercase tracking-wider text-[11px]">Legal</p>
            <div className="flex flex-col space-y-1.5">
              <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-white">Terms of Service</Link>
              <Link href="/refund-policy" className="hover:text-white">Refund Policy</Link>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-slate-800 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} ABS Nexus Technologies. Made for Indian Schools &amp; Colleges.
        </div>
      </footer>

      {/* Floating WhatsApp Inquiry Button */}
      <a
        href="https://wa.me/919999999999?text=Hi%20CampusCore%20team%2C%20I%20would%20like%20a%20free%20demo%20for%20our%20school."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp Inquiry"
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-xs sm:text-sm font-semibold text-white shadow-xl hover:bg-emerald-700 transition-transform hover:scale-105"
      >
        <MessageCircle className="h-4 w-4" />
        <span className="hidden sm:inline">WhatsApp Demo</span>
      </a>
    </div>
  );
}
