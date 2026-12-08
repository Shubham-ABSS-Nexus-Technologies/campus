"use client";

import React, { useState } from "react";
import { QrCode, ShieldCheck } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Badge } from "@/components/ui/primitives";

export function GatekeeperScannerClient({
  initialPasses,
}: {
  initialPasses: Array<{ id: string; passCode: string; studentName: string; purpose: string; status: string }>;
}) {
  const [passes, setPasses] = useState(initialPasses);
  const [code, setCode] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  async function verifyCode(targetCode: string) {
    setFeedback(null);
    const res = await fetch("/api/transport/gatepass", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passCode: targetCode }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback({
        ok: true,
        text: `VERIFIED: ${data.studentName} (${data.className}) cleared for exit.`,
      });
      setPasses((prev) =>
        prev.map((p) => (p.passCode === targetCode.toUpperCase() ? { ...p, status: "USED" } : p))
      );
      setCode("");
    } else {
      setFeedback({ ok: false, text: data.error ?? "Invalid Gate Pass" });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="h-5 w-5 text-blue-600" />
          QR Gate Pass Verification
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verifyCode(code);
          }}
          className="flex gap-2 max-w-md"
        >
          <Input
            placeholder="Scan or enter code (e.g. GP-XXXXXX)"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="font-mono"
          />
          <Button type="submit">
            <ShieldCheck className="h-4 w-4" /> Verify
          </Button>
        </form>

        {feedback && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${
              feedback.ok
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="divide-y divide-slate-100">
          {passes.map((p) => (
            <div key={p.id} className="flex items-center justify-between py-2.5 text-sm">
              <div>
                <span className="font-mono font-bold text-blue-700">{p.passCode}</span>
                <span className="ml-2 font-semibold text-slate-900">{p.studentName}</span>
                <span className="ml-2 text-xs text-slate-500">({p.purpose})</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={p.status === "APPROVED" ? "success" : "outline"}>{p.status}</Badge>
                {p.status === "APPROVED" && (
                  <Button size="sm" variant="outline" onClick={() => verifyCode(p.passCode)}>
                    Quick Verify
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
