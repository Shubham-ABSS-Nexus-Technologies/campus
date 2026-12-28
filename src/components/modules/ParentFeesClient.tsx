"use client";

import React, { useState } from "react";
import { CreditCard, Download, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";
import { MonthlyFeeCalendar } from "@/components/fees/MonthlyFeeCalendar";
import { FeeReceiptModal, type ReceiptData, type SchoolBillFormatProps } from "@/components/pdf/FeeReceiptModal";
import type { MonthlyFeeSlot } from "@/lib/fee-schedule";
import { formatCurrencyINR, formatDateShort } from "@/lib/utils";

interface ParentInvoice {
  id: string;
  studentId: string;
  invoiceNumber: string;
  title: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  status: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  items: Array<{ name: string; amount: number }>;
  payments: Array<{
    receiptNumber: string;
    amount: number;
    paymentMethod: string;
    transactionRef: string | null;
    paidAt: string;
  }>;
}

interface ChildScheduleMeta {
  studentId: string;
  studentLabel: string;
  academicYearName: string;
  academicYearStart: string;
  admissionDate: string;
  expectedMonthlyFee: number;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function ParentFeesClient({
  isCollege = false,
  schoolName,
  childSchedules = [],
  billFormat,
  initialInvoices,
}: {
  isCollege?: boolean;
  schoolName: string;
  childSchedules?: ChildScheduleMeta[];
  billFormat?: SchoolBillFormatProps;
  initialInvoices: ParentInvoice[];
}) {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [checkoutInv, setCheckoutInv] = useState<ParentInvoice | null>(null);
  const [paying, setPaying] = useState(false);
  const [busyMonthKey, setBusyMonthKey] = useState<string | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState("");
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const hasRazorpayKey = Boolean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID);

  async function initiatePayment(inv: ParentInvoice) {
    setGatewayNotice("");
    if (!hasRazorpayKey) {
      setCheckoutInv(inv);
      return;
    }

    setPaying(true);
    const orderRes = await fetch("/api/fees/razorpay/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invoiceId: inv.id }),
    });
    const orderData = await orderRes.json();
    setPaying(false);

    if (!orderRes.ok || orderData.mode !== "RAZORPAY") {
      setCheckoutInv(inv);
      return;
    }

    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setGatewayNotice("Unable to load Razorpay checkout. Please try again or pay at the School Fee Counter.");
      return;
    }

    const rzp = new window.Razorpay({
      key: orderData.keyId,
      amount: orderData.amountInPaise,
      currency: orderData.currency,
      name: schoolName,
      description: inv.title,
      order_id: orderData.orderId,
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        const verifyRes = await fetch("/api/fees/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invoiceId: inv.id, ...response }),
        });
        if (verifyRes.ok) {
          window.location.reload();
        }
      },
    });
    rzp.open();
  }

  async function handlePayDueMonth(studentId: string, slot: MonthlyFeeSlot) {
    setGatewayNotice("");
    const existing = slot.matchedInvoices.find(
      (i) => i.status !== "PAID" && i.status !== "WAIVED" && i.totalAmount - i.paidAmount > 0
    );
    if (existing) {
      const target = invoices.find((i) => i.id === existing.id);
      if (target) {
        await initiatePayment(target);
        return;
      }
    }

    setBusyMonthKey(slot.monthKey);
    try {
      const res = await fetch("/api/fees/invoices/ensure-month", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, monthKey: slot.monthKey }),
      });
      const data = await res.json();
      if (!res.ok || !data.invoice) {
        setGatewayNotice(data.error ?? "Unable to prepare monthly fee bill.");
        return;
      }
      const created: ParentInvoice = {
        ...data.invoice,
        payments: [],
      };
      setInvoices((prev) => (prev.some((x) => x.id === created.id) ? prev : [created, ...prev]));
      await initiatePayment(created);
    } finally {
      setBusyMonthKey(null);
    }
  }

  async function handlePayAllDue(studentId: string, cycle: 6 | 12, semesterHalf: 1 | 2) {
    setGatewayNotice("");
    setBusyMonthKey("ALL_DUE");
    try {
      const res = await fetch("/api/fees/invoices/ensure-month", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ALL_DUE",
          studentId,
          billingCycle: cycle === 6 ? "SEMESTER_6" : "MONTHLY_12",
          semesterHalf,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.invoices)) {
        setGatewayNotice(data.error ?? "Could not prepare pending due bills.");
        return;
      }
      const createdList: ParentInvoice[] = data.invoices.map((d: Omit<ParentInvoice, "payments">) => ({
        ...d,
        payments: [],
      }));
      setInvoices((prev) => {
        const map = new Map(prev.map((x) => [x.id, x]));
        for (const m of createdList) {
          if (!map.has(m.id)) map.set(m.id, m);
        }
        return Array.from(map.values());
      });
      if (createdList.length === 1) {
        await initiatePayment(createdList[0]);
      } else if (createdList.length > 1) {
        setGatewayNotice(
          `${createdList.length} pending due invoice(s) are listed below. Click Pay Online on any invoice to proceed.`
        );
      }
    } finally {
      setBusyMonthKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {gatewayNotice && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          {gatewayNotice}
        </div>
      )}

      {childSchedules.map((child) => {
        const childInvoices = invoices.filter((inv) => inv.studentId === child.studentId);
        return (
          <MonthlyFeeCalendar
            key={child.studentId}
            isCollege={isCollege}
            studentLabel={child.studentLabel}
            academicYearName={child.academicYearName}
            academicYearStart={child.academicYearStart}
            admissionDate={child.admissionDate}
            expectedMonthlyFee={child.expectedMonthlyFee}
            invoices={childInvoices.map((i) => ({
              id: i.id,
              invoiceNumber: i.invoiceNumber,
              title: i.title,
              dueDate: i.dueDate,
              totalAmount: i.totalAmount,
              paidAmount: i.paidAmount,
              status: i.status,
            }))}
            mode="PARENT"
            busyMonthKey={busyMonthKey}
            onPayMonth={(slot) => handlePayDueMonth(child.studentId, slot)}
            onPayAllDue={(cycle, half) => handlePayAllDue(child.studentId, cycle, half)}
          />
        );
      })}

      <div>
        <h2 className="text-lg font-bold text-slate-900 mb-3">All Issued Invoices &amp; Paid Receipts</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {invoices.map((inv) => {
            const balance = Math.max(inv.totalAmount - inv.paidAmount, 0);
            return (
              <Card key={inv.id}>
                <CardHeader>
                  <div>
                    <CardTitle>{inv.title}</CardTitle>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {inv.studentName} ({inv.className}) · Due {formatDateShort(inv.dueDate)}
                    </p>
                  </div>
                  <Badge variant={inv.status === "PAID" ? "success" : "warning"}>{inv.status}</Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between text-sm bg-slate-50 rounded-lg p-3">
                    <div>
                      <p className="text-xs text-slate-500">Total Fee</p>
                      <p className="font-bold text-slate-900">{formatCurrencyINR(inv.totalAmount)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Balance Due</p>
                      <p className="font-bold text-red-600">{formatCurrencyINR(balance)}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {balance > 0 && inv.status !== "WAIVED" && (
                      <Button size="sm" disabled={paying} onClick={() => initiatePayment(inv)}>
                        <CreditCard className="h-4 w-4" /> Pay {formatCurrencyINR(balance)} Online
                      </Button>
                    )}
                    {inv.payments.length > 0 && inv.paidAmount > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setReceipt({
                            schoolName,
                            receiptNumber: inv.payments[0].receiptNumber,
                            invoiceNumber: inv.invoiceNumber,
                            title: inv.title,
                            studentName: inv.studentName,
                            admissionNumber: inv.admissionNumber,
                            className: inv.className,
                            paidAt: inv.payments[0].paidAt,
                            paymentMethod: inv.payments[0].paymentMethod,
                            transactionRef: inv.payments[0].transactionRef,
                            amount: inv.payments[0].amount,
                            items: inv.items,
                            billFormat,
                          })
                        }
                      >
                        <Download className="h-4 w-4" /> Download Paid Receipt
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Payment Gateway Pending Notice Modal */}
      {checkoutInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">Pay Due Fee</h3>
                <Badge variant="outline">Invoice #{checkoutInv.invoiceNumber}</Badge>
              </div>
              <button onClick={() => setCheckoutInv(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm space-y-1.5">
              <p className="font-semibold text-amber-900">{checkoutInv.title}</p>
              <p className="text-xs text-amber-800">
                Amount Due: <strong>{formatCurrencyINR(checkoutInv.totalAmount - checkoutInv.paidAmount)}</strong>
              </p>
              <p className="text-xs text-amber-700 pt-1">
                Razorpay online checkout keys are not configured for this school yet. Please deposit this fee via Cash, Cheque, or Counter UPI (quoting Invoice #{checkoutInv.invoiceNumber}) at the School Fee Desk to receive your official printed receipt.
              </p>
            </div>
            <Button type="button" className="w-full" onClick={() => setCheckoutInv(null)}>
              Close
            </Button>
          </div>
        </div>
      )}

      {receipt && <FeeReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
