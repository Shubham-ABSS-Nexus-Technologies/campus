"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, IndianRupee, Printer, Search, X } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { formatCurrencyINR, toSafeCsvCell } from "@/lib/utils";
import { showTopToast } from "@/lib/toast";
import { ModalPortal } from "@/components/ui/ScreenModal";

interface PendingInv {
  id: string;
  label: string;
  className: string;
  invoiceNumber: string;
  balance: number;
}

interface PaymentRow {
  id: string;
  receiptNumber: string;
  studentName: string;
  invoiceTitle: string;
  amount: number;
  method: string;
  transactionRef?: string | null;
  chequeNumber?: string | null;
  chequeBank?: string | null;
  paidAt: string;
}

export function DaybookClient({
  schoolName,
  pendingInvoices: initialPending,
  initialPayments,
}: {
  schoolName: string;
  pendingInvoices: PendingInv[];
  initialPayments: PaymentRow[];
}) {
  const router = useRouter();
  const [pendingInvoices, setPendingInvoices] = useState(initialPending);
  const [payments, setPayments] = useState(initialPayments);
  const [invSearch, setInvSearch] = useState("");
  const [invClassFilter, setInvClassFilter] = useState("ALL");

  const [invoiceId, setInvoiceId] = useState(initialPending[0]?.id ?? "");
  const [amount, setAmount] = useState(String(initialPending[0]?.balance ?? 0));
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [chequeBank, setChequeBank] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [daySearch, setDaySearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [printReceipt, setPrintReceipt] = useState<PaymentRow | null>(null);

  const classOptions = useMemo(
    () => ["ALL", ...Array.from(new Set(pendingInvoices.map((i) => i.className)))],
    [pendingInvoices]
  );

  const filteredPending = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return pendingInvoices.filter((i) => {
      if (invClassFilter !== "ALL" && i.className !== invClassFilter) return false;
      if (!q) return true;
      return `${i.label} ${i.invoiceNumber} ${i.className}`.toLowerCase().includes(q);
    });
  }, [pendingInvoices, invSearch, invClassFilter]);

  const selectedInvoice =
    pendingInvoices.find((i) => i.id === invoiceId) ?? filteredPending[0] ?? null;

  const filteredPayments = useMemo(() => {
    const q = daySearch.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== "ALL" && p.method !== methodFilter) return false;
      if (!q) return true;
      return `${p.receiptNumber} ${p.studentName} ${p.invoiceTitle} ${p.transactionRef ?? ""} ${p.chequeNumber ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [payments, daySearch, methodFilter]);

  const filteredDayTotal = filteredPayments.reduce((s, p) => s + p.amount, 0);

  async function recordCounterPay(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    const activeId = selectedInvoice?.id || invoiceId;
    if (!activeId) return;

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
    if (paymentMode === "CHEQUE" && (referenceNumber.trim().length < 4 || chequeBank.trim().length < 2)) {
      setErrorMsg("Cheque payment ke liye Cheque Number aur Bank Name darj karein.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/accountant/daybook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: activeId,
          amount: numAmt,
          paymentMode,
          referenceNumber,
          chequeBank: paymentMode === "CHEQUE" ? chequeBank : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.payment) {
        setPayments((prev) => [data.payment, ...prev]);
        setPendingInvoices((prev) =>
          prev
            .map((inv) =>
              inv.id === activeId
                ? { ...inv, balance: Math.max(0, Math.round((inv.balance - numAmt) * 100) / 100) }
                : inv
            )
            .filter((inv) => inv.balance > 0)
        );
        setReferenceNumber("");
        setChequeBank("");
        showTopToast("success", `Receipt #${data.payment.receiptNumber} collected!`);
        router.refresh();
      } else {
        const msg = typeof data.error === "string" ? data.error : "Payment failed.";
        setErrorMsg(msg);
        showTopToast("error", msg);
      }
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const rows = [
      ["Receipt No", "Student", "Invoice", "Method", "Ref/Cheque", "Amount (INR)", "Date"],
      ...filteredPayments.map((p) => [
        p.receiptNumber,
        p.studentName,
        p.invoiceTitle,
        p.method,
        p.transactionRef || p.chequeNumber || "",
        p.amount,
        p.paidAt,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => toSafeCsvCell(v)).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fee-daybook-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-wrap gap-2">
          <CardTitle>Record Offline Counter Fee Payment</CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Search student / Adm# / invoice..."
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                className="pl-8 w-56 text-xs"
              />
            </div>
            <Select
              value={invClassFilter}
              onChange={(e) => setInvClassFilter(e.target.value)}
              className="w-36 text-xs"
            >
              {classOptions.map((c) => (
                <option key={c} value={c}>{c === "ALL" ? "All Classes" : c}</option>
              ))}
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredPending.length === 0 ? (
            <p className="text-sm text-slate-500">
              {pendingInvoices.length === 0
                ? "All student invoices are currently settled."
                : "No pending invoices matching your search/class filter."}
            </p>
          ) : (
            <form onSubmit={recordCounterPay} className="grid gap-3 sm:grid-cols-6">
              <Select
                value={selectedInvoice?.id ?? ""}
                onChange={(e) => {
                  const id = e.target.value;
                  setInvoiceId(id);
                  const found = filteredPending.find((i) => i.id === id);
                  if (found) setAmount(String(found.balance));
                }}
                className="sm:col-span-2"
              >
                {filteredPending.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.className} · {i.label} (Due ₹{i.balance})
                  </option>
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
              {paymentMode === "CHEQUE" ? (
                <Input
                  required
                  placeholder="Cheque Bank Name"
                  value={chequeBank}
                  onChange={(e) => setChequeBank(e.target.value)}
                />
              ) : (
                <Button type="submit" disabled={busy}>
                  <IndianRupee className="h-4 w-4" /> {busy ? "Recording..." : "Collect"}
                </Button>
              )}
              {paymentMode === "CHEQUE" && (
                <Button type="submit" disabled={busy} className="sm:col-span-6">
                  <IndianRupee className="h-4 w-4" /> {busy ? "Recording..." : "Collect Cheque & Issue Receipt"}
                </Button>
              )}
              {errorMsg && (
                <p className="sm:col-span-6 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {errorMsg}
                </p>
              )}
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-wrap gap-2">
          <div>
            <CardTitle>Collection Day-Book ({filteredPayments.length})</CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Filtered Total: <strong className="text-emerald-700">{formatCurrencyINR(filteredDayTotal)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Search receipt / student / UTR..."
                value={daySearch}
                onChange={(e) => setDaySearch(e.target.value)}
                className="pl-8 w-52 text-xs"
              />
            </div>
            <Select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="w-32 text-xs"
            >
              <option value="ALL">All Modes</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CHEQUE">Cheque</option>
              <option value="RAZORPAY">Online</option>
            </Select>
            {filteredPayments.length > 0 && (
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filteredPayments.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{p.studentName}</p>
                <p className="text-xs font-mono text-slate-500">
                  {p.receiptNumber} · {p.invoiceTitle} · {new Date(p.paidAt).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{p.method}</Badge>
                <span className="font-bold text-emerald-700">{formatCurrencyINR(p.amount)}</span>
                <Button size="sm" variant="outline" onClick={() => setPrintReceipt(p)}>
                  <Printer className="h-3.5 w-3.5" /> Print
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {printReceipt && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 overflow-y-auto print:bg-white print:p-0">
          <div className="my-auto w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 print:hidden">
              <h3 className="text-base font-bold text-slate-900">Counter Fee Receipt</h3>
              <button
                type="button"
                onClick={() => setPrintReceipt(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs border border-slate-200 rounded-xl p-4">
              <div className="text-center border-b border-slate-200 pb-2">
                <p className="text-sm font-bold text-slate-900">{schoolName}</p>
                <p className="text-[11px] text-slate-500">Official Paid Fee Receipt · Powered by CampusCore</p>
              </div>
              <div className="flex justify-between"><span className="text-slate-500">Receipt No:</span><span className="font-mono font-bold">{printReceipt.receiptNumber}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Student:</span><span className="font-semibold">{printReceipt.studentName}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Particulars:</span><span>{printReceipt.invoiceTitle}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Payment Mode:</span><span>{printReceipt.method}</span></div>
              {(printReceipt.transactionRef || printReceipt.chequeNumber) && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Ref / Cheque:</span>
                  <span className="font-mono">{printReceipt.transactionRef || `${printReceipt.chequeNumber} (${printReceipt.chequeBank ?? ""})`}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                <span className="font-bold">Amount Paid:</span>
                <span className="font-bold text-emerald-700">{formatCurrencyINR(printReceipt.amount)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 print:hidden">
              <Button size="sm" variant="outline" onClick={() => setPrintReceipt(null)}>Close</Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print Receipt
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
