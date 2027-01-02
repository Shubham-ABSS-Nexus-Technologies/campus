"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ExternalLink, Mail, MessageCircle } from "lucide-react";
import { ScrollProgressBar } from "./MotionPrimitives";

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
  const [scrolled, setScrolled] = useState(false);
  const [logoSrc, setLogoSrc] = useState("/images/campuscore-logo.svg");

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/public/branding")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.logoUrl) {
          setLogoSrc(data.logoUrl);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <ScrollProgressBar />

      {/* Sticky Frosted-Glass Navbar */}
      <header
        className={`sticky top-0 z-40 border-b transition-all duration-300 ${
          scrolled
            ? "border-slate-200/80 bg-white/80 backdrop-blur-xl shadow-[0_8px_30px_rgba(15,23,42,0.06)]"
            : "border-slate-200/60 bg-white/90 backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="group flex items-center gap-2.5 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoSrc}
              alt="CampusCore Logo"
              width={36}
              height={36}
              decoding="async"
              className="h-9 w-9 rounded-full object-contain bg-white p-0.5 border border-slate-200 shadow-xs transition-transform duration-300 group-hover:scale-105"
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
                  className={`relative py-1 transition-colors ${
                    active ? "text-red-600 font-semibold" : "text-slate-600 hover:text-red-600"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-gradient-to-r from-red-600 to-rose-500" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <a
              href="https://demo.campuscore.website"
              target="_blank"
              rel="noopener noreferrer"
              className="glass-btn-light inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700"
            >
              Live Demo <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <Link
              href="/book-demo"
              className="glass-btn-primary rounded-xl px-4 py-2 text-sm font-semibold text-white"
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
          <div className="md:hidden border-t border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-4 space-y-3 shadow-lg animate-fade-slide-up">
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
                className="glass-btn-light flex items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-semibold text-slate-700"
              >
                Live Demo <ExternalLink className="h-3 w-3" />
              </a>
              <Link
                href="/book-demo"
                onClick={() => setMobileMenuOpen(false)}
                className="glass-btn-primary flex items-center justify-center rounded-xl py-2.5 text-xs font-semibold text-white"
              >
                Book Free Demo
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-950 text-slate-300 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoSrc}
                alt="CampusCore Logo"
                width={28}
                height={28}
                loading="lazy"
                decoding="async"
                className="h-7 w-7 rounded-full object-contain bg-white p-0.5"
              />
              CampusCore
            </div>
            <p className="text-slate-400">White-Label School &amp; College ERP</p>
            <div className="flex flex-col space-y-1">
              <a
                href="mailto:support@campuscore.website"
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white"
              >
                <Mail className="h-3.5 w-3.5 text-red-400" /> support@campuscore.website
              </a>
              <a
                href="mailto:contact@campuscore.website"
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white"
              >
                <Mail className="h-3.5 w-3.5 text-emerald-400" /> contact@campuscore.website
              </a>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-white uppercase tracking-wider text-[11px]">Platform</p>
            <div className="flex flex-col space-y-1.5">
              <Link href="/features" className="hover:text-white transition-colors">Features</Link>
              <Link href="/schools" className="hover:text-white transition-colors">For Schools</Link>
              <Link href="/colleges" className="hover:text-white transition-colors">For Colleges</Link>
              <Link href="/roles" className="hover:text-white transition-colors">7 Role Portals</Link>
              <Link href="/pricing" className="hover:text-white transition-colors">INR Pricing &amp; Calculator</Link>
              <Link href="/about" className="hover:text-white transition-colors">About &amp; Security</Link>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-white uppercase tracking-wider text-[11px]">Quick Access</p>
            <div className="flex flex-col space-y-1.5">
              <Link href="/book-demo" className="hover:text-white transition-colors">Book Free Demo</Link>
              <Link href="/login" className="hover:text-white transition-colors">Find School Portal</Link>
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Live Sandbox
              </a>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-white uppercase tracking-wider text-[11px]">Legal</p>
            <div className="flex flex-col space-y-1.5">
              <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
              <Link href="/refund-policy" className="hover:text-white transition-colors">Refund Policy</Link>
              <Link href="/delete-account" className="hover:text-white transition-colors">Data Deletion</Link>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-slate-800 text-center text-[11px] text-slate-500">
          © {Math.max(2027, new Date().getFullYear())} CampusCore. Made for Indian Schools &amp; Colleges.
        </div>
      </footer>

      {/* Floating Glass WhatsApp Inquiry Button */}
      <a
        href="https://wa.me/917688899205?text=Hi%20CampusCore%20team%2C%20I%20would%20like%20a%20free%20demo%20for%20our%20school."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp Inquiry"
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-600/95 backdrop-blur-md border border-emerald-400/40 px-4 py-3 text-xs sm:text-sm font-semibold text-white shadow-[0_12px_32px_rgba(5,150,105,0.45)] hover:bg-emerald-500 transition-all duration-300 hover:-translate-y-1 hover:scale-105"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-200 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
        </span>
        <MessageCircle className="h-4 w-4" />
        <span className="hidden sm:inline">WhatsApp Demo</span>
      </a>
    </div>
  );
}
