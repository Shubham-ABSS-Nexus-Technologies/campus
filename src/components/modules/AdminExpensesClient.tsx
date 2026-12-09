"use client";

import React, { useState } from "react";
import { Plus, Receipt } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export function AdminExpensesClient({
  totalRevenue,
  totalExpenses,
  expenses,
}: {
  totalRevenue: number;
  totalExpenses: number;
  expenses: Array<{ id: string; title: string; category: string; amount: number; expenseDate: string; vendor: string }>;
}) {
  const [form, setForm] = useState({
    title: "",
    category: "UTILITIES",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    vendor: "",
  });

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) window.location.reload();
  }

  const netSurplus = totalRevenue - totalExpenses;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Fee Revenue</p><p className="text-2xl font-bold text-emerald-700">{formatCurrencyINR(totalRevenue)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Total Expenses</p><p className="text-2xl font-bold text-red-600">{formatCurrencyINR(totalExpenses)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-slate-500">Net Surplus</p><p className={`text-2xl font-bold ${netSurplus >= 0 ? "text-blue-700" : "text-red-700"}`}>{formatCurrencyINR(netSurplus)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Receipt className="h-5 w-5 text-blue-600" /> Record Expense</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={addExpense} className="grid gap-3 sm:grid-cols-5">
            <Input placeholder="Expense Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="UTILITIES">Utilities</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="SALARIES">Salaries</option>
              <option value="SUPPLIES">Supplies</option>
              <option value="TRANSPORT">Transport</option>
              <option value="OTHER">Other</option>
            </Select>
            <Input type="number" placeholder="Amount (INR)" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <Input placeholder="Vendor" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
            <Button type="submit"><Plus className="h-4 w-4" /> Record</Button>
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
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
