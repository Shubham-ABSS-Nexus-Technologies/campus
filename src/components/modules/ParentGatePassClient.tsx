"use client";

import React, { useState } from "react";
import { QrCode, Plus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

export function ParentGatePassClient({
  childrenList,
  initialPasses,
}: {
  childrenList: Array<{ id: string; label: string }>;
  initialPasses: Array<{ id: string; passCode: string; studentName: string; purpose: string; status: string; validUntil: string }>;
}) {
  const [passes, setPasses] = useState(initialPasses);
  const [studentId, setStudentId] = useState(childrenList[0]?.id ?? "");
  const [purpose, setPurpose] = useState("");

  async function requestPass(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/transport/gatepass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, purpose, validHours: 4 }),
    });
    if (res.ok) {
      const data = await res.json();
      setPasses((prev) => [
        {
          id: data.gatePass.id,
          passCode: data.gatePass.passCode,
          studentName: childrenList.find((c) => c.id === studentId)?.label ?? "Ward",
          purpose,
          status: data.gatePass.status,
          validUntil: data.gatePass.validUntil,
        },
        ...prev,
      ]);
      setPurpose("");
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Request Early-Leave Pass</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={requestPass} className="grid gap-3 sm:grid-cols-3">
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              {childrenList.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
            <Input placeholder="Reason (e.g. Medical Appointment)" required value={purpose} onChange={(e) => setPurpose(e.target.value)} />
            <Button type="submit"><Plus className="h-4 w-4" /> Generate QR Pass</Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {passes.map((p) => (
          <Card key={p.id}>
            <CardContent className="p-5 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-bold text-slate-900">{p.studentName}</p>
                <p className="text-xs text-slate-600">{p.purpose}</p>
                <p className="font-mono text-sm font-bold text-blue-700">{p.passCode}</p>
                <Badge variant={p.status === "APPROVED" ? "success" : "outline"}>{p.status}</Badge>
              </div>
              <div className="flex h-20 w-20 flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-slate-700">
                <QrCode className="h-10 w-10" />
                <span className="text-[9px] font-mono mt-1">{p.passCode}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
