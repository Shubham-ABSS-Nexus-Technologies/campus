"use client";

import React, { useState } from "react";
import { CreditCard, Smartphone, Download, CheckCircle2, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge, Input } from "@/components/ui/primitives";
import { FeeReceiptModal, ReceiptData } from "@/components/pdf/FeeReceiptModal";
import { formatCurrencyINR, formatDateShort } from "@/lib/utils";

interface ParentInvoice {
  id: string;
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
  schoolName,
  initialInvoices,
}: {
  schoolName: string;
  initialInvoices: ParentInvoice[];
}) {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [checkoutInv, setCheckoutInv] = useState<ParentInvoice | null>(null);
  const [method, setMethod] = useState<"UPI" | "CARD">("UPI");
  const [upiId, setUpiId] = useState("anil.kapoor@oksbi");
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const hasRazorpayKey = Boolean(process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID);

  async function initiatePayment(inv: ParentInvoice) {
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
      setCheckoutInv(inv);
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

  async function handleMockPay(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutInv) return;
    setPaying(true);
    const balance = Math.max(checkoutInv.totalAmount - checkoutInv.paidAmount, 0);

    const res = await fetch("/api/fees/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: checkoutInv.id,
        amount: balance,
        paymentMethod: method,
        transactionRef: `${method}-${Date.now().toString().slice(-6)}`,
      }),
    });

    const data = await res.json();
    setPaying(false);
    if (res.ok && data.payment) {
      const updatedPayment = {
        receiptNumber: data.payment.receiptNumber,
        amount: Number(data.payment.amount),
        paymentMethod: data.payment.paymentMethod,
        transactionRef: data.payment.transactionRef,
        paidAt: data.payment.paidAt,
      };
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === checkoutInv.id
            ? {
                ...inv,
                paidAmount: inv.totalAmount,
                status: "PAID",
                payments: [updatedPayment, ...inv.payments],
              }
            : inv
        )
      );
      setReceipt({
        schoolName,
        receiptNumber: updatedPayment.receiptNumber,
        invoiceNumber: checkoutInv.invoiceNumber,
        title: checkoutInv.title,
        studentName: checkoutInv.studentName,
        admissionNumber: checkoutInv.admissionNumber,
        className: checkoutInv.className,
        paidAt: updatedPayment.paidAt,
        paymentMethod: updatedPayment.paymentMethod,
        transactionRef: updatedPayment.transactionRef,
        amount: updatedPayment.amount,
        items: checkoutInv.items,
      });
      setCheckoutInv(null);
    }
  }

  return (
    <div className="space-y-4">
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
                  {inv.payments[0] && (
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
                        })
                      }
                    >
                      <Download className="h-4 w-4" /> Download PDF Receipt
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Mock UPI / Card Checkout Modal (Test Mode Fallback) */}
      {checkoutInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">CampusCore Pay</h3>
                <Badge variant="warning">Test Mode</Badge>
              </div>
              <button onClick={() => setCheckoutInv(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-lg bg-blue-50 p-3 text-sm">
              <p className="font-semibold text-blue-900">{checkoutInv.title}</p>
              <p className="text-xs text-blue-700">
                Payable: {formatCurrencyINR(checkoutInv.totalAmount - checkoutInv.paidAmount)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMethod("UPI")}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-semibold cursor-pointer ${
                  method === "UPI" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200"
                }`}
              >
                <Smartphone className="h-4 w-4" /> UPI / QR
              </button>
              <button
                type="button"
                onClick={() => setMethod("CARD")}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-semibold cursor-pointer ${
                  method === "CARD" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200"
                }`}
              >
                <CreditCard className="h-4 w-4" /> Debit / Credit
              </button>
            </div>

            <form onSubmit={handleMockPay} className="space-y-3">
              {method === "UPI" ? (
                <Input
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="Enter UPI ID (e.g. name@oksbi)"
                  required
                />
              ) : (
                <Input defaultValue="4242 •••• •••• 4242" readOnly />
              )}
              <Button type="submit" className="w-full" size="lg" disabled={paying}>
                <CheckCircle2 className="h-4 w-4" />
                {paying
                  ? "Processing..."
                  : `Confirm & Pay ${formatCurrencyINR(checkoutInv.totalAmount - checkoutInv.paidAmount)}`}
              </Button>
            </form>
          </div>
        </div>
      )}

      {receipt && <FeeReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
