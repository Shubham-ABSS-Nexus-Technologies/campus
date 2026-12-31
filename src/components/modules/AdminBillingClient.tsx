"use client";

import React, { useState } from "react";
import { Check, CreditCard, Printer, Receipt, ShieldCheck, Sparkles, X } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { ModalPortal } from "@/components/ui/ScreenModal";
import {
  calculateSubscriptionAmount,
  COLLEGE_PLAN_MATRIX,
  normalizeTierKey,
  SCHOOL_PLAN_MATRIX,
} from "@/lib/plan-config";
import { formatCurrencyINR } from "@/lib/utils";

interface BillingHistoryRow {
  id: string;
  invoiceRef: string;
  planTier: string;
  billingCycle: string;
  totalPayable: number;
  paymentRef: string;
  createdAt: string;
}

export function AdminBillingClient({
  schoolName,
  schoolEmail,
  schoolPhone,
  institutionType = "SCHOOL",
  currentPlan,
  activeStudents,
  maxStudents,
  expiresAt,
  history,
}: {
  schoolName: string;
  schoolEmail: string;
  schoolPhone: string;
  institutionType?: "SCHOOL" | "COLLEGE";
  currentPlan: string;
  activeStudents: number;
  maxStudents: number;
  expiresAt: string | null;
  history: BillingHistoryRow[];
}) {
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [cycle, setCycle] = useState<"MONTHLY" | "ANNUAL">("ANNUAL");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    planCode: string;
    planName: string;
    baseAmount: number;
    gstAmount: number;
    totalPayable: number;
  } | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [printInvoice, setPrintInvoice] = useState<BillingHistoryRow | null>(null);

  const pct = maxStudents > 0 ? Math.min(100, Math.round((activeStudents / maxStudents) * 100)) : 0;
  const matrix = institutionType === "COLLEGE" ? COLLEGE_PLAN_MATRIX : SCHOOL_PLAN_MATRIX;
  const plans = [matrix.STARTER, matrix.GROWTH, matrix.ENTERPRISE];

  async function initiateUpgrade(planCode: string, planName: string) {
    setBusyPlan(planCode);
    setMsg(null);
    setTermsAccepted(false);
    try {
      const res = await fetch("/api/admin/billing/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CREATE_ORDER", planTier: planCode, billingCycle: cycle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Could not start subscription checkout." });
        return;
      }

      if (data.mode === "RAZORPAY" && typeof window !== "undefined" && (window as unknown as { Razorpay?: unknown }).Razorpay) {
        const Rzp = (window as unknown as { Razorpay: new (opts: Record<string, unknown>) => { open: () => void } }).Razorpay;
        const rzp = new Rzp({
          key: data.keyId,
          amount: data.amountInPaise,
          currency: "INR",
          name: "CampusCore",
          description: `${planName} (${cycle}) Subscription`,
          order_id: data.orderId,
          prefill: { name: schoolName, email: schoolEmail, contact: schoolPhone },
          handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            await completeUpgrade(planCode, {
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
          },
        });
        rzp.open();
        return;
      }

      setConfirmModal({
        planCode,
        planName,
        baseAmount: data.baseAmount,
        gstAmount: data.gstAmount,
        totalPayable: data.totalPayable,
      });
    } finally {
      setBusyPlan(null);
    }
  }

  async function completeUpgrade(
    planCode: string,
    rzpData?: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }
  ) {
    setBusyPlan(planCode);
    try {
      const res = await fetch("/api/admin/billing/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CONFIRM_UPGRADE",
          planTier: planCode,
          billingCycle: cycle,
          confirmed: true,
          ...rzpData,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Activation failed." });
        return;
      }
      setConfirmModal(null);
      setMsg({ ok: true, text: `Activated ${planCode} (${cycle}). Invoice #${data.invoiceRef} generated.` });
      window.location.reload();
    } finally {
      setBusyPlan(null);
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${
            msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Current Seat Usage */}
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

      {/* Billing Cycle */}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={cycle === "ANNUAL" ? "default" : "outline"} onClick={() => setCycle("ANNUAL")}>
          Annual Billing (Per-Student Best Rate)
        </Button>
        <Button size="sm" variant={cycle === "MONTHLY" ? "default" : "outline"} onClick={() => setCycle("MONTHLY")}>
          Monthly Billing
        </Button>
      </div>

      {/* Plan Cards */}
      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((p) => {
          const isCurrent = normalizeTierKey(currentPlan) === normalizeTierKey(p.dbPlanCode);
          const est = calculateSubscriptionAmount({
            planCode: p.dbPlanCode,
            institutionType,
            activeStudents,
            billingCycle: cycle,
          });
          return (
            <Card key={p.dbPlanCode} className={isCurrent ? "border-2 border-red-600" : ""}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-red-600" /> {p.name}
                  </CardTitle>
                  {isCurrent && <Badge variant="success">Current</Badge>}
                </div>
                <p className="text-2xl font-extrabold text-slate-900 mt-2">
                  ₹{est.baseAmount.toLocaleString("en-IN")}
                  <span className="text-xs font-normal text-slate-500">
                    /{cycle === "ANNUAL" ? "yr" : "mo"} + 18% GST
                  </span>
                </p>
                <p className="text-[11px] text-slate-500">
                  ₹{cycle === "ANNUAL" ? p.annualPerStudent : p.monthlyPerStudent}/student ({est.billableStudents} active · Min ₹{p.minAnnualInr.toLocaleString("en-IN")}/yr)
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
                  onClick={() => initiateUpgrade(p.dbPlanCode, p.name)}
                >
                  <CreditCard className="h-4 w-4" />
                  {busyPlan === p.code ? "Preparing..." : isCurrent ? "Renew Plan" : `Upgrade to ${p.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Confirmation & GST Modal */}
      {confirmModal && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-red-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Confirm Plan Activation: {confirmModal.planName}
                </h3>
              </div>
              <button type="button" onClick={() => setConfirmModal(null)} className="text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Billing Cycle</span>
                <span className="font-semibold">{cycle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Base Plan Fee</span>
                <span>{formatCurrencyINR(confirmModal.baseAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">GST (18%)</span>
                <span>{formatCurrencyINR(confirmModal.gstAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
                <span>Total Invoice Value</span>
                <span>{formatCurrencyINR(confirmModal.totalPayable)}</span>
              </div>
            </div>
            <label className="flex items-start gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5"
              />
              I authorize activating the {confirmModal.planName} ({cycle}) subscription for {schoolName} and recording a tax invoice entry.
            </label>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                disabled={!termsAccepted || busyPlan !== null}
                onClick={() => completeUpgrade(confirmModal.planCode)}
              >
                {busyPlan ? "Activating..." : "Confirm & Activate Plan"}
              </Button>
              <Button variant="outline" onClick={() => setConfirmModal(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Printable Subscription Tax Invoice Modal */}
      {printInvoice && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 overflow-y-auto print:bg-white print:p-0">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="text-xs font-bold uppercase text-red-600">CampusCore Tax Invoice</p>
                <h3 className="text-lg font-extrabold text-slate-900">{printInvoice.invoiceRef}</h3>
              </div>
              <button type="button" onClick={() => setPrintInvoice(null)} className="text-slate-400 print:hidden">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Billed To</span>
                <span className="font-semibold text-slate-900">{schoolName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Plan &amp; Cycle</span>
                <span>
                  {printInvoice.planTier} ({printInvoice.billingCycle})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Ref</span>
                <span className="font-mono text-xs">{printInvoice.paymentRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span>{new Date(printInvoice.createdAt).toLocaleDateString("en-IN")}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total (Incl. 18% GST)</span>
                <span>{formatCurrencyINR(printInvoice.totalPayable)}</span>
              </div>
            </div>
            <div className="flex gap-2 print:hidden">
              <Button className="flex-1" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print Invoice
              </Button>
              <Button variant="outline" onClick={() => setPrintInvoice(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Subscription Invoice History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-4 w-4 text-indigo-600" /> Subscription Invoice History ({history.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {history.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">No subscription upgrades recorded yet.</p>
          ) : (
            history.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {h.invoiceRef} · {h.planTier} ({h.billingCycle})
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(h.createdAt).toLocaleString("en-IN")} · Ref: {h.paymentRef}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">
                    {h.totalPayable > 0 ? formatCurrencyINR(h.totalPayable) : "Active"}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setPrintInvoice(h)}>
                    <Printer className="h-3.5 w-3.5" /> Invoice
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
