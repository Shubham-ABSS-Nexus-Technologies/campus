"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

export function HostelClient({
  rooms,
  allocations,
  students,
  gatePasses,
}: {
  rooms: Array<{ id: string; blockName: string; roomNumber: string; capacity: number; occupiedBeds: number }>;
  allocations: Array<{ id: string; studentName: string; roomLabel: string; bedNumber: string; outpassStatus: string }>;
  students: Array<{ id: string; name: string }>;
  gatePasses: Array<{ id: string; passCode: string; studentName: string; className: string; purpose: string; status: string; validUntil: string }>;
}) {
  const [allocs, setAllocs] = useState(allocations);
  const [passes, setPasses] = useState(gatePasses);
  const [roomForm, setRoomForm] = useState({ blockName: "Tagore Bhawan", roomNumber: "", capacity: "4" });
  const [allocForm, setAllocForm] = useState({ roomId: rooms[0]?.id ?? "", studentId: students[0]?.id ?? "", bedNumber: "B1" });
  const [allocError, setAllocError] = useState("");
  const [transportConflict, setTransportConflict] = useState(false);

  async function createRoom(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ops/hostel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_ROOM", ...roomForm }),
    });
    if (res.ok) window.location.reload();
  }

  async function allocate(e: React.FormEvent, confirmRemoveTransport = false) {
    e.preventDefault();
    setAllocError("");
    const res = await fetch("/api/ops/hostel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ALLOCATE",
        ...allocForm,
        ...(confirmRemoveTransport ? { removeTransport: true } : {}),
      }),
    });
    if (res.ok) {
      window.location.reload();
      return;
    }
    const data = await res.json().catch(() => ({}));
    setAllocError(data.error ?? "Failed to allocate room.");
    setTransportConflict(res.status === 409);
  }

  async function toggleOutpass(id: string, current: string) {
    const next = current === "IN_HOSTEL" ? "ON_LEAVE" : "IN_HOSTEL";
    const res = await fetch("/api/ops/hostel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_OUTPASS", allocationId: id, outpassStatus: next }),
    });
    if (res.ok) {
      setAllocs((prev) => prev.map((a) => (a.id === id ? { ...a, outpassStatus: next } : a)));
    }
  }

  async function resolveGatePass(gatePassId: string, status: "APPROVED" | "REJECTED") {
    const res = await fetch("/api/ops/hostel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RESOLVE_GATEPASS", gatePassId, status }),
    });
    if (res.ok) {
      setPasses((prev) => prev.map((p) => (p.id === gatePassId ? { ...p, status } : p)));
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Add Hostel Room</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={createRoom} className="grid gap-2.5 sm:grid-cols-3">
              <Input placeholder="Block" required value={roomForm.blockName} onChange={(e) => setRoomForm({ ...roomForm, blockName: e.target.value })} />
              <Input placeholder="Room #" required value={roomForm.roomNumber} onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })} />
              <Input type="number" placeholder="Beds" required value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} />
              <Button type="submit" className="sm:col-span-3"><Plus className="h-4 w-4" /> Create Room</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Allocate Student Bed</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={(e) => allocate(e, false)} className="grid gap-2.5 sm:grid-cols-3">
              <Select value={allocForm.roomId} onChange={(e) => setAllocForm({ ...allocForm, roomId: e.target.value })}>
                {rooms.map((r) => <option key={r.id} value={r.id}>{r.blockName} #{r.roomNumber} ({r.occupiedBeds}/{r.capacity})</option>)}
              </Select>
              <Select
                value={allocForm.studentId}
                onChange={(e) => {
                  setAllocForm({ ...allocForm, studentId: e.target.value });
                  setTransportConflict(false);
                  setAllocError("");
                }}
              >
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
              <Input placeholder="Bed #" value={allocForm.bedNumber} onChange={(e) => setAllocForm({ ...allocForm, bedNumber: e.target.value })} />
              <Button type="submit" className="sm:col-span-3">Assign Bed</Button>
            </form>
            {allocError && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                <p className="font-medium text-red-700">{allocError}</p>
                {transportConflict && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={(e) => allocate(e, true)}
                    className="bg-amber-700 hover:bg-amber-800 text-white"
                  >
                    Remove Bus Transport &amp; Assign Bed
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Student Gate Pass / Outpass Approval Queue</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {passes.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No student gate passes or outpass requests yet.</p>
          ) : (
            passes.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <span className="font-semibold text-slate-900">{p.studentName}</span>
                  <span className="ml-2 text-xs text-slate-500">{p.className} · Code: {p.passCode}</span>
                  <p className="text-xs text-slate-500">{p.purpose} · Valid until {new Date(p.validUntil).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={p.status === "APPROVED" ? "success" : p.status === "REJECTED" ? "danger" : "warning"}>
                    {p.status}
                  </Badge>
                  {(p.status === "PENDING" || p.status === "APPROVED") && (
                    <>
                      {p.status === "PENDING" && (
                        <Button size="sm" onClick={() => resolveGatePass(p.id, "APPROVED")}>Approve</Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => resolveGatePass(p.id, "REJECTED")}>Reject</Button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Hostel Roll Call &amp; Outpass</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {allocs.map((a) => (
            <div key={a.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <span className="font-semibold text-slate-900">{a.studentName}</span>
                <span className="ml-2 text-xs text-slate-500">{a.roomLabel} · Bed {a.bedNumber}</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={a.outpassStatus === "IN_HOSTEL" ? "success" : "warning"}>{a.outpassStatus}</Badge>
                <Button size="sm" variant="outline" onClick={() => toggleOutpass(a.id, a.outpassStatus)}>
                  Toggle Status
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
