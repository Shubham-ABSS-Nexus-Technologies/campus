"use client";

import React, { useState } from "react";
import { Check, CreditCard, Sparkles } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { SAAS_PLANS } from "@/lib/plan-limits";

export function AdminBillingClient({
  currentPlan,
  activeStudents,
  maxStudents,
  expiresAt,
}: {
  currentPlan: string;
  activeStudents: number;
  maxStudents: number;
  expiresAt: string | null;
}) {
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [cycle, setCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [msg, setMsg] = useState("");

  const pct = maxStudents > 0 ? Math.min(100, Math.round((activeStudents / maxStudents) * 100)) : 0;
  const plans = [SAAS_PLANS.STARTER, SAAS_PLANS.PRO, SAAS_PLANS.ENTERPRISE];

  async function handleUpgrade(planCode: string) {
    setBusyPlan(planCode);
    setMsg("");
    try {
      const res = await fetch("/api/admin/billing/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier: planCode, billingCycle: cycle }),
      });
      if (res.ok) {
        setMsg(`Subscription updated to ${planCode} (${cycle}). Refreshing...`);
        window.location.reload();
      } else {
        const d = await res.json().catch(() => ({}));
        setMsg(d.error ?? "Failed to update subscription.");
      }
    } finally {
      setBusyPlan(null);
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Current Subscription &amp; Seat Usage</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="success">{currentPlan}</Badge>
              <Badge variant={expiresAt ? "outline" : "warning"}>
                {expiresAt ? `Valid until ${new Date(expiresAt).toLocaleDateString("en-IN")}` : "TRIAL"}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">Active Student Seats</span>
            <span className="font-bold text-slate-900">
              {activeStudents} / {maxStudents >= 100000 ? "Unlimited" : maxStudents}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${pct >= 90 ? "bg-red-600" : "bg-emerald-600"}`}
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2">
        <Button size="sm" variant={cycle === "MONTHLY" ? "default" : "outline"} onClick={() => setCycle("MONTHLY")}>
          Monthly Billing
        </Button>
        <Button size="sm" variant={cycle === "ANNUAL" ? "default" : "outline"} onClick={() => setCycle("ANNUAL")}>
          Annual Billing (Save 15%)
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((p) => {
          const isCurrent = currentPlan.toUpperCase() === p.code || (currentPlan.toUpperCase() === "GROWTH" && p.code === "PRO");
          const price = cycle === "ANNUAL" ? Math.round(p.priceMonthlyInr * 12 * 0.85) : p.priceMonthlyInr;
          return (
            <Card key={p.code} className={isCurrent ? "border-2 border-red-600" : ""}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-red-600" /> {p.name}
                  </CardTitle>
                  {isCurrent && <Badge variant="success">Current</Badge>}
                </div>
                <p className="text-2xl font-extrabold text-slate-900 mt-2">
                  ₹{price.toLocaleString("en-IN")}
                  <span className="text-xs font-normal text-slate-500">/{cycle === "ANNUAL" ? "yr" : "mo"}</span>
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-xs text-slate-600">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  variant={isCurrent ? "outline" : "default"}
                  disabled={busyPlan !== null}
                  onClick={() => handleUpgrade(p.code)}
                >
                  <CreditCard className="h-4 w-4" />
                  {busyPlan === p.code ? "Processing..." : isCurrent ? "Renew Plan" : `Upgrade to ${p.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
