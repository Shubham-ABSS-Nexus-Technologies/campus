"use client";

import React, { useState } from "react";
import { CreditCard, Wallet, Receipt, Download, CheckCircle2, AlertCircle } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

interface InvoiceRow {
  id: string;
  invoiceNo: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  status: string;
  dueDate: string;
}

interface PaymentRow {
  id: string;
  receiptNo: string;
  amount: number;
  method: string;
  paidAt: string;
  invoiceTitle: string;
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

export function StudentFeesClient({
  isCollege,
  invoices: initialInvoices,
  payments: initialPayments,
}: {
  isCollege: boolean;
  invoices: InvoiceRow[];
  payments: PaymentRow[];
}) {
  const [activeTab, setActiveTab] = useState("pay");
  const [invoices, setInvoices] = useState(initialInvoices);
  const [payments, setPayments] = useState(initialPayments);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paidMessage, setPaidMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const pendingInvoices = invoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED");
  const totalDue = pendingInvoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);

  const tabs = [
    { id: "pay", label: "Pay Fees", badge: pendingInvoices.length || undefined },
    { id: "wallet", label: "Campus Wallet / Dues" },
    { id: "receipts", label: "Invoices & Receipts", badge: payments.length || undefined },
  ];

  async function settleMockPayment(inv: InvoiceRow, balance: number) {
    const res = await fetch("/api/fees/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: inv.id,
        amount: balance,
        paymentMethod: "UPI",
        remarks: "Student Portal UPI Payment",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMessage(data.error ?? "Payment failed.");
      return;
    }
    const receiptNo = data.payment?.receiptNumber ?? `RCPT-${Date.now()}`;
    setInvoices((prev) =>
      prev.map((row) =>
        row.id === inv.id ? { ...row, paidAmount: row.totalAmount, status: "PAID" } : row
      )
    );
    setPayments((prev) => [
      {
        id: data.payment?.id ?? `pay-${Date.now()}`,
        receiptNo,
        amount: balance,
        method: "UPI",
        paidAt: new Date().toISOString(),
        invoiceTitle: inv.title,
      },
      ...prev,
    ]);
    setPaidMessage(`Payment successful for ${inv.invoiceNo}! Receipt #${receiptNo} generated.`);
  }

  async function handlePayNow(inv: InvoiceRow) {
    const balance = Math.max(0, inv.totalAmount - inv.paidAmount);
    if (balance <= 0) return;
    setPayingId(inv.id);
    setPaidMessage("");
    setErrorMessage("");
    try {
      const orderRes = await fetch("/api/fees/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: inv.id }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        setErrorMessage(orderData.error ?? "Unable to initiate payment.");
        return;
      }

      if (orderData.mode === "MOCK" || !process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID) {
        await settleMockPayment(inv, balance);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setErrorMessage("Could not load Razorpay checkout. Please try again.");
        return;
      }

      const rzp = new window.Razorpay({
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amountInPaise,
        currency: orderData.currency ?? "INR",
        name: "CampusCore ERP",
        description: inv.title,
        order_id: orderData.orderId,
        handler: async (resp: Record<string, string>) => {
          const verifyRes = await fetch("/api/fees/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              invoiceId: inv.id,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            }),
          });
          if (verifyRes.ok) {
            setInvoices((prev) =>
              prev.map((row) =>
                row.id === inv.id ? { ...row, paidAmount: row.totalAmount, status: "PAID" } : row
              )
            );
            setPaidMessage(`Payment verified for ${inv.invoiceNo}!`);
          } else {
            setErrorMessage("Payment verification failed.");
          }
        },
      });
      rzp.open();
    } catch {
      setErrorMessage("Network error while processing payment.");
    } finally {
      setPayingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Fees &amp; Payments</h1>
        <p className="text-sm text-slate-500">
          {isCollege
            ? "Semester tuition, hostel/mess dues, campus wallet, and downloadable receipts."
            : "School fee payment, pending dues, and downloadable fee receipts."}
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {paidMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {paidMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {errorMessage}
        </div>
      )}

      {activeTab === "pay" && (
        <div className="space-y-3">
          {pendingInvoices.length > 0 ? (
            pendingInvoices.map((inv) => {
              const balance = Math.max(0, inv.totalAmount - inv.paidAmount);
              return (
                <Card key={inv.id}>
                  <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-red-600" />
                        <span className="text-sm font-bold text-slate-900">{inv.title}</span>
                        <Badge variant={inv.status === "OVERDUE" ? "danger" : "warning"}>{inv.status}</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Invoice #{inv.invoiceNo} · Due {new Date(inv.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-slate-900">₹{balance.toLocaleString("en-IN")}</span>
                      <Button
                        size="sm"
                        disabled={payingId === inv.id}
                        onClick={() => handlePayNow(inv)}
                      >
                        {payingId === inv.id ? "Processing..." : "Pay Now"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-emerald-700 font-medium">
                All fee dues are cleared for this session!
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === "wallet" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-red-600" />
                Total Paid (YTD)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-emerald-700">
                ₹{payments.reduce((s, p) => s + p.amount, 0).toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-slate-500 mt-1">Verified payments recorded across {payments.length} receipt(s).</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Total Outstanding Dues</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-red-600">₹{totalDue.toLocaleString("en-IN")}</p>
              <p className="text-xs text-slate-500 mt-1">Across {pendingInvoices.length} pending invoice(s).</p>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "receipts" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-red-600" />
              Payment Receipts &amp; Credit Notes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {payments.length > 0 ? (
              <div className="space-y-2.5">
                {payments.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{p.invoiceTitle}</p>
                      <p className="text-xs text-slate-500">
                        Receipt #{p.receiptNo} · {p.method} · {new Date(p.paidAt).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-emerald-700">₹{p.amount.toLocaleString("en-IN")}</span>
                      <Button size="sm" variant="outline" onClick={() => window.print()}>
                        <Download className="h-3.5 w-3.5" /> Receipt
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No payment receipts recorded yet.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
