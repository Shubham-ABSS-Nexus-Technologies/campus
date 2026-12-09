"use client";

import React, { useState } from "react";
import { Bus, MapPin, Navigation, Play, Square } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export function DriverClient({
  routes,
}: {
  routes: Array<{
    id: string;
    routeName: string;
    vehicleNumber: string;
    driverName: string;
    stops: Array<{ name: string; pickupTime: string; dropTime: string }>;
    studentCount: number;
    tripStatus?: string;
    currentStop?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }>;
}) {
  const [tripActive, setTripActive] = useState<Record<string, boolean>>(
    Object.fromEntries(routes.map((r) => [r.id, r.tripStatus === "IN_TRANSIT"]))
  );
  const [checkedStops, setCheckedStops] = useState<Record<string, boolean>>({});
  const [gpsStatus, setGpsStatus] = useState<Record<string, string>>({});

  async function pushGps(routeId: string, lat: number, lng: number, stopName: string, status: string) {
    const res = await fetch("/api/transport/gps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        routeId,
        latitude: lat,
        longitude: lng,
        speed: status === "IN_TRANSIT" ? 32 : 0,
        currentStop: stopName,
        tripStatus: status,
      }),
    });
    if (res.ok) {
      setGpsStatus((prev) => ({
        ...prev,
        [routeId]: `Pinged ${lat.toFixed(4)}, ${lng.toFixed(4)} @ ${stopName}`,
      }));
    }
  }

  function broadcastBrowserGps(r: (typeof routes)[number]) {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      void pushGps(
        r.id,
        pos.coords.latitude,
        pos.coords.longitude,
        r.stops[0]?.name ?? "En Route",
        "IN_TRANSIT"
      );
      setTripActive((prev) => ({ ...prev, [r.id]: true }));
    });
  }

  function simulateNextStop(r: (typeof routes)[number]) {
    const stop = r.stops[1]?.name ?? r.stops[0]?.name ?? "Sector 12 Metro";
    const lat = 28.5921 + (Math.random() - 0.5) * 0.01;
    const lng = 77.046 + (Math.random() - 0.5) * 0.01;
    setTripActive((prev) => ({ ...prev, [r.id]: true }));
    void pushGps(r.id, lat, lng, stop, "IN_TRANSIT");
  }

  return (
    <div className="space-y-4">
      {routes.map((r) => {
        const active = tripActive[r.id] ?? false;
        return (
          <Card key={r.id}>
            <CardHeader className="flex-wrap">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Bus className="h-5 w-5 text-amber-600" />
                  {r.routeName}
                </CardTitle>
                <p className="text-xs text-slate-500">
                  {r.vehicleNumber} · Driver: {r.driverName} · {r.studentCount} assigned students
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={active ? "success" : "outline"}>{active ? "IN_TRANSIT" : "IDLE"}</Badge>
                <Button size="sm" variant="outline" onClick={() => broadcastBrowserGps(r)}>
                  <Navigation className="h-3.5 w-3.5" /> Broadcast GPS
                </Button>
                <Button size="sm" variant="outline" onClick={() => simulateNextStop(r)}>
                  <MapPin className="h-3.5 w-3.5" /> Simulate Stop GPS
                </Button>
                <Button
                  size="sm"
                  variant={active ? "destructive" : "default"}
                  onClick={() => {
                    const next = !active;
                    setTripActive({ ...tripActive, [r.id]: next });
                    void pushGps(
                      r.id,
                      r.latitude ?? 28.5921,
                      r.longitude ?? 77.046,
                      r.stops[0]?.name ?? "Campus Gate",
                      next ? "IN_TRANSIT" : "COMPLETED"
                    );
                  }}
                >
                  {active ? <><Square className="h-3.5 w-3.5" /> End Trip</> : <><Play className="h-3.5 w-3.5" /> Start Trip</>}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {gpsStatus[r.id] && (
                <p className="rounded bg-emerald-50 p-2 text-xs font-medium text-emerald-800">{gpsStatus[r.id]}</p>
              )}
              {r.stops.map((st, i) => {
                const key = `${r.id}-${i}`;
                return (
                  <label key={key} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checkedStops[key] ?? false}
                        onChange={() => setCheckedStops({ ...checkedStops, [key]: !(checkedStops[key] ?? false) })}
                      />
                      <span className="font-medium text-slate-900">{st.name}</span>
                    </div>
                    <span className="text-xs text-slate-500">Pickup {st.pickupTime} · Drop {st.dropTime}</span>
                  </label>
                );
              })}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
