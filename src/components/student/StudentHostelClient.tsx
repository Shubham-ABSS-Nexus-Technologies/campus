"use client";

import React, { useState } from "react";
import { Building2, QrCode, Send, Utensils } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface GatePassRow {
  id: string;
  reason: string;
  status: string;
  outTime: string;
  qrToken: string;
}

export function StudentHostelClient({
  roomInfo,
  passes,
}: {
  roomInfo: { hostelName: string; roomNo: string; bedNo: string; messPlan: string } | null;
  passes: GatePassRow[];
}) {
  const [activeTab, setActiveTab] = useState("room");
  const [passList, setPassList] = useState(passes);
  const [passReason, setPassReason] = useState("");
  const [passType, setPassType] = useState("DAY_OUTPASS");
  const [outDate, setOutDate] = useState(new Date().toISOString().slice(0, 10));
  const [msg, setMsg] = useState("");

  const tabs = [
    { id: "room", label: "Room & Mess Info" },
    { id: "apply", label: "Apply Gate Pass" },
    { id: "passes", label: "My Passes", badge: passList.length || undefined },
  ];

  async function handleApplyPass(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/transport/gatepass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        purpose: `[${passType}] ${passReason} (${outDate})`,
        validHours: 12,
      }),
    });
    const data = await res.json();
    if (res.ok && data.gatePass) {
      const gp = data.gatePass;
      setPassList((prev) => [
        {
          id: gp.id,
          reason: gp.purpose,
          status: gp.status,
          outTime: new Date(gp.validUntil).toLocaleDateString("en-IN"),
          qrToken: gp.passCode,
        },
        ...prev,
      ]);
      setPassReason("");
      setMsg(`Gate Pass ${gp.passCode} saved & ready for Gatekeeper verification.`);
      setActiveTab("passes");
    } else {
      setMsg(data.error ?? "Failed to create gate pass.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hostel &amp; Gate Pass</h1>
        <p className="text-sm text-slate-500">
          Hostel allotment, mess menu, and digital QR outpass management.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {activeTab === "room" && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-red-600" />
                Room Allocation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {roomInfo ? (
                <>
                  <div className="flex justify-between"><span className="text-slate-500">Hostel Block</span><span className="font-semibold">{roomInfo.hostelName}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Room Number</span><span className="font-semibold">{roomInfo.roomNo}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Bed / Seat</span><span className="font-semibold">{roomInfo.bedNo}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Status</span><Badge variant="success">ACTIVE</Badge></div>
                </>
              ) : (
                <div className="py-3 text-xs text-slate-500 space-y-2">
                  <Badge variant="warning">NOT ALLOTTED</Badge>
                  <p>No hostel room has been allotted to your profile yet. Contact the Hostel Warden or Admin Office for room allocation.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Utensils className="h-5 w-5 text-red-600" />
                Mess Plan &amp; Allocation Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-slate-600">
              {roomInfo ? (
                <>
                  <p className="text-sm font-semibold text-slate-900">{roomInfo.messPlan}</p>
                  <p>Contact the Hostel Warden for weekly mess timings and menu circulars.</p>
                </>
              ) : (
                <p>Mess dining enrollment activates automatically once your hostel room is allotted.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "apply" && (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle>Request Hostel / Campus Gate Pass</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleApplyPass} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Pass Type</label>
                <Select value={passType} onChange={(e) => setPassType(e.target.value)}>
                  <option value="DAY_OUTPASS">Day Outpass (City Visit)</option>
                  <option value="WEEKEND_HOME">Weekend Home Visit</option>
                  <option value="MEDICAL">Medical / Emergency</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Out Date</label>
                <Input type="date" required value={outDate} onChange={(e) => setOutDate(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Reason / Destination</label>
                <Input
                  required
                  placeholder="Visiting local guardian / medical checkup..."
                  value={passReason}
                  onChange={(e) => setPassReason(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full">
                <Send className="h-4 w-4" /> Submit Gate Pass
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "passes" && (
        <div className="space-y-3">
          {passList.length > 0 ? (
            passList.map((p) => (
              <Card key={p.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <QrCode className="h-4 w-4 text-red-600" />
                      <span className="text-sm font-bold text-slate-900">{p.reason}</span>
                      <Badge variant={p.status === "APPROVED" ? "success" : "warning"}>{p.status}</Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      Date: {p.outTime} · Token: <code className="font-mono text-slate-700">{p.qrToken}</code>
                    </p>
                  </div>
                  <Badge variant="outline">Show QR at Main Gate</Badge>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No active gate passes. Use &ldquo;Apply Gate Pass&rdquo; to request one.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
