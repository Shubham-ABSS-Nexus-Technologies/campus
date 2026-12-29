"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, User } from "lucide-react";
import { Badge } from "@/components/ui/primitives";

interface LookupStudent {
  id: string;
  name: string;
  admissionNumber: string;
  rollNumber: number;
  classLabel: string;
  photoUrl: string | null;
  status: string;
}

export function GlobalStudentSearch({ role }: { role: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LookupStudent[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  // Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close on outside click
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  // Debounced search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/students/lookup?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data.students ?? []);
        }
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  function handleSelect(studentId: string) {
    setOpen(false);
    setQuery("");
    const base = role === "TEACHER" ? "/teacher/students" : "/admin/students";
    router.push(`${base}/${studentId}`);
  }

  return (
    <div ref={containerRef} className="relative hidden sm:block w-64 md:w-80">
      <div className="relative flex items-center">
        <Search className="absolute left-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search student ERP ID, roll, name..."
          className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-14 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-400"
        />
        <kbd className="absolute right-2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
          ⌘K
        </kbd>
      </div>

      {open && query.trim().length > 0 && (
        <div className="absolute left-0 right-0 top-10 z-50 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {loading ? (
            <div className="p-3 text-center text-xs text-slate-500">Searching students...</div>
          ) : results.length > 0 ? (
            results.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => handleSelect(st.id)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {st.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={st.photoUrl}
                      alt={st.name}
                      loading="lazy"
                      decoding="async"
                      className="h-7 w-7 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                      <User className="h-3.5 w-3.5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">{st.name}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {st.admissionNumber} · Roll #{st.rollNumber}
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="shrink-0 text-[10px]">
                  {st.classLabel}
                </Badge>
              </button>
            ))
          ) : (
            <div className="p-3 text-center text-xs text-slate-500">
              No student found for &ldquo;{query}&rdquo;
            </div>
          )}
        </div>
      )}
    </div>
  );
}
