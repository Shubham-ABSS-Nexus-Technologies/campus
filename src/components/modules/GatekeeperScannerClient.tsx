"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CheckCircle2, Clock, Plus, QrCode, Search, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

interface PassRow {
  id: string;
  passCode: string;
  type: string;
  studentName: string;
  subLabel: string;
  purpose: string;
  status: string;
  validUntil: string;
  verifiedAt: string | null;
}

export function GatekeeperScannerClient({
  initialPasses,
}: {
  initialPasses: PassRow[];
}) {
  const [passes, setPasses] = useState(initialPasses);
  const [code, setCode] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"ALL" | "APPROVED" | "PENDING" | "USED">("ALL");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Live camera QR scanner state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraNote, setCameraNote] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Walk-in visitor pass modal/form
  const [visitorForm, setVisitorForm] = useState({ visitorName: "", visitorPhone: "", purpose: "", validHours: "2" });
  const [creatingVisitor, setCreatingVisitor] = useState(false);

  const pendingCount = passes.filter((p) => p.status === "PENDING").length;
  const approvedCount = passes.filter((p) => p.status === "APPROVED").length;
  const usedCount = passes.filter((p) => p.status === "USED").length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return passes.filter((p) => {
      if (tab !== "ALL" && p.status !== tab) return false;
      if (!q) return true;
      return `${p.passCode} ${p.studentName} ${p.subLabel} ${p.purpose}`.toLowerCase().includes(q);
    });
  }, [passes, tab, search]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function verifyCode(targetCode: string) {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setFeedback(null);
    const res = await fetch("/api/transport/gatepass", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passCode: clean }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback({
        ok: true,
        text: `VERIFIED: ${data.studentName} (${data.className}) cleared at gate.`,
      });
      setPasses((prev) =>
        prev.map((p) =>
          p.passCode === clean ? { ...p, status: "USED", verifiedAt: new Date().toISOString() } : p
        )
      );
      setCode("");
    } else {
      setFeedback({ ok: false, text: data.error ?? "Invalid Gate Pass" });
    }
  }

  async function updateApproval(id: string, action: "APPROVE" | "REJECT") {
    const res = await fetch("/api/transport/gatepass", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const data = await res.json();
    if (res.ok) {
      setPasses((prev) => prev.map((p) => (p.id === id ? { ...p, status: data.status } : p)));
      setFeedback({ ok: true, text: `Gate pass ${data.status.toLowerCase()}.` });
    }
  }

  async function issueVisitorPass(e: React.FormEvent) {
    e.preventDefault();
    setCreatingVisitor(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/transport/gatepass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "VISITOR", ...visitorForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error ?? "Could not issue visitor pass." });
        return;
      }
      const gp = data.gatePass;
      setPasses((prev) => [
        {
          id: gp.id,
          passCode: gp.passCode,
          type: gp.type,
          studentName: gp.visitorName ?? visitorForm.visitorName,
          subLabel: gp.visitorPhone || "Walk-in Visitor",
          purpose: gp.purpose,
          status: gp.status,
          validUntil: gp.validUntil,
          verifiedAt: null,
        },
        ...prev,
      ]);
      setVisitorForm({ visitorName: "", visitorPhone: "", purpose: "", validHours: "2" });
      setFeedback({ ok: true, text: `Visitor Pass ${gp.passCode} issued & active.` });
    } finally {
      setCreatingVisitor(false);
    }
  }

  async function startCameraScanner() {
    setCameraOpen(true);
    setCameraNote("Starting camera...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> } }).BarcodeDetector;
      if (!Detector) {
        setCameraNote("Camera ready, but automatic QR decoding is not supported in this browser. Type/scan with USB scanner below.");
        return;
      }
      const detector = new Detector({ formats: ["qr_code"] });
      setCameraNote("Point camera at Parent/Student QR code...");
      const timer = setInterval(async () => {
        if (!videoRef.current || !streamRef.current) {
          clearInterval(timer);
          return;
        }
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) {
            const scanned = codes[0].rawValue.trim().toUpperCase();
            clearInterval(timer);
            stopCameraScanner();
            setCode(scanned);
            void verifyCode(scanned);
          }
        } catch {
          // ignore frame read errors
        }
      }, 600);
    } catch {
      setCameraNote("Camera access denied or unavailable. Use manual code input or handheld USB scanner.");
    }
  }

  function stopCameraScanner() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Approved &amp; Ready</p>
              <p className="text-2xl font-bold text-emerald-700">{approvedCount}</p>
            </div>
            <ShieldCheck className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Pending Gate Approval</p>
              <p className="text-2xl font-bold text-amber-700">{pendingCount}</p>
            </div>
            <Clock className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Verified &amp; Exited</p>
              <p className="text-2xl font-bold text-slate-900">{usedCount}</p>
            </div>
            <CheckCircle2 className="h-7 w-7 text-blue-600" />
          </CardContent>
        </Card>
      </div>

      {/* Scanner + Walk-in Pass */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <QrCode className="h-5 w-5 text-blue-600" /> QR Gate Pass Scanner &amp; Verify
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                verifyCode(code);
              }}
              className="flex flex-wrap gap-2"
            >
              <Input
                placeholder="Scan or enter code (e.g. GP-XXXXXX)"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="font-mono flex-1"
              />
              <Button type="submit">
                <ShieldCheck className="h-4 w-4" /> Verify Exit
              </Button>
              {!cameraOpen ? (
                <Button type="button" variant="outline" onClick={startCameraScanner}>
                  <Camera className="h-4 w-4" /> Scan Camera
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={stopCameraScanner}>
                  <X className="h-4 w-4" /> Stop Cam
                </Button>
              )}
            </form>

            {cameraOpen && (
              <div className="rounded-xl border border-slate-200 bg-slate-950 p-3 text-center">
                <video ref={videoRef} className="mx-auto max-h-52 rounded-lg" muted playsInline />
                <p className="mt-2 text-xs text-slate-300">{cameraNote}</p>
              </div>
            )}

            {feedback && (
              <div
                className={`rounded-lg border px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
                  feedback.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <ShieldAlert className="h-4 w-4 shrink-0" />}
                {feedback.text}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-red-600" /> Issue Walk-In Visitor Pass
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={issueVisitorPass} className="grid gap-2.5 sm:grid-cols-2">
              <Input
                placeholder="Visitor Name *"
                required
                value={visitorForm.visitorName}
                onChange={(e) => setVisitorForm({ ...visitorForm, visitorName: e.target.value })}
              />
              <Input
                placeholder="Phone Number"
                value={visitorForm.visitorPhone}
                onChange={(e) => setVisitorForm({ ...visitorForm, visitorPhone: e.target.value })}
              />
              <Input
                placeholder="Purpose (Meet Principal, Courier...)"
                required
                value={visitorForm.purpose}
                onChange={(e) => setVisitorForm({ ...visitorForm, purpose: e.target.value })}
              />
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={1}
                  max={24}
                  value={visitorForm.validHours}
                  onChange={(e) => setVisitorForm({ ...visitorForm, validHours: e.target.value })}
                  className="w-24"
                  title="Valid Hours"
                />
                <Button type="submit" disabled={creatingVisitor} className="flex-1">
                  Issue Visitor Pass
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Gate Log List */}
      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle>Gate Pass Register ({filtered.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search code, student, visitor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-full sm:w-52"
              />
            </div>
            {(["ALL", "APPROVED", "PENDING", "USED"] as const).map((t) => (
              <Button key={t} size="sm" variant={tab === t ? "default" : "outline"} onClick={() => setTab(t)}>
                {t}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No gate passes match your filter.</p>
          ) : (
            filtered.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-blue-700">{p.passCode}</span>
                    <Badge variant="outline">{p.type}</Badge>
                    <span className="font-semibold text-slate-900">{p.studentName}</span>
                    <span className="text-xs text-slate-500">({p.subLabel})</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {p.purpose} · Valid until {new Date(p.validUntil).toLocaleString("en-IN")}
                    {p.verifiedAt ? ` · Verified ${new Date(p.verifiedAt).toLocaleString("en-IN")}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      p.status === "APPROVED"
                        ? "success"
                        : p.status === "PENDING"
                        ? "warning"
                        : p.status === "REJECTED"
                        ? "danger"
                        : "outline"
                    }
                  >
                    {p.status}
                  </Badge>
                  {p.status === "PENDING" && (
                    <>
                      <Button size="sm" onClick={() => updateApproval(p.id, "APPROVE")}>
                        Approve
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => updateApproval(p.id, "REJECT")}>
                        Reject
                      </Button>
                    </>
                  )}
                  {p.status === "APPROVED" && (
                    <Button size="sm" variant="outline" onClick={() => verifyCode(p.passCode)}>
                      Quick Verify
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
