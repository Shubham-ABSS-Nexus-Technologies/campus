"use client";

import React, { useState } from "react";
import { AlertTriangle, Bus, Plus, Trash2 } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export function AdminTransportClient({
  routes,
  students,
  assignments: initialAssignments,
}: {
  routes: Array<{
    id: string;
    routeName: string;
    vehicleNumber: string;
    driverName: string;
    driverPhone: string;
    monthlyFee: number;
    tripStatus?: string;
    currentStop?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }>;
  students: Array<{ id: string; label: string; isHostelResident: boolean }>;
  assignments: Array<{
    id: string;
    studentName: string;
    routeName: string;
    stopName: string;
    pickupTime: string;
    monthlyFee: number;
  }>;
}) {
  const [assignments, setAssignments] = useState(initialAssignments);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const [routeForm, setRouteForm] = useState({
    routeName: "",
    vehicleNumber: "",
    driverName: "",
    driverPhone: "",
    monthlyFee: "500",
    stopsText: "",
  });

  const firstEligible = students.find((s) => !s.isHostelResident) ?? students[0];
  const [assignForm, setAssignForm] = useState({
    studentId: firstEligible?.id ?? "",
    routeId: routes[0]?.id ?? "",
    stopName: "Main Chowk",
    pickupTime: "07:30",
    monthlyFee: String(routes[0]?.monthlyFee ?? 500),
    generateInvoice: true,
  });

  const selectedStudent = students.find((s) => s.id === assignForm.studentId);

  async function createRoute(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    setMsg("");
    const res = await fetch("/api/transport/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_ROUTE", ...routeForm }),
    });
    if (res.ok) {
      window.location.reload();
    } else {
      const d = await res.json();
      setErrMsg(d.error ?? "Failed to create bus route.");
    }
  }

  async function assignStudent(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    setMsg("");
    const res = await fetch("/api/transport/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ASSIGN_STUDENT", ...assignForm }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrMsg(data.error ?? "Failed to assign transport.");
      return;
    }
    setMsg(
      data.invoice
        ? `Transport assigned & Monthly Transport Fee bill (${data.invoice.invoiceNumber}) added to student ledger!`
        : "Transport assigned cleanly."
    );
    window.location.reload();
  }

  async function removeAssignment(id: string) {
    const res = await fetch(`/api/transport/routes?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setAssignments((prev) => prev.filter((a) => a.id !== id));
      setMsg("Student transport assignment removed.");
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-xs font-medium text-red-700">
          {errMsg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bus className="h-5 w-5 text-amber-600" /> Add Bus Route &amp; Monthly Fee
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={createRoute} className="grid gap-2.5 sm:grid-cols-2">
              <Input
                placeholder="Route Name (e.g. Route R-01)"
                required
                value={routeForm.routeName}
                onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })}
              />
              <Input
                placeholder="Vehicle Number"
                required
                value={routeForm.vehicleNumber}
                onChange={(e) => setRouteForm({ ...routeForm, vehicleNumber: e.target.value })}
              />
              <Input
                placeholder="Driver Name"
                required
                value={routeForm.driverName}
                onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })}
              />
              <Input
                placeholder="Driver Phone"
                required
                value={routeForm.driverPhone}
                onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })}
              />
              <Input
                type="number"
                min="0"
                placeholder="Monthly Route Fee (₹)"
                required
                value={routeForm.monthlyFee}
                onChange={(e) => setRouteForm({ ...routeForm, monthlyFee: e.target.value })}
              />
              <Input
                placeholder="Stops (comma separated)"
                value={routeForm.stopsText}
                onChange={(e) => setRouteForm({ ...routeForm, stopsText: e.target.value })}
              />
              <Button type="submit" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> Create Route
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assign Student to Bus (Auto Transport Fee)</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={assignStudent} className="space-y-3">
              <Select
                value={assignForm.studentId}
                onChange={(e) => setAssignForm({ ...assignForm, studentId: e.target.value })}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} {s.isHostelResident ? " [HOSTEL RESIDENT]" : ""}
                  </option>
                ))}
              </Select>

              {selectedStudent?.isHostelResident && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Hostel Resident: Ye student hostel mein rehta hai, isliye isko Transport assign nahi ho sakta.
                </div>
              )}

              <Select
                value={assignForm.routeId}
                onChange={(e) => {
                  const rid = e.target.value;
                  const r = routes.find((x) => x.id === rid);
                  setAssignForm({
                    ...assignForm,
                    routeId: rid,
                    monthlyFee: String(r?.monthlyFee ?? assignForm.monthlyFee),
                  });
                }}
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.routeName} ({r.vehicleNumber}) — {formatCurrencyINR(r.monthlyFee)}/mo
                  </option>
                ))}
              </Select>

              <div className="grid grid-cols-3 gap-2">
                <Input
                  placeholder="Pickup Stop"
                  required
                  value={assignForm.stopName}
                  onChange={(e) => setAssignForm({ ...assignForm, stopName: e.target.value })}
                />
                <Input
                  placeholder="Pickup Time"
                  required
                  value={assignForm.pickupTime}
                  onChange={(e) => setAssignForm({ ...assignForm, pickupTime: e.target.value })}
                />
                <Input
                  type="number"
                  min="0"
                  placeholder="Fee ₹/mo"
                  required
                  value={assignForm.monthlyFee}
                  onChange={(e) => setAssignForm({ ...assignForm, monthlyFee: e.target.value })}
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={assignForm.generateInvoice}
                  onChange={(e) => setAssignForm({ ...assignForm, generateInvoice: e.target.checked })}
                />
                Auto-add Monthly Transport Fee bill to Student Fee Desk now
              </label>

              <Button
                type="submit"
                className="w-full"
                disabled={Boolean(selectedStudent?.isHostelResident) || routes.length === 0}
              >
                Assign Transport &amp; Fee
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Routes &amp; Student Allocations ({assignments.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {routes.map((r) => (
            <div key={r.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2 text-sm">
              <div>
                <strong>{r.routeName}</strong> · {r.vehicleNumber} (Driver: {r.driverName} · {r.driverPhone})
                {r.currentStop && <span className="ml-2 text-xs text-slate-500">· Stop: {r.currentStop}</span>}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="success">{formatCurrencyINR(r.monthlyFee)}/mo</Badge>
                <Badge variant={r.tripStatus === "IN_TRANSIT" ? "success" : "outline"}>{r.tripStatus ?? "Active"}</Badge>
                {r.latitude && r.longitude && (
                  <a
                    href={`https://maps.google.com/?q=${r.latitude},${r.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Map ({r.latitude.toFixed(3)}, {r.longitude.toFixed(3)})
                  </a>
                )}
              </div>
            </div>
          ))}
          {assignments.map((a) => (
            <div key={a.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2 text-xs text-slate-600">
              <span>
                <strong>{a.studentName}</strong> → {a.routeName} · Stop: {a.stopName} ({a.pickupTime})
              </span>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{formatCurrencyINR(a.monthlyFee)}/mo</Badge>
                <button
                  type="button"
                  onClick={() => removeAssignment(a.id)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                  title="Remove Transport"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
