"use client";

import React, { useState } from "react";
import { FileBadge, Printer, QrCode, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { ModalPortal } from "@/components/ui/ScreenModal";

interface CertRow {
  id: string;
  certificateNo: string;
  type: string;
  issuedAt: string;
  studentName: string;
  admissionNumber: string;
  dob: string;
  className: string;
  bloodGroup: string;
  remarks: string;
}

export function CertificatesClient({
  school,
  students,
  initialCertificates,
}: {
  school: { name: string; address: string; affiliationNo: string; principalSignature: string };
  students: Array<{ id: string; name: string; admissionNumber: string; rollNumber: number; dob: string; className: string; bloodGroup: string }>;
  initialCertificates: CertRow[];
}) {
  const [certs] = useState(initialCertificates);
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [type, setType] = useState("TRANSFER_CERTIFICATE");
  const [remarks, setRemarks] = useState("Good moral character and conduct.");
  const [preview, setPreview] = useState<CertRow | null>(null);

  async function issueCert(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, type, remarks }),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><FileBadge className="h-5 w-5 text-blue-600" /> Issue Official Document</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={issueCert} className="grid gap-3 sm:grid-cols-4">
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.className})</option>)}
            </Select>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="TRANSFER_CERTIFICATE">Transfer Certificate (TC)</option>
              <option value="BONAFIDE">Bonafide Certificate</option>
              <option value="ID_CARD">Student ID Card (QR)</option>
            </Select>
            <Input placeholder="Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            <Button type="submit">Generate &amp; Log</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Issued Certificates &amp; IDs ({certs.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {certs.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <span className="font-mono font-bold text-blue-700">{c.certificateNo}</span>
                <span className="ml-2 font-semibold text-slate-900">{c.studentName}</span>
                <span className="ml-2 text-xs text-slate-500">({c.className})</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{c.type.replace("_", " ")}</Badge>
                <Button size="sm" variant="outline" onClick={() => setPreview(c)}>
                  <Printer className="h-3.5 w-3.5" /> Print PDF
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {preview && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 overflow-y-auto print:bg-white print:p-0">
          <div className="my-auto w-full max-w-lg rounded-xl bg-white p-8 shadow-2xl border-2 border-slate-800 space-y-5 print:shadow-none">
            <div className="flex justify-between items-center print:hidden">
              <span className="text-xs font-bold uppercase text-slate-500">Document Preview</span>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print / PDF</Button>
                <button onClick={() => setPreview(null)} className="cursor-pointer"><X className="h-5 w-5" /></button>
              </div>
            </div>

            <div className="text-center border-b-2 border-slate-800 pb-3">
              <h2 className="text-xl font-bold uppercase text-slate-900">{school.name}</h2>
              <p className="text-xs text-slate-500">{school.address} · Affiliation: {school.affiliationNo}</p>
            </div>

            {preview.type === "ID_CARD" ? (
              <div className="flex items-center justify-between rounded-xl border border-slate-300 bg-slate-50 p-5">
                <div className="space-y-1 text-xs">
                  <p className="text-base font-bold text-slate-900">{preview.studentName}</p>
                  <p>Adm No: <strong>{preview.admissionNumber}</strong></p>
                  <p>Class: <strong>{preview.className}</strong></p>
                  <p>DOB: <strong>{preview.dob}</strong> · Blood: <strong>{preview.bloodGroup}</strong></p>
                </div>
                <div className="flex flex-col items-center">
                  <QrCode className="h-16 w-16 text-slate-800" />
                  <span className="font-mono text-[10px]">{preview.certificateNo}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-sm leading-relaxed text-slate-800">
                <div className="text-center">
                  <span className="rounded border border-slate-800 px-3 py-1 text-xs font-bold uppercase">
                    {preview.type === "TRANSFER_CERTIFICATE" ? "Transfer Certificate" : "Bonafide Certificate"}
                  </span>
                </div>
                <p className="text-xs text-slate-500">Certificate No: <strong>{preview.certificateNo}</strong> · Date: <strong>{preview.issuedAt}</strong></p>
                <p>
                  This is to certify that <strong>{preview.studentName}</strong> (Admission No.{" "}
                  <strong>{preview.admissionNumber}</strong>, DOB: <strong>{preview.dob}</strong>) is/was a bonafide student of{" "}
                  <strong>{preview.className}</strong> at {school.name}.
                </p>
                <p className="text-xs text-slate-600"><strong>Remarks:</strong> {preview.remarks}</p>
              </div>
            )}

            <div className="pt-8 flex justify-between text-xs text-slate-600 border-t">
              <span>Date: {preview.issuedAt}</span>
              <span className="font-semibold">{school.principalSignature}</span>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
