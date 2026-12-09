"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

export function LabsClient({
  assets,
  bookings,
}: {
  assets: Array<{ id: string; labName: string; itemName: string; quantity: number; condition: string }>;
  bookings: Array<{ id: string; labName: string; className: string; teacherName: string; slotDate: string; slotTime: string; topic: string }>;
}) {
  const [assetForm, setAssetForm] = useState({ labName: "Physics Lab", itemName: "", quantity: "10" });
  const [slotForm, setSlotForm] = useState({
    labName: "Physics Lab",
    className: "Class 10-A",
    teacherName: "Priya Nair",
    slotDate: new Date().toISOString().slice(0, 10),
    slotTime: "11:00 - 11:45",
    topic: "",
  });

  async function addAsset(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ops/labs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ADD_ASSET", ...assetForm }),
    });
    if (res.ok) window.location.reload();
  }

  async function bookSlot(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ops/labs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "BOOK_SLOT", ...slotForm }),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Add Lab Equipment</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={addAsset} className="grid gap-2.5 sm:grid-cols-3">
              <Select value={assetForm.labName} onChange={(e) => setAssetForm({ ...assetForm, labName: e.target.value })}>
                <option value="Physics Lab">Physics Lab</option>
                <option value="Chemistry Lab">Chemistry Lab</option>
                <option value="Computer Lab">Computer Lab</option>
              </Select>
              <Input placeholder="Equipment Name" required value={assetForm.itemName} onChange={(e) => setAssetForm({ ...assetForm, itemName: e.target.value })} />
              <Input type="number" placeholder="Qty" required value={assetForm.quantity} onChange={(e) => setAssetForm({ ...assetForm, quantity: e.target.value })} />
              <Button type="submit" className="sm:col-span-3"><Plus className="h-4 w-4" /> Add Asset</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Book Practical Slot</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={bookSlot} className="grid gap-2.5 sm:grid-cols-3">
              <Select value={slotForm.labName} onChange={(e) => setSlotForm({ ...slotForm, labName: e.target.value })}>
                <option value="Physics Lab">Physics Lab</option>
                <option value="Chemistry Lab">Chemistry Lab</option>
                <option value="Computer Lab">Computer Lab</option>
              </Select>
              <Input placeholder="Class" required value={slotForm.className} onChange={(e) => setSlotForm({ ...slotForm, className: e.target.value })} />
              <Input type="date" value={slotForm.slotDate} onChange={(e) => setSlotForm({ ...slotForm, slotDate: e.target.value })} />
              <Input className="sm:col-span-2" placeholder="Experiment / Topic" required value={slotForm.topic} onChange={(e) => setSlotForm({ ...slotForm, topic: e.target.value })} />
              <Button type="submit">Book Slot</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Equipment Stock ({assets.length})</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-100 text-sm">
            {assets.map((a) => (
              <div key={a.id} className="flex justify-between py-2">
                <span><strong>{a.itemName}</strong> ({a.labName})</span>
                <Badge variant="success">Qty: {a.quantity}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Practical Schedule ({bookings.length})</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-100 text-sm">
            {bookings.map((b) => (
              <div key={b.id} className="py-2">
                <p className="font-semibold text-slate-900">{b.labName} · {b.className}</p>
                <p className="text-xs text-slate-500">{b.topic} ({b.slotDate} · {b.slotTime})</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
