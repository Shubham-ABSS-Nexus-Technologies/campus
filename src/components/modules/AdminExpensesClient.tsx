"use client";

import React, { useState } from "react";
import { Plus, Receipt, Trash2 } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export function AdminExpensesClient({
  totalRevenue,
  totalExpenses,
  expenses: initialExpenses,
}: {
  totalRevenue: number;
  totalExpenses: number;
  expenses: Array<{ id: string; title: string; category: string; amount: number; expenseDate: string; vendor: string }>;
}) {
  const [expenses, setExpenses] = useState(initialExpenses);
  const [errMsg, setErrMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "UTILITIES",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    vendor: "",
  });

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(typeof data.error === "string" ? data.error : "Failed to record expense.");
        return;
      }
      window.location.reload();
    } finally {
      setBusy(false);
    }
  }

  async function deleteExpense(id: string, title: string) {
    if (!window.confirm(`Delete expense "${title}"? This action is permanently audit-logged.`)) return;
    setErrMsg("");
    const res = await fetch(`/api/expenses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setExpenses((prev) => prev.filter((ex) => ex.id !== id));
    } else {
      const d = await res.json().catch(() => ({}));
      setErrMsg(d.error ?? "Failed to delete expense.");
    }
  }

  const liveTotalExpenses = expenses.reduce((s, e) => s + e.amount, 0) || (expenses.length === 0 ? 0 : totalExpenses);
  const netSurplus = totalRevenue - liveTotalExpenses;

  return (
    <div className="space-y-6">
      {errMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errMsg}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Fee Revenue</p><p className="text-2xl font-bold text-emerald-700">{formatCurrencyINR(totalRevenue)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Total Expenses</p><p className="text-2xl font-bold text-red-600">{formatCurrencyINR(liveTotalExpenses)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Net Surplus</p><p className={`text-2xl font-bold ${netSurplus >= 0 ? "text-blue-700" : "text-red-700"}`}>{formatCurrencyINR(netSurplus)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Receipt className="h-5 w-5 text-blue-600" /> Record Expense</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={addExpense} className="grid gap-3 sm:grid-cols-6">
            <Input placeholder="Expense Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="UTILITIES">Utilities</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="SALARIES">Salaries</option>
              <option value="SUPPLIES">Supplies</option>
              <option value="TRANSPORT">Transport</option>
              <option value="OTHER">Other</option>
            </Select>
            <Input type="number" step="0.01" min="1" placeholder="Amount (INR)" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <Input type="date" required value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} />
            <Input placeholder="Vendor" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
            <Button type="submit" disabled={busy}><Plus className="h-4 w-4" /> {busy ? "Saving..." : "Record"}</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle>Expense Ledger</CardTitle>
          <div className="flex gap-2">
            <a href="/api/fees/tally-export?format=xml"><Button size="sm" variant="outline">Tally XML</Button></a>
            <a href="/api/fees/tally-export?format=csv"><Button size="sm" variant="outline">CSV Export</Button></a>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {expenses.map((ex) => (
            <div key={ex.id} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <span className="font-semibold text-slate-900">{ex.title}</span>
                <span className="ml-2 text-xs text-slate-500">{ex.expenseDate} {ex.vendor ? `· ${ex.vendor}` : ""}</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{ex.category}</Badge>
                <span className="font-bold text-red-600">-{formatCurrencyINR(ex.amount)}</span>
                <button
                  type="button"
                  onClick={() => deleteExpense(ex.id, ex.title)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer ml-1"
                  title="Delete Expense"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
