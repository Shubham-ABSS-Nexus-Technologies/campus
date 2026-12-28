"use client";

import React, { useState } from "react";
import { CreditCard, Wallet, Receipt, Download, CheckCircle2, AlertCircle } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { MonthlyFeeCalendar } from "@/components/fees/MonthlyFeeCalendar";
import { FeeReceiptModal, type ReceiptData, type SchoolBillFormatProps } from "@/components/pdf/FeeReceiptModal";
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
  invoiceNumber: string;
  amount: number;
  method: string;
  transactionRef: string | null;
  paidAt: string;
  invoiceTitle: string;
  discountAmount?: number;
  lateFeeAmount?: number;
  items: Array<{ name: string; amount: number }>;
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
  schoolName = "CampusCore School",
  studentName = "Student",
  admissionNumber = "N/A",
  className = "N/A",
  academicYearName = "2026-2027",
  academicYearStart = "2026-04-01T00:00:00.000Z",
  admissionDate = "2026-04-01T00:00:00.000Z",
  expectedMonthlyFee = 0,
  billFormat,
  invoices: initialInvoices,
  payments: initialPayments,
}: {
  isCollege: boolean;
  schoolName?: string;
  studentName?: string;
  admissionNumber?: string;
  className?: string;
  academicYearName?: string;
  academicYearStart?: string;
  admissionDate?: string;
  expectedMonthlyFee?: number;
  billFormat?: SchoolBillFormatProps;
  invoices: InvoiceRow[];
  payments: PaymentRow[];
}) {
  const [activeTab, setActiveTab] = useState("schedule");
  const [invoices, setInvoices] = useState(initialInvoices);
  const [payments] = useState(initialPayments);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paidMessage, setPaidMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  const pendingInvoices = invoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED");
  const totalDue = pendingInvoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);

  const tabs = [
    { id: "schedule", label: isCollege ? "Monthly / Semester Fees" : "12-Month Fee Tracker" },
    { id: "pay", label: "Pending Invoices", badge: pendingInvoices.length || undefined },
    { id: "wallet", label: "Fee Summary" },
    { id: "receipts", label: "Paid Receipts", badge: payments.length || undefined },
  ];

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
        setErrorMessage(
          `Online payment gateway keys are not configured for this institution yet. Please pay ₹${balance.toLocaleString("en-IN")} at the School Fee Counter (Cash / Cheque / UPI Desk) for Invoice #${inv.invoiceNo}.`
        );
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setErrorMessage("Could not load Razorpay checkout. Please try again.");
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId ?? process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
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
            ? "Choose 6-Month Semester or 12-Month Annual view, track paid/unpaid months from your joining month, and download receipts."
            : "Month-by-month 12-month fee tracker from your joining month — view all paid & unpaid months and download receipts."}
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

      {activeTab === "schedule" && (
        <MonthlyFeeCalendar
          isCollege={isCollege}
          academicYearName={academicYearName}
          academicYearStart={academicYearStart}
          admissionDate={admissionDate}
          expectedMonthlyFee={expectedMonthlyFee}
          invoices={invoices.map((i) => ({
            id: i.id,
            invoiceNumber: i.invoiceNo,
            title: i.title,
            dueDate: i.dueDate,
            totalAmount: i.totalAmount,
            paidAmount: i.paidAmount,
            status: i.status,
          }))}
          mode="STUDENT"
          onPayInvoice={(invId) => {
            const target = invoices.find((i) => i.id === invId);
            if (target) void handlePayNow(target);
          }}
        />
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
                All billed fee dues are cleared for this session!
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
              <CardTitle>Total Outstanding Billed Dues</CardTitle>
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
              Paid Fee Receipts (Download / Print)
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
                        Receipt #{p.receiptNo} · {p.method}
                        {p.transactionRef ? ` · Ref: ${p.transactionRef}` : ""} · {new Date(p.paidAt).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-emerald-700">₹{p.amount.toLocaleString("en-IN")}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setActiveReceipt({
                            schoolName,
                            receiptNumber: p.receiptNo,
                            invoiceNumber: p.invoiceNumber,
                            title: p.invoiceTitle,
                            studentName,
                            admissionNumber,
                            className,
                            paidAt: p.paidAt,
                            paymentMethod: p.method,
                            transactionRef: p.transactionRef,
                            amount: p.amount,
                            discountAmount: p.discountAmount,
                            lateFeeAmount: p.lateFeeAmount,
                            items: p.items.length > 0 ? p.items : [{ name: p.invoiceTitle, amount: p.amount }],
                            billFormat,
                          })
                        }
                      >
                        <Download className="h-3.5 w-3.5" /> Print / Download Bill
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No paid fee receipts recorded yet. Only paid fees can be printed or downloaded.</p>
            )}
          </CardContent>
        </Card>
      )}

      {activeReceipt && <FeeReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />}
    </div>
  );
}
