"use client";

import React, { useState } from "react";
import { Bus, Play, Square } from "lucide-react";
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
  }>;
}) {
  const [tripActive, setTripActive] = useState<Record<string, boolean>>({});
  const [checkedStops, setCheckedStops] = useState<Record<string, boolean>>({});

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
              <div className="flex items-center gap-2">
                <Badge variant={active ? "success" : "outline"}>{active ? "IN TRANSIT" : "IDLE"}</Badge>
                <Button
                  size="sm"
                  variant={active ? "destructive" : "default"}
                  onClick={() => setTripActive({ ...tripActive, [r.id]: !active })}
                >
                  {active ? <><Square className="h-3.5 w-3.5" /> End Trip</> : <><Play className="h-3.5 w-3.5" /> Start Trip</>}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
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
