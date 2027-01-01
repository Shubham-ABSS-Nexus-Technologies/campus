"use client";

import React, { useState } from "react";
import { Download, Fingerprint, HardDrive, MessageCircle, RefreshCw } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Badge } from "@/components/ui/primitives";

export function AdminIntegrationsClient({
  biometricKeyPrefix,
  storageConfigured,
  whatsappConfigured,
  whatsappEnabled,
}: {
  biometricKeyPrefix: string;
  storageConfigured: boolean;
  whatsappConfigured: boolean;
  whatsappEnabled: boolean;
}) {
  const [bioKey, setBioKey] = useState("");
  const [keyPrefix, setKeyPrefix] = useState(biometricKeyPrefix);
  const [fromDate, setFromDate] = useState("2026-01-01");
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [punchCode, setPunchCode] = useState("SR-2026-001");
  const [punchResult, setPunchResult] = useState("");

  async function regenerateKey() {
    const res = await fetch("/api/integrations/biometric", { method: "PATCH" });
    if (res.ok) {
      const data = await res.json();
      setBioKey(data.biometricApiKey);
      if (data.keyPrefix) setKeyPrefix(data.keyPrefix);
    }
  }

  async function simulatePunch(e: React.FormEvent) {
    e.preventDefault();
    setPunchResult("");
    const res = await fetch("/api/integrations/biometric", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-school-api-key": bioKey,
      },
      body: JSON.stringify({
        deviceId: "GATE-BIO-01",
        cardOrEmpCode: punchCode,
        punchTime: new Date().toISOString(),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setPunchResult(`Punch Recorded: ${data.matchedType} — ${data.name} marked ${data.status}`);
    } else {
      setPunchResult(`Error: ${data.error}`);
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Tally Prime Export */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-blue-600" /> Tally Prime XML &amp; CSV Export
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-slate-600">
            Export Receipt Vouchers (Fees) and Payment Vouchers (Expenses) directly into Tally Prime.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/api/fees/tally-export?from=${fromDate}&to=${toDate}&format=xml`}>
              <Button size="sm"><Download className="h-4 w-4" /> Download Tally XML</Button>
            </a>
            <a href={`/api/fees/tally-export?from=${fromDate}&to=${toDate}&format=csv`}>
              <Button size="sm" variant="outline"><Download className="h-4 w-4" /> Download CSV Ledger</Button>
            </a>
          </div>
        </CardContent>
      </Card>

      {/* Biometric / RFID Machine Webhook */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Fingerprint className="h-5 w-5 text-emerald-600" /> Biometric / RFID Webhook
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <Input
              value={bioKey || (keyPrefix ? `${keyPrefix}••••••••••••` : "Click Rotate Key")}
              readOnly
              className="font-mono text-xs"
            />
            <Button size="sm" variant="outline" onClick={regenerateKey}>
              <RefreshCw className="h-3.5 w-3.5" /> Rotate
            </Button>
          </div>
          <form onSubmit={simulatePunch} className="flex gap-2">
            <Input
              placeholder="Adm # or Emp Code (e.g. SR-2026-001)"
              value={punchCode}
              onChange={(e) => setPunchCode(e.target.value)}
            />
            <Button type="submit" size="sm" disabled={!bioKey}>Simulate Punch</Button>
          </form>
          {punchResult && (
            <p className="rounded bg-emerald-50 p-2 text-xs font-medium text-emerald-800">{punchResult}</p>
          )}
        </CardContent>
      </Card>

      {/* Cloud Storage Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-indigo-600" /> Cloud Storage (R2 / S3)
          </CardTitle>
          <Badge variant={storageConfigured ? "success" : "warning"}>
            {storageConfigured ? "Cloudflare R2 / S3 Active" : "Local Fallback Mode"}
          </Badge>
        </CardHeader>
        <CardContent className="text-xs text-slate-600">
          When <code>S3_ENDPOINT</code>, <code>S3_BUCKET</code>, and credentials are configured in environment variables, uploads stream directly via SigV4 presigned URLs.
        </CardContent>
      </Card>

      {/* WhatsApp Cloud API Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-emerald-600" /> Meta WhatsApp Cloud API
          </CardTitle>
          <Badge variant={whatsappConfigured ? "success" : "warning"}>
            {whatsappConfigured ? "Live API Active" : "Mock Fallback Mode"}
          </Badge>
        </CardHeader>
        <CardContent className="text-xs text-slate-600 space-y-1">
          <p>School WhatsApp Alerts: <strong>{whatsappEnabled ? "Enabled" : "Disabled (enable in Settings)"}</strong></p>
          <p>Sends instant Absent, Fee Receipt, Gate Pass, and Infirmary alerts.</p>
        </CardContent>
      </Card>
    </div>
  );
}
