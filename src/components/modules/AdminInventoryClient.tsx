"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Download, Edit3, Layers, Minus, Package, Plus, Search, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { ScreenModal } from "@/components/ui/ScreenModal";
import { toSafeCsvCell } from "@/lib/utils";

export interface InventoryRow {
  id: string;
  name: string;
  category: string;
  quantity: number;
  status: string;
  updatedAt: string;
}

export function AdminInventoryClient({ initialItems }: { initialItems: InventoryRow[] }) {
  const [items, setItems] = useState(initialItems);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [onlyLow, setOnlyLow] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("IT Assets");
  const [quantity, setQuantity] = useState("10");
  const [editing, setEditing] = useState<InventoryRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const categories = useMemo(
    () => ["ALL", ...Array.from(new Set(items.map((i) => i.category)))],
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const isLow = item.status === "LOW_STOCK" || item.quantity <= 5;
      if (onlyLow && !isLow) return false;
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) return false;
      if (!q) return true;
      return `${item.name} ${item.category}`.toLowerCase().includes(q);
    });
  }, [items, search, categoryFilter, onlyLow]);

  const lowStockCount = items.filter((i) => i.status === "LOW_STOCK" || i.quantity <= 5).length;
  const totalUnits = items.reduce((s, i) => s + i.quantity, 0);

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    try {
      const res = await fetch("/api/campus-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "inventory",
          name,
          category,
          quantity: Number(quantity) || 0,
        }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setItems((prev) => [data.item, ...prev]);
        setName("");
        setQuantity("10");
        setMsg(`Added "${data.item.name}" to inventory.`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/campus-hub", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          name: editing.name,
          category: editing.category,
          quantity: Number(editing.quantity),
        }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setItems((prev) => prev.map((it) => (it.id === editing.id ? data.item : it)));
        setEditing(null);
        setMsg(`Updated "${data.item.name}".`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function adjustQty(id: string, delta: number) {
    const res = await fetch("/api/campus-hub", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, delta }),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      setItems((prev) => prev.map((it) => (it.id === id ? data.item : it)));
    }
  }

  async function deleteItem(id: string) {
    const res = await fetch(`/api/campus-hub?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((it) => it.id !== id));
      setMsg("Asset deleted from register.");
    }
  }

  function exportCsv() {
    const rows = [
      ["Asset Name", "Category", "Quantity", "Status", "Last Updated"],
      ...filtered.map((i) => [
        i.name,
        i.category,
        i.quantity,
        i.quantity <= 5 ? "LOW_STOCK" : i.status,
        new Date(i.updatedAt).toLocaleDateString("en-IN"),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => toSafeCsvCell(v)).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Campus_Inventory_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Campus Inventory &amp; Asset Manager</h1>
          <p className="text-sm text-slate-500">
            Track lab equipment, IT assets, furniture &amp; stock levels with low-stock reorder alerts.
          </p>
        </div>
        {msg && <Badge variant="success">{msg}</Badge>}
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Total Asset SKUs</p>
              <p className="text-2xl font-bold text-slate-900">{items.length}</p>
            </div>
            <Package className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Total Units in Stock</p>
              <p className="text-2xl font-bold text-emerald-700">{totalUnits}</p>
            </div>
            <Layers className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Low Stock Alerts (&le; 5)</p>
              <p className="text-2xl font-bold text-red-700">{lowStockCount}</p>
            </div>
            <AlertTriangle className="h-7 w-7 text-red-600" />
          </CardContent>
        </Card>
      </div>

      <ScreenModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Asset: ${editing?.name ?? ""}`}
        subtitle={editing?.category}
        maxWidthClass="max-w-md"
      >
        {editing && (
          <form onSubmit={saveEdit} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Asset Name</label>
              <Input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Category</label>
              <Input
                required
                value={editing.category}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Quantity</label>
              <Input
                type="number"
                min={0}
                required
                value={editing.quantity}
                onChange={(e) => setEditing({ ...editing, quantity: Number(e.target.value) || 0 })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        )}
      </ScreenModal>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-wrap gap-3">
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-indigo-600" />
              Stock Register ({filtered.length})
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search asset or category..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 w-44"
                />
              </div>
              <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-36">
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === "ALL" ? "All Categories" : c}
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                size="sm"
                variant={onlyLow ? "default" : "outline"}
                onClick={() => setOnlyLow((v) => !v)}
              >
                Low Stock ({lowStockCount})
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">No inventory items match your filter.</p>
            ) : (
              filtered.map((item) => {
                const isLow = item.status === "LOW_STOCK" || item.quantity <= 5;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.category} · Updated {new Date(item.updatedAt).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          onClick={() => adjustQty(item.id, -1)}
                          className="p-1.5 text-slate-600 hover:text-red-600 cursor-pointer"
                          title="Stock Out (-1)"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 font-mono text-xs font-bold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustQty(item.id, 1)}
                          className="p-1.5 text-slate-600 hover:text-emerald-600 cursor-pointer"
                          title="Stock In (+1)"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => adjustQty(item.id, 5)} title="Quick Restock +5">
                        +5
                      </Button>
                      <Badge variant={isLow ? "danger" : "success"}>
                        {isLow ? "LOW STOCK" : "IN STOCK"}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => setEditing(item)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 cursor-pointer"
                        title="Edit Asset"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Delete Item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Stock Item</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addItem} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Item / Asset Name *</label>
                <Input
                  required
                  placeholder="e.g. Dell Lab Desktop"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Category *</label>
                <Input
                  required
                  placeholder="IT Assets, Lab, Furniture, Sports"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Opening Quantity *</label>
                <Input
                  required
                  type="number"
                  min={0}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                <Plus className="h-4 w-4" /> {saving ? "Adding..." : "Add Inventory Item"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
