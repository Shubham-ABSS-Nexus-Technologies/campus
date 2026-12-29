"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import {
  getLastManualToastAt,
  TOP_TOAST_EVENT,
  type TopToastDetail,
  type TopToastType,
} from "@/lib/toast";

interface ToastItem {
  id: number;
  type: TopToastType;
  message: string;
}

const MUTATION_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

const SILENT_API_PREFIXES = [
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/me",
  "/api/auth/switch-role",
  "/api/auth/demo-login",
  "/api/auth/verify-2fa",
  "/api/auth/google",
  "/api/ai",
  "/api/fees/razorpay/create-order",
  "/api/fees/invoices/ensure-month",
  "/api/upload",
  "/api/mobile/",
];

function inferSuccessMessage(pathname: string, method: string): string {
  if (method === "DELETE") {
    if (pathname.includes("/schools")) return "School deleted permanently.";
    if (pathname.includes("/fees")) return "Fee entry deleted.";
    if (pathname.includes("/academics")) return "Academic item deleted.";
    if (pathname.includes("/library")) return "Library record removed.";
    if (pathname.includes("/transport")) return "Transport route removed.";
    if (pathname.includes("/expenses")) return "Expense entry deleted.";
    return "Deleted successfully.";
  }

  if (pathname.startsWith("/api/schools")) return "SaaS school configuration saved.";
  if (pathname.startsWith("/api/school/settings")) return "School settings & branding saved.";
  if (pathname.startsWith("/api/school/import")) return "Bulk student import completed.";
  if (pathname.startsWith("/api/super-admin/settings")) return "Platform settings saved.";
  if (pathname.startsWith("/api/super-admin/branding")) return "Platform branding updated.";
  if (pathname.startsWith("/api/super-admin/account")) return "Super Admin account updated.";
  if (pathname.startsWith("/api/super-admin/sandbox-unlocks")) return "Sandbox access updated.";
  if (pathname.startsWith("/api/admin/billing")) return "Plan & billing updated successfully.";
  if (pathname.startsWith("/api/admin/schools/onboard")) return "New institution onboarded successfully.";
  if (pathname.startsWith("/api/admin/promotion")) return "Student promotion saved.";
  if (pathname.startsWith("/api/admin/api-keys")) return "API key configuration updated.";
  if (pathname.startsWith("/api/admin/backup")) return "Backup operation completed.";
  if (pathname.startsWith("/api/academics")) return "Academic changes saved.";
  if (pathname.startsWith("/api/attendance")) return "Attendance saved successfully.";
  if (pathname.startsWith("/api/exams/marks")) return "Marks saved successfully.";
  if (pathname.startsWith("/api/exams")) return "Exam settings saved.";
  if (pathname.startsWith("/api/fees/pay") || pathname.startsWith("/api/fees/razorpay/verify")) {
    return "Fee payment recorded successfully.";
  }
  if (pathname.startsWith("/api/fees/receipt-template")) return "Bill receipt format saved.";
  if (pathname.startsWith("/api/fees/fines")) return "Fine rule saved.";
  if (pathname.startsWith("/api/fees/reminders")) return "Fee reminders sent.";
  if (pathname.startsWith("/api/fees")) return "Fee settings saved.";
  if (pathname.startsWith("/api/accountant/concessions")) return "Scholarship / concession updated.";
  if (pathname.startsWith("/api/hr/attendance-payroll")) return "Payroll & HR changes saved.";
  if (pathname.startsWith("/api/hr/staff") || pathname.startsWith("/api/parents")) return "Record saved successfully.";
  if (pathname.startsWith("/api/library")) return "Library updated successfully.";
  if (pathname.startsWith("/api/transport")) return "Transport settings saved.";
  if (pathname.startsWith("/api/ops/hostel")) return "Hostel record updated.";
  if (pathname.startsWith("/api/ops/placements")) return "Placement update saved.";
  if (pathname.startsWith("/api/ops/labs")) return "Lab inventory / booking saved.";
  if (pathname.startsWith("/api/ops/front-desk") || pathname.startsWith("/api/ops/infirmary")) {
    return "Entry saved successfully.";
  }
  if (pathname.startsWith("/api/communication") || pathname.startsWith("/api/messages") || pathname.startsWith("/api/ptm")) {
    return "Message / update sent.";
  }
  if (pathname.startsWith("/api/student") || pathname.startsWith("/api/students")) {
    return "Student details updated.";
  }
  if (pathname.startsWith("/api/teacher")) return "Teacher changes saved.";
  if (pathname.startsWith("/api/parent")) return "Parent preferences updated.";
  if (pathname.startsWith("/api/rbac")) return "Role permissions saved.";
  if (pathname.startsWith("/api/profile")) return "Security settings updated.";

  return method === "POST" ? "Saved successfully." : "Changes saved successfully.";
}

export function GlobalTopToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const pendingAutoTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const lastShownRef = useRef<{ key: string; at: number }>({ key: "", at: 0 });

  function dismissToast(id: number) {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }

  function pushToast(type: TopToastType, message: string, durationMs: number) {
    const clean = message.trim();
    if (!clean) return;

    const dedupeKey = `${type}:${clean}`;
    const now = Date.now();
    if (lastShownRef.current.key === dedupeKey && now - lastShownRef.current.at < 1200) {
      return;
    }
    lastShownRef.current = { key: dedupeKey, at: now };

    const id = nextIdRef.current++;
    setToasts((prev) => {
      const next = [...prev, { id, type, message: clean }];
      return next.slice(-3);
    });

    const timer = setTimeout(() => {
      dismissToast(id);
    }, durationMs);
    timersRef.current.set(id, timer);
  }

  useEffect(() => {
    const timers = timersRef.current;
    const pendingAuto = pendingAutoTimersRef.current;

    const handleCustomToast = (evt: Event) => {
      const detail = (evt as CustomEvent<TopToastDetail>).detail;
      if (!detail?.message) return;

      // Cancel any pending generic fetch toast so explicit custom messages take precedence
      pendingAuto.forEach((t) => clearTimeout(t));
      pendingAuto.clear();

      pushToast(
        detail.type ?? "success",
        detail.message,
        detail.durationMs ?? (detail.type === "error" ? 4500 : 4000)
      );
    };

    window.addEventListener(TOP_TOAST_EVENT, handleCustomToast);

    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const rawUrl =
        typeof input === "string"
          ? input
          : input instanceof URL
          ? input.toString()
          : input.url;
      const method = (
        init?.method ||
        (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET") ||
        "GET"
      ).toUpperCase();

      let parsedUrl: URL | null = null;
      try {
        parsedUrl = new URL(rawUrl, window.location.origin);
      } catch {
        parsedUrl = null;
      }

      const isTrackedMutation =
        Boolean(parsedUrl) &&
        parsedUrl!.origin === window.location.origin &&
        parsedUrl!.pathname.startsWith("/api/") &&
        MUTATION_METHODS.has(method) &&
        !SILENT_API_PREFIXES.some((prefix) => parsedUrl!.pathname.startsWith(prefix));

      const response = await originalFetch(input, init);

      if (!isTrackedMutation || !parsedUrl) {
        return response;
      }

      const pathname = parsedUrl.pathname;
      const callCompletedAt = Date.now();

      try {
        const contentType = response.headers.get("content-type") || "";
        let payload: { error?: unknown; message?: unknown } | null = null;
        if (contentType.includes("application/json")) {
          payload = await response.clone().json().catch(() => null);
        }

        const apiError =
          typeof payload?.error === "string" && payload.error.trim() ? payload.error.trim() : null;
        const apiMsg =
          typeof payload?.message === "string" && payload.message.trim()
            ? payload.message.trim()
            : null;

        const timer = setTimeout(() => {
          pendingAuto.delete(timer);
          // Skip if the calling handler already triggered a manual showTopToast right after fetch resolved
          if (getLastManualToastAt() >= callCompletedAt - 50) return;

          if (!response.ok) {
            pushToast(
              "error",
              apiError || apiMsg || `Action failed (HTTP ${response.status}).`,
              4500
            );
          } else {
            pushToast("success", apiMsg || inferSuccessMessage(pathname, method), 4000);
          }
        }, 90);

        pendingAuto.add(timer);
      } catch {
        // Never interfere with caller response handling
      }

      return response;
    };

    return () => {
      window.removeEventListener(TOP_TOAST_EVENT, handleCustomToast);
      window.fetch = originalFetch;
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      pendingAuto.forEach((t) => clearTimeout(t));
      pendingAuto.clear();
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-4 left-1/2 z-[120] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2"
    >
      {toasts.map((item) => {
        const isError = item.type === "error";
        const isInfo = item.type === "info";
        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto animate-toast-slide-down flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl ${
              isError
                ? "border-red-300 bg-red-600 text-white"
                : isInfo
                ? "border-slate-600 bg-slate-900 text-white"
                : "border-emerald-300 bg-emerald-600 text-white"
            }`}
          >
            {isError ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-white" />
            ) : isInfo ? (
              <Info className="h-5 w-5 shrink-0 text-white" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-white" />
            )}
            <span className="flex-1 leading-snug">{item.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismissToast(item.id)}
              className="rounded-lg p-1 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
