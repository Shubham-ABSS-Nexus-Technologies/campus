"use client";

import React, { useState } from "react";
import { CreditCard, Wallet, Receipt, Download, CheckCircle2 } from "lucide-react";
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

export function StudentFeesClient({
  isCollege,
  invoices,
  payments,
}: {
  isCollege: boolean;
  invoices: InvoiceRow[];
  payments: PaymentRow[];
}) {
  const [activeTab, setActiveTab] = useState("pay");
  const [paidMessage, setPaidMessage] = useState("");

  const pendingInvoices = invoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED");
  const totalDue = pendingInvoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);

  const tabs = [
    { id: "pay", label: "Pay Fees", badge: pendingInvoices.length || undefined },
    { id: "wallet", label: "Campus Wallet / Dues" },
    { id: "receipts", label: "Invoices & Receipts" },
  ];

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
                        onClick={() =>
                          setPaidMessage(`Payment checkout initiated for ${inv.invoiceNo} (₹${balance.toLocaleString("en-IN")}).`)
                        }
                      >
                        Pay Now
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
                Campus Wallet Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-slate-900">₹1,250</p>
              <p className="text-xs text-slate-500 mt-1">Available for cafeteria, library fines &amp; print credits.</p>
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
