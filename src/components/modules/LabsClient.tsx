"use client";

import React, { useMemo, useState } from "react";
import { Calendar, FlaskConical, Minus, Plus, Search, Trash2, Wrench } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface LabAssetRow {
  id: string;
  labName: string;
  itemName: string;
  quantity: number;
  condition: string;
}

interface LabBookingRow {
  id: string;
  labName: string;
  className: string;
  teacherName: string;
  slotDate: string;
  slotTime: string;
  topic: string;
}

const LAB_LIST = ["Physics Lab", "Chemistry Lab", "Biology Lab", "Computer Lab", "Robotics / STEM Lab"];
const SLOT_TIMES = [
  "08:30 - 09:15",
  "09:15 - 10:00",
  "10:15 - 11:00",
  "11:00 - 11:45",
  "12:30 - 13:15",
  "13:15 - 14:00",
];

export function LabsClient({
  assets: initialAssets,
  bookings: initialBookings,
  classOptions,
  teacherOptions,
}: {
  assets: LabAssetRow[];
  bookings: LabBookingRow[];
  classOptions: string[];
  teacherOptions: string[];
}) {
  const [assets, setAssets] = useState(initialAssets);
  const [bookings, setBookings] = useState(initialBookings);
  const [labFilter, setLabFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [assetForm, setAssetForm] = useState({ labName: "Physics Lab", itemName: "", quantity: "10" });
  const [slotForm, setSlotForm] = useState({
    labName: "Physics Lab",
    className: classOptions[0] ?? "Class 10-A",
    teacherName: teacherOptions[0] ?? "Faculty",
    slotDate: new Date().toISOString().slice(0, 10),
    slotTime: SLOT_TIMES[3],
    topic: "",
  });

  const repairCount = assets.filter((a) => a.condition !== "GOOD").length;

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (labFilter !== "ALL" && a.labName !== labFilter) return false;
      if (!q) return true;
      return `${a.labName} ${a.itemName}`.toLowerCase().includes(q);
    });
  }, [assets, labFilter, search]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (labFilter !== "ALL" && b.labName !== labFilter) return false;
      if (!q) return true;
      return `${b.labName} ${b.className} ${b.teacherName} ${b.topic}`.toLowerCase().includes(q);
    });
  }, [bookings, labFilter, search]);

  async function addAsset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ops/labs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ADD_ASSET", ...assetForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Failed to add equipment." });
        return;
      }
      setAssets((prev) => [data.asset, ...prev]);
      setAssetForm((prev) => ({ ...prev, itemName: "", quantity: "10" }));
      setMsg({ ok: true, text: `Added "${data.asset.itemName}" to ${data.asset.labName}.` });
    } finally {
      setBusy(false);
    }
  }

  async function bookSlot(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ops/labs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "BOOK_SLOT", ...slotForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Slot booking failed." });
        return;
      }
      const b = data.booking;
      setBookings((prev) => [
        {
          id: b.id,
          labName: b.labName,
          className: b.className,
          teacherName: b.teacherName,
          slotDate: String(b.slotDate).slice(0, 10),
          slotTime: b.slotTime,
          topic: b.topic,
        },
        ...prev,
      ]);
      setSlotForm((prev) => ({ ...prev, topic: "" }));
      setMsg({ ok: true, text: `Practical slot booked for ${b.className} in ${b.labName}.` });
    } finally {
      setBusy(false);
    }
  }

  async function updateAsset(asset: LabAssetRow, patch: Partial<LabAssetRow>) {
    const res = await fetch("/api/ops/labs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: asset.id, ...patch }),
    });
    const data = await res.json();
    if (res.ok && data.asset) {
      setAssets((prev) => prev.map((a) => (a.id === asset.id ? data.asset : a)));
    }
  }

  async function deleteAsset(id: string) {
    const res = await fetch(`/api/ops/labs?kind=asset&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setAssets((prev) => prev.filter((a) => a.id !== id));
    }
  }

  async function cancelBooking(id: string) {
    const res = await fetch(`/api/ops/labs?kind=booking&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setBookings((prev) => prev.filter((b) => b.id !== id));
      setMsg({ ok: true, text: "Lab practical slot cancelled." });
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${
            msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Equipment SKUs</p>
              <p className="text-2xl font-bold text-slate-900">{assets.length}</p>
            </div>
            <FlaskConical className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Needs Repair / Maintenance</p>
              <p className="text-2xl font-bold text-amber-700">{repairCount}</p>
            </div>
            <Wrench className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Scheduled Practical Slots</p>
              <p className="text-2xl font-bold text-emerald-700">{bookings.length}</p>
            </div>
            <Calendar className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Add Asset + Book Slot */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Lab Equipment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addAsset} className="grid gap-2.5 sm:grid-cols-3">
              <Select value={assetForm.labName} onChange={(e) => setAssetForm({ ...assetForm, labName: e.target.value })}>
                {LAB_LIST.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
              <Input
                placeholder="Equipment Name *"
                required
                value={assetForm.itemName}
                onChange={(e) => setAssetForm({ ...assetForm, itemName: e.target.value })}
              />
              <Input
                type="number"
                min={1}
                placeholder="Qty"
                required
                value={assetForm.quantity}
                onChange={(e) => setAssetForm({ ...assetForm, quantity: e.target.value })}
              />
              <Button type="submit" disabled={busy} className="sm:col-span-3">
                <Plus className="h-4 w-4" /> Add Equipment Asset
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Book Practical Slot (Clash-Checked)</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={bookSlot} className="grid gap-2.5 sm:grid-cols-3">
              <Select value={slotForm.labName} onChange={(e) => setSlotForm({ ...slotForm, labName: e.target.value })}>
                {LAB_LIST.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
              {classOptions.length > 0 ? (
                <Select
                  value={slotForm.className}
                  onChange={(e) => setSlotForm({ ...slotForm, className: e.target.value })}
                >
                  {classOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  placeholder="Class"
                  required
                  value={slotForm.className}
                  onChange={(e) => setSlotForm({ ...slotForm, className: e.target.value })}
                />
              )}
              {teacherOptions.length > 0 ? (
                <Select
                  value={slotForm.teacherName}
                  onChange={(e) => setSlotForm({ ...slotForm, teacherName: e.target.value })}
                >
                  {teacherOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  placeholder="Teacher"
                  required
                  value={slotForm.teacherName}
                  onChange={(e) => setSlotForm({ ...slotForm, teacherName: e.target.value })}
                />
              )}
              <Input
                type="date"
                value={slotForm.slotDate}
                onChange={(e) => setSlotForm({ ...slotForm, slotDate: e.target.value })}
              />
              <Select value={slotForm.slotTime} onChange={(e) => setSlotForm({ ...slotForm, slotTime: e.target.value })}>
                {SLOT_TIMES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </Select>
              <Input
                placeholder="Experiment / Topic *"
                required
                value={slotForm.topic}
                onChange={(e) => setSlotForm({ ...slotForm, topic: e.target.value })}
              />
              <Button type="submit" disabled={busy} className="sm:col-span-3">
                Book Practical Slot
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {["ALL", ...LAB_LIST].map((l) => (
            <Button key={l} size="sm" variant={labFilter === l ? "default" : "outline"} onClick={() => setLabFilter(l)}>
              {l}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-auto">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Filter equipment or topic..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 w-full sm:w-56"
          />
        </div>
      </div>

      {/* Stock + Schedule */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Equipment Stock ({filteredAssets.length})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 text-sm">
            {filteredAssets.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No lab equipment found.</p>
            ) : (
              filteredAssets.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-slate-900">{a.itemName}</p>
                    <p className="text-xs text-slate-500">{a.labName}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => updateAsset(a, { quantity: Math.max(0, a.quantity - 1) })}
                        className="p-1 text-slate-600 hover:text-red-600 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="px-2 font-mono text-xs font-bold">{a.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateAsset(a, { quantity: a.quantity + 1 })}
                        className="p-1 text-slate-600 hover:text-emerald-600 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateAsset(a, { condition: a.condition === "GOOD" ? "NEEDS_REPAIR" : "GOOD" })
                      }
                      className="cursor-pointer"
                      title="Toggle condition"
                    >
                      <Badge variant={a.condition === "GOOD" ? "success" : "danger"}>{a.condition}</Badge>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAsset(a.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Delete equipment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Practical Schedule ({filteredBookings.length})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 text-sm">
            {filteredBookings.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">No practical slots scheduled.</p>
            ) : (
              filteredBookings.map((b) => (
                <div key={b.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {b.labName} · {b.className}
                    </p>
                    <p className="text-xs text-slate-500">
                      {b.topic} · {b.teacherName}
                    </p>
                    <p className="text-[11px] font-medium text-indigo-600 mt-0.5">
                      {b.slotDate} · {b.slotTime}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => cancelBooking(b.id)}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    title="Cancel Slot"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
