"use client";

import React, { useState } from "react";
import { Plus, IndianRupee, Receipt, ShieldAlert } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR, formatDateShort } from "@/lib/utils";

interface InvoiceRow {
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
}

interface PaymentRow {
  id: string;
  receiptNumber: string;
  studentName: string;
  amount: number;
  paymentMethod: string;
  paidAt: string;
  invoiceTitle: string;
}

export function AccountantFeesClient({
  structures,
  feeHeads,
  classLevels,
  years,
  students,
  initialInvoices,
  initialPayments,
}: {
  schoolName: string;
  structures: Array<{ id: string; className: string; feeHeadName: string; amount: number; frequency: string; lateFeePerDay: number }>;
  feeHeads: Array<{ id: string; name: string }>;
  classLevels: Array<{ id: string; name: string }>;
  years: Array<{ id: string; name: string; isCurrent: boolean }>;
  students: Array<{ id: string; label: string }>;
  initialInvoices: InvoiceRow[];
  initialPayments: PaymentRow[];
}) {
  const [tab, setTab] = useState<"invoices" | "structures" | "collections">("invoices");
  const [invoices, setInvoices] = useState(initialInvoices);
  const [payments] = useState(initialPayments);
  const [msg, setMsg] = useState("");

  const currentYearId = years.find((y) => y.isCurrent)?.id ?? years[0]?.id ?? "";

  const [invForm, setInvForm] = useState({
    studentId: students[0]?.id ?? "",
    title: "Q1 Tuition Fee (Apr–Jun 2026)",
    dueDate: "2026-04-10",
    feeHeadId: feeHeads[0]?.id ?? "",
    baseAmount: "15000",
    discountAmount: "0",
  });

  const [structForm, setStructForm] = useState({
    academicYearId: currentYearId,
    classLevelId: classLevels[0]?.id ?? "",
    feeHeadId: feeHeads[0]?.id ?? "",
    amount: "15000",
    frequency: "QUARTERLY",
    lateFeePerDay: "50",
  });

  const dailyTotal = payments.reduce((sum, p) => sum + p.amount, 0);

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/fees/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(invForm),
    });
    if (res.ok) {
      setMsg("Invoice generated & audit-logged.");
      window.location.reload();
    }
  }

  async function recordOfflinePayment(inv: InvoiceRow, method: "CASH" | "CHEQUE") {
    const balance = Math.max(inv.totalAmount - inv.paidAmount, 0);
    if (balance <= 0) return;
    const res = await fetch("/api/fees/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: inv.id,
        amount: balance,
        paymentMethod: method,
        remarks: `Offline ${method} collected at desk`,
      }),
    });
    if (res.ok) {
      setMsg(`Recorded ${method} payment of ${formatCurrencyINR(balance)} for ${inv.studentName}.`);
      setInvoices((prev) =>
        prev.map((x) => (x.id === inv.id ? { ...x, paidAmount: x.totalAmount, status: "PAID" } : x))
      );
    }
  }

  async function waiveInvoice(inv: InvoiceRow) {
    const res = await fetch("/api/fees/invoices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invoiceId: inv.id, action: "WAIVE", reason: "Principal approved waiver" }),
    });
    if (res.ok) {
      setMsg(`Invoice ${inv.invoiceNumber} waived (recorded in AuditLog).`);
      setInvoices((prev) => prev.map((x) => (x.id === inv.id ? { ...x, status: "WAIVED" } : x)));
    }
  }

  async function handleSaveStructure(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/fees/structures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(structForm),
    });
    if (res.ok) {
      setMsg("Fee structure saved & audit-logged.");
      window.location.reload();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button variant={tab === "invoices" ? "default" : "outline"} size="sm" onClick={() => setTab("invoices")}>
          Invoices &amp; Offline Desk ({invoices.length})
        </Button>
        <Button variant={tab === "structures" ? "default" : "outline"} size="sm" onClick={() => setTab("structures")}>
          Fee Structures ({structures.length})
        </Button>
        <Button variant={tab === "collections" ? "default" : "outline"} size="sm" onClick={() => setTab("collections")}>
          Daily Collection Report ({formatCurrencyINR(dailyTotal)})
        </Button>
        <a href="/api/fees/tally-export?format=xml" className="ml-auto">
          <Button variant="outline" size="sm">Tally Prime XML</Button>
        </a>
        <a href="/api/fees/tally-export?format=csv">
          <Button variant="outline" size="sm">CSV Ledger</Button>
        </a>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {tab === "invoices" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-blue-600" />
                Generate Student Fee Invoice
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateInvoice} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <Select value={invForm.studentId} onChange={(e) => setInvForm({ ...invForm, studentId: e.target.value })}>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </Select>
                <Input
                  placeholder="Invoice Title"
                  required
                  value={invForm.title}
                  onChange={(e) => setInvForm({ ...invForm, title: e.target.value })}
                />
                <Select value={invForm.feeHeadId} onChange={(e) => setInvForm({ ...invForm, feeHeadId: e.target.value })}>
                  {feeHeads.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </Select>
                <Input
                  type="number"
                  placeholder="Amount"
                  required
                  value={invForm.baseAmount}
                  onChange={(e) => setInvForm({ ...invForm, baseAmount: e.target.value })}
                />
                <Input
                  type="number"
                  placeholder="Sibling/Merit Discount"
                  value={invForm.discountAmount}
                  onChange={(e) => setInvForm({ ...invForm, discountAmount: e.target.value })}
                />
                <Button type="submit">Create Invoice</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Student Fee Ledger</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Invoice</th>
                      <th className="py-2 pr-4">Student</th>
                      <th className="py-2 pr-4">Amount / Paid</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-4">
                          <div className="font-mono text-xs font-semibold text-slate-800">{inv.invoiceNumber}</div>
                          <div className="text-xs text-slate-500">{inv.title}</div>
                        </td>
                        <td className="py-2.5 pr-4">
                          <div className="font-semibold text-slate-900">{inv.studentName}</div>
                          <div className="text-xs text-slate-500">{inv.className}</div>
                        </td>
                        <td className="py-2.5 pr-4 font-medium">
                          {formatCurrencyINR(inv.totalAmount)} /{" "}
                          <span className="text-emerald-700">{formatCurrencyINR(inv.paidAmount)}</span>
                        </td>
                        <td className="py-2.5 pr-4">
                          <Badge
                            variant={
                              inv.status === "PAID"
                                ? "success"
                                : inv.status === "WAIVED"
                                ? "outline"
                                : "warning"
                            }
                          >
                            {inv.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right space-x-1.5">
                          {inv.status !== "PAID" && inv.status !== "WAIVED" && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => recordOfflinePayment(inv, "CASH")}>
                                Cash
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => recordOfflinePayment(inv, "CHEQUE")}>
                                Cheque
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => waiveInvoice(inv)}>
                                <ShieldAlert className="h-3.5 w-3.5 text-amber-600" /> Waive
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "structures" && (
        <Card>
          <CardHeader>
            <CardTitle>Class-wise Fee Structures</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSaveStructure} className="grid gap-3 sm:grid-cols-5">
              <Select value={structForm.classLevelId} onChange={(e) => setStructForm({ ...structForm, classLevelId: e.target.value })}>
                {classLevels.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
              <Select value={structForm.feeHeadId} onChange={(e) => setStructForm({ ...structForm, feeHeadId: e.target.value })}>
                {feeHeads.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </Select>
              <Input
                type="number"
                placeholder="Amount (INR)"
                value={structForm.amount}
                onChange={(e) => setStructForm({ ...structForm, amount: e.target.value })}
              />
              <Select value={structForm.frequency} onChange={(e) => setStructForm({ ...structForm, frequency: e.target.value })}>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="ANNUAL">Annual</option>
              </Select>
              <Button type="submit">Save Structure</Button>
            </form>

            <div className="divide-y divide-slate-100">
              {structures.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <span className="font-semibold text-slate-900">{s.className}</span> — {s.feeHeadName}
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">{s.frequency}</Badge>
                    <span className="font-bold text-slate-900">{formatCurrencyINR(s.amount)}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "collections" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-emerald-600" />
              Daily Collection Report
            </CardTitle>
            <Badge variant="success">
              <IndianRupee className="mr-1 h-3 w-3" /> Total: {formatCurrencyINR(dailyTotal)}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-100">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <span className="font-mono text-xs font-semibold text-blue-700">{p.receiptNumber}</span>
                    <span className="ml-2 font-medium text-slate-900">{p.studentName}</span>
                    <span className="ml-2 text-xs text-slate-500">({p.invoiceTitle})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">{p.paymentMethod}</Badge>
                    <span className="text-xs text-slate-400">{formatDateShort(p.paidAt)}</span>
                    <span className="font-bold text-emerald-700">{formatCurrencyINR(p.amount)}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
