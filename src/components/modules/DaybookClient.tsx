"use client";

import React, { useState } from "react";
import { Download, IndianRupee } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { formatCurrencyINR, toSafeCsvCell } from "@/lib/utils";

interface PendingInv {
  id: string;
  label: string;
  balance: number;
}

interface PaymentRow {
  id: string;
  receiptNumber: string;
  studentName: string;
  amount: number;
  method: string;
  paidAt: string;
}

export function DaybookClient({
  pendingInvoices,
  payments,
}: {
  pendingInvoices: PendingInv[];
  payments: PaymentRow[];
}) {
  const [invoiceId, setInvoiceId] = useState(pendingInvoices[0]?.id ?? "");
  const [amount, setAmount] = useState(String(pendingInvoices[0]?.balance ?? 0));
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedInvoice = pendingInvoices.find((i) => i.id === invoiceId);

  async function recordCounterPay(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      setErrorMsg("Please enter a valid payment amount greater than ₹0.");
      return;
    }
    if (selectedInvoice && numAmt > selectedInvoice.balance) {
      setErrorMsg(`Amount cannot exceed the remaining due balance (₹${selectedInvoice.balance}).`);
      return;
    }
    if (paymentMode === "UPI_COUNTER" && referenceNumber.trim().length < 6) {
      setErrorMsg("UPI payment ke liye valid UTR / Transaction Number (min 6 chars) darj karein.");
      return;
    }
    if (paymentMode === "CHEQUE" && referenceNumber.trim().length < 4) {
      setErrorMsg("Cheque payment ke liye Cheque Number (min 4 chars) darj karein.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/accountant/daybook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId, amount, paymentMode, referenceNumber }),
      });
      const data = await res.json();
      if (res.ok) {
        window.location.reload();
      } else {
        setErrorMsg(typeof data.error === "string" ? data.error : "Payment failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const rows = [
      ["Receipt No", "Student", "Method", "Amount (INR)", "Date"],
      ...payments.map((p) => [p.receiptNumber, p.studentName, p.method, p.amount, p.paidAt]),
    ];
    const csv = rows.map((r) => r.map((v) => toSafeCsvCell(v)).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fee-daybook.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Record Offline Counter Fee Payment</CardTitle></CardHeader>
        <CardContent>
          {pendingInvoices.length === 0 ? (
            <p className="text-sm text-slate-500">All student invoices are currently settled.</p>
          ) : (
            <form onSubmit={recordCounterPay} className="grid gap-3 sm:grid-cols-5">
              <Select
                value={invoiceId}
                onChange={(e) => {
                  const id = e.target.value;
                  setInvoiceId(id);
                  const found = pendingInvoices.find((i) => i.id === id);
                  if (found) setAmount(String(found.balance));
                }}
                className="sm:col-span-2"
              >
                {pendingInvoices.map((i) => (
                  <option key={i.id} value={i.id}>{i.label} (Due ₹{i.balance})</option>
                ))}
              </Select>
              <Input
                type="number"
                required
                min="1"
                step="0.01"
                max={selectedInvoice?.balance ?? undefined}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount"
              />
              <Select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                <option value="CASH">Cash</option>
                <option value="CHEQUE">Cheque</option>
                <option value="UPI_COUNTER">UPI Counter</option>
              </Select>
              <Input
                required={paymentMode === "UPI_COUNTER" || paymentMode === "CHEQUE"}
                minLength={paymentMode === "UPI_COUNTER" ? 6 : paymentMode === "CHEQUE" ? 4 : undefined}
                placeholder={
                  paymentMode === "UPI_COUNTER"
                    ? "UPI UTR # (Required)"
                    : paymentMode === "CHEQUE"
                    ? "Cheque # (Required)"
                    : "Ref (optional)"
                }
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value.toUpperCase())}
              />
              {errorMsg && (
                <p className="sm:col-span-5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {errorMsg}
                </p>
              )}
              <Button type="submit" disabled={busy} className="sm:col-span-5">
                <IndianRupee className="h-4 w-4" /> {busy ? "Recording..." : "Collect & Issue Receipt"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Collection Day-Book ({payments.length})</CardTitle>
            {payments.length > 0 && (
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> Export Day-Book CSV
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {payments.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{p.studentName}</p>
                <p className="text-xs font-mono text-slate-500">{p.receiptNumber} · {new Date(p.paidAt).toLocaleString("en-IN")}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{p.method}</Badge>
                <span className="font-bold text-emerald-700">{formatCurrencyINR(p.amount)}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
