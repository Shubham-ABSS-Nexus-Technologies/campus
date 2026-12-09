"use client";

import React, { useState } from "react";
import { Bus, Plus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

export function AdminTransportClient({
  routes,
  students,
  assignments,
}: {
  routes: Array<{
    id: string;
    routeName: string;
    vehicleNumber: string;
    driverName: string;
    driverPhone: string;
    tripStatus?: string;
    currentStop?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }>;
  students: Array<{ id: string; label: string }>;
  assignments: Array<{ id: string; studentName: string; routeName: string; stopName: string }>;
}) {
  const [routeForm, setRouteForm] = useState({ routeName: "", vehicleNumber: "", driverName: "", driverPhone: "", stopsText: "" });
  const [assignForm, setAssignForm] = useState({ studentId: students[0]?.id ?? "", routeId: routes[0]?.id ?? "", stopName: "Sector 12 Metro" });

  async function createRoute(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/transport/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_ROUTE", ...routeForm }),
    });
    if (res.ok) window.location.reload();
  }

  async function assignStudent(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/transport/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ASSIGN_STUDENT", ...assignForm }),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Bus className="h-5 w-5 text-amber-600" /> Add Bus Route</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={createRoute} className="grid gap-2.5 sm:grid-cols-2">
              <Input placeholder="Route Name" required value={routeForm.routeName} onChange={(e) => setRouteForm({ ...routeForm, routeName: e.target.value })} />
              <Input placeholder="Vehicle Number" required value={routeForm.vehicleNumber} onChange={(e) => setRouteForm({ ...routeForm, vehicleNumber: e.target.value })} />
              <Input placeholder="Driver Name" required value={routeForm.driverName} onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })} />
              <Input placeholder="Driver Phone" required value={routeForm.driverPhone} onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })} />
              <Input className="sm:col-span-2" placeholder="Stops (comma separated)" value={routeForm.stopsText} onChange={(e) => setRouteForm({ ...routeForm, stopsText: e.target.value })} />
              <Button type="submit" className="sm:col-span-2"><Plus className="h-4 w-4" /> Create Route</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Assign Student to Bus</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={assignStudent} className="space-y-3">
              <Select value={assignForm.studentId} onChange={(e) => setAssignForm({ ...assignForm, studentId: e.target.value })}>
                {students.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </Select>
              <Select value={assignForm.routeId} onChange={(e) => setAssignForm({ ...assignForm, routeId: e.target.value })}>
                {routes.map((r) => <option key={r.id} value={r.id}>{r.routeName} ({r.vehicleNumber})</option>)}
              </Select>
              <Input placeholder="Pickup Stop Name" required value={assignForm.stopName} onChange={(e) => setAssignForm({ ...assignForm, stopName: e.target.value })} />
              <Button type="submit" className="w-full">Assign Transport</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Active Routes &amp; Student Allocations</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {routes.map((r) => (
            <div key={r.id} className="py-2.5 flex flex-wrap justify-between items-center gap-2 text-sm">
              <div>
                <strong>{r.routeName}</strong> · {r.vehicleNumber} (Driver: {r.driverName})
                {r.currentStop && <span className="ml-2 text-xs text-slate-500">· Stop: {r.currentStop}</span>}
              </div>
              <div className="flex items-center gap-2">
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
            <div key={a.id} className="py-2 flex justify-between text-xs text-slate-600">
              <span><strong>{a.studentName}</strong> → {a.routeName}</span>
              <span>Stop: {a.stopName}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
