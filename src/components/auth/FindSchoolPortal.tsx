"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { School, ArrowRight, Search, ShieldCheck, MapPin } from "lucide-react";
import { Button, Card, CardContent, Input } from "@/components/ui/primitives";
import { buildSubdomainUrl, getAdminSubdomain, isReservedSubdomain } from "@/lib/host";

interface SchoolMatch {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  board: string;
}

export function FindSchoolPortal({ currentHost }: { currentHost: string | null }) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<SchoolMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  const adminUrl = buildSubdomainUrl(getAdminSubdomain(), "/login", currentHost);

  const showDemoHint =
    process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true" ||
    (process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN !== "false" &&
      process.env.NODE_ENV !== "production");

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setMatches([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await fetch(`/api/schools/lookup?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setMatches(data.schools ?? []);
        }
      } catch {
        // Ignore transient typing errors
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  function goToSchoolLogin(slug: string) {
    window.location.href = buildSubdomainUrl(slug, "/login", currentHost);
  }

  async function handleContinue(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const trimmed = query.trim();

    if (trimmed.length < 2) {
      setError("Please enter your school name or school code (e.g. Sunrise Public School or sunrise).");
      return;
    }

    const slugCandidate = trimmed.toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (isReservedSubdomain(slugCandidate) && !trimmed.includes(" ")) {
      setError(`"${slugCandidate}" is a reserved system subdomain. Enter your school name or code.`);
      return;
    }

    try {
      setSearching(true);
      const res = await fetch(`/api/schools/lookup?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      const found: SchoolMatch[] = data.schools ?? [];
      setMatches(found);

      if (found.length === 0) {
        setError(`No active school found matching "${trimmed}". Check the spelling or school code.`);
        return;
      }

      const exact = found.find(
        (s) =>
          s.slug.toLowerCase() === trimmed.toLowerCase() ||
          s.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (exact) {
        goToSchoolLogin(exact.slug);
        return;
      }

      if (found.length === 1) {
        goToSchoolLogin(found[0].slug);
        return;
      }

      setError("Multiple schools matched. Please select your school below.");
    } catch {
      setError("Could not search schools right now. Please try again.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center text-white">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 shadow-lg">
            <School className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Find Your School Portal</h1>
          <p className="mt-1 text-sm text-slate-300">
            Enter your school name or portal code to jump straight to your school&apos;s login page.
          </p>
        </div>

        <Card className="border-slate-800 bg-white/95 backdrop-blur">
          <CardContent className="p-6 space-y-5">
            <form onSubmit={handleContinue} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  School Name or Code
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    type="text"
                    required
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setError("");
                    }}
                    placeholder="e.g. Sunrise Public School or sunrise"
                    className="pl-9"
                  />
                </div>
              </div>

              {matches.length > 0 && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
                  <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Matching Schools — Click to open login
                  </p>
                  {matches.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goToSchoolLogin(s.slug)}
                      className="w-full flex items-center justify-between rounded-md bg-white border border-slate-200 px-3 py-2 text-left hover:border-blue-400 hover:bg-blue-50 transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{s.name}</div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500">
                          <span>{s.board}</span>
                          {s.city && (
                            <span className="inline-flex items-center gap-0.5">
                              <MapPin className="h-3 w-3" /> {s.city}
                            </span>
                          )}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-blue-600 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={searching}>
                {searching ? "Searching..." : "Continue to School Login"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            {showDemoHint && (
              <div className="border-t border-slate-200 pt-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Demo School Quick Jump
                </p>
                <button
                  type="button"
                  onClick={() => goToSchoolLogin("sunrise")}
                  className="w-full rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                >
                  Open Sunrise Public School Portal (sunrise)
                </button>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <Link href="/" className="hover:text-blue-600">
                ← Back to Home
              </Link>
              <a
                href={adminUrl}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-600"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Platform Admin
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
