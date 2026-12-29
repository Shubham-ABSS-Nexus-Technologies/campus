"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Plus, Printer, Receipt, Search, Trash2 } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR, toSafeCsvCell } from "@/lib/utils";
import { showTopToast } from "@/lib/toast";
import { useDebounce } from "@/hooks/useDebounce";

export function AdminExpensesClient({
  totalRevenue,
  totalExpenses,
  expenses: initialExpenses,
}: {
  totalRevenue: number;
  totalExpenses: number;
  expenses: Array<{ id: string; title: string; category: string; amount: number; expenseDate: string; vendor: string }>;
}) {
  const router = useRouter();
  const [expenses, setExpenses] = useState(initialExpenses);
  const [errMsg, setErrMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 200);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [form, setForm] = useState({
    title: "",
    category: "UTILITIES",
    amount: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    vendor: "",
  });

  const filteredExpenses = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return expenses.filter((ex) => {
      if (categoryFilter !== "ALL" && ex.category !== categoryFilter) return false;
      if (fromDate && ex.expenseDate < fromDate) return false;
      if (toDate && ex.expenseDate > toDate) return false;
      if (!q) return true;
      return `${ex.title} ${ex.vendor} ${ex.category}`.toLowerCase().includes(q);
    });
  }, [expenses, debouncedSearch, categoryFilter, fromDate, toDate]);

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
        const msg = typeof data.error === "string" ? data.error : "Failed to record expense.";
        setErrMsg(msg);
        showTopToast("error", msg);
        return;
      }
      if (data.expense) {
        setExpenses((prev) => [
          {
            id: data.expense.id,
            title: data.expense.title,
            category: data.expense.category,
            amount: Number(data.expense.amount),
            expenseDate: String(data.expense.expenseDate).slice(0, 10),
            vendor: data.expense.vendor ?? "",
          },
          ...prev,
        ]);
      }
      setForm({
        title: "",
        category: "UTILITIES",
        amount: "",
        expenseDate: new Date().toISOString().slice(0, 10),
        vendor: "",
      });
      showTopToast("success", "Expense recorded in ledger.");
      router.refresh();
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
      showTopToast("success", `Deleted expense "${title}".`);
      router.refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      setErrMsg(d.error ?? "Failed to delete expense.");
    }
  }

  function exportFilteredCsv() {
    const rows = [
      ["Date", "Title", "Category", "Vendor", "Amount (INR)"],
      ...filteredExpenses.map((ex) => [ex.expenseDate, ex.title, ex.category, ex.vendor, ex.amount]),
    ];
    const csv = rows.map((r) => r.map((v) => toSafeCsvCell(v)).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `expense-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const liveTotalExpenses = expenses.reduce((s, e) => s + e.amount, 0) || (expenses.length === 0 ? 0 : totalExpenses);
  const filteredTotal = filteredExpenses.reduce((s, e) => s + e.amount, 0);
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

      <Card className="print:hidden">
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
        <CardHeader className="flex-wrap gap-3">
          <div>
            <CardTitle>Expense Ledger ({filteredExpenses.length})</CardTitle>
            <p className="text-xs text-slate-500 mt-0.5">
              Filtered Total: <strong className="text-red-600">{formatCurrencyINR(filteredTotal)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Search title / vendor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-44 text-xs"
              />
            </div>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-36 text-xs">
              <option value="ALL">All Categories</option>
              <option value="UTILITIES">Utilities</option>
              <option value="MAINTENANCE">Maintenance</option>
              <option value="SALARIES">Salaries</option>
              <option value="SUPPLIES">Supplies</option>
              <option value="TRANSPORT">Transport</option>
              <option value="OTHER">Other</option>
            </Select>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-36 text-xs" title="From Date" />
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-36 text-xs" title="To Date" />
            <Button size="sm" variant="outline" onClick={exportFilteredCsv}>
              <Download className="h-3.5 w-3.5" /> Filtered CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
            <a href="/api/fees/tally-export?format=xml"><Button size="sm" variant="outline">Tally XML</Button></a>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filteredExpenses.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No expenses matching current filters.</p>
          ) : (
            filteredExpenses.map((ex) => (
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
                    className="text-slate-400 hover:text-red-600 cursor-pointer ml-1 print:hidden"
                    title="Delete Expense"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
