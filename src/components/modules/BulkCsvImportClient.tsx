"use client";

import React, { useState } from "react";
import { Download, FileSpreadsheet, Upload, CheckCircle2, AlertTriangle, Copy, Check, KeyRound } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

interface ParsedRow {
  rowNum: number;
  fullName: string;
  email: string;
  rollNumber?: string;
  className?: string;
  role?: string;
  department?: string;
  phone?: string;
  error?: string;
}

interface ImportResult {
  fullName: string;
  email: string;
  role: string;
  status: "CREATED" | "SKIPPED" | "ERROR";
  reason?: string;
}

interface RevealedCredential {
  fullName: string;
  email: string;
  role: string;
  identifier: string;
  temporaryPassword: string;
}

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function BulkCsvImportClient() {
  const [mode, setMode] = useState<"students" | "staff">("students");
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<{
    createdCount: number;
    skippedCount: number;
    errorCount: number;
    results: ImportResult[];
    importId?: string | null;
    credentialCount?: number;
  } | null>(null);
  const [revealedCredentials, setRevealedCredentials] = useState<RevealedCredential[] | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [revealError, setRevealError] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const validRows = parsedRows.filter((r) => !r.error);
  const invalidRows = parsedRows.filter((r) => Boolean(r.error));

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setSummary(null);

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length < 2) {
        setError("CSV must contain a header row and at least one data row.");
        setParsedRows([]);
        return;
      }

      const seenEmails = new Set<string>();
      const rows: ParsedRow[] = lines.slice(1).map((line, idx) => {
        const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
        const fullName = cols[0] ?? "";
        const email = (cols[1] ?? "").toLowerCase();
        const issues: string[] = [];

        if (!fullName) issues.push("Missing fullName");
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) issues.push("Invalid email");
        if (email && seenEmails.has(email)) issues.push("Duplicate email in CSV");
        if (email) seenEmails.add(email);

        if (mode === "students") {
          return {
            rowNum: idx + 2,
            fullName,
            email,
            rollNumber: cols[2] ?? "",
            className: cols[3] ?? "",
            phone: cols[4] ?? "",
            error: issues.join("; ") || undefined,
          };
        }

        const role = (cols[2] ?? "").toUpperCase();
        if (!["TEACHER", "ACCOUNTANT", "GATEKEEPER"].includes(role)) {
          issues.push("Role must be TEACHER, ACCOUNTANT, or GATEKEEPER");
        }
        return {
          rowNum: idx + 2,
          fullName,
          email,
          role,
          department: cols[3] ?? "",
          phone: cols[4] ?? "",
          error: issues.join("; ") || undefined,
        };
      });

      setParsedRows(rows);
    };
    reader.readAsText(file);
  }

  async function runImport() {
    if (validRows.length === 0) return;
    setImporting(true);
    setError("");
    setRevealedCredentials(null);
    setAdminPassword("");
    setRevealError("");
    try {
      const res = await fetch("/api/school/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: mode, rows: validRows }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Import failed");
      } else {
        setSummary(data);
      }
    } catch {
      setError("Network error while importing.");
    } finally {
      setImporting(false);
    }
  }

  async function handleRevealCredentials(e: React.FormEvent) {
    e.preventDefault();
    if (!summary?.importId || !adminPassword) return;
    setRevealError("");
    setRevealing(true);
    try {
      const res = await fetch("/api/school/import/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ importId: summary.importId, password: adminPassword }),
      });
      const data = await res.json().catch(() => ({}));
      setAdminPassword("");
      if (!res.ok) {
        setRevealError(data.error ?? "Failed to reveal credentials.");
        return;
      }
      setRevealedCredentials((data.credentials ?? []) as RevealedCredential[]);
    } catch {
      setAdminPassword("");
      setRevealError("Network error while loading credentials.");
    } finally {
      setRevealing(false);
    }
  }

  async function handleCopyCredentials() {
    if (!revealedCredentials || revealedCredentials.length === 0) return;
    const text = revealedCredentials
      .map((c) => `${c.fullName} | ${c.email} | ${c.temporaryPassword}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function downloadCredentialsReport() {
    if (!revealedCredentials || revealedCredentials.length === 0) return;
    const header = "fullName,email,role,temporaryPassword";
    const lines = revealedCredentials.map(
      (r) =>
        `"${r.fullName.replace(/"/g, '""')}","${r.email}","${r.role}","${r.temporaryPassword}"`
    );
    downloadCsv("credentials-report.csv", [header, ...lines].join("\n"));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            variant={mode === "students" ? "default" : "outline"}
            onClick={() => {
              setMode("students");
              setParsedRows([]);
              setSummary(null);
            }}
          >
            Students CSV
          </Button>
          <Button
            variant={mode === "staff" ? "default" : "outline"}
            onClick={() => {
              setMode("staff");
              setParsedRows([]);
              setSummary(null);
            }}
          >
            Staff CSV
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv(
                "students-template.csv",
                "fullName,email,rollNumber,className,phone\nAarav Sharma,aarav.sharma@school.edu,101,Class 10,+919876543210\n"
              )
            }
          >
            <Download className="h-3.5 w-3.5" /> students-template.csv
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv(
                "staff-template.csv",
                "fullName,email,role,department,phone\nMeera Nair,meera.nair@school.edu,TEACHER,Mathematics,+919876543211\n"
              )
            }
          >
            <Download className="h-3.5 w-3.5" /> staff-template.csv
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-red-600" />
            Upload {mode === "students" ? "Students" : "Staff"} CSV File
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 hover:border-red-400 hover:bg-red-50/30 transition-colors">
            <Upload className="h-7 w-7 text-slate-500" />
            <span className="mt-2 text-sm font-semibold text-slate-700">
              Click to select a `.csv` file ({mode === "students" ? "fullName,email,rollNumber,className,phone" : "fullName,email,role,department,phone"})
            </span>
            <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
          </label>

          {parsedRows.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <Badge variant="success">Valid Rows: {validRows.length}</Badge>
                  <Badge variant={invalidRows.length > 0 ? "danger" : "outline"}>
                    Invalid Rows: {invalidRows.length}
                  </Badge>
                </div>
                <Button onClick={runImport} disabled={importing || validRows.length === 0}>
                  {importing ? "Importing..." : `Import ${validRows.length} Valid Row(s)`}
                </Button>
              </div>

              <div className="max-h-80 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-600 uppercase">
                    <tr>
                      <th className="p-2.5">Row</th>
                      <th className="p-2.5">Full Name</th>
                      <th className="p-2.5">Email</th>
                      <th className="p-2.5">{mode === "students" ? "Class / Roll" : "Role / Dept"}</th>
                      <th className="p-2.5">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.map((r) => (
                      <tr key={r.rowNum} className={r.error ? "bg-red-50/60" : ""}>
                        <td className="p-2.5 text-slate-500">#{r.rowNum}</td>
                        <td className="p-2.5 font-medium text-slate-900">{r.fullName || "-"}</td>
                        <td className="p-2.5 font-mono">{r.email || "-"}</td>
                        <td className="p-2.5">
                          {mode === "students"
                            ? `${r.className || "-"} · Roll ${r.rollNumber || "Auto"}`
                            : `${r.role || "-"} · ${r.department || "General"}`}
                        </td>
                        <td className="p-2.5">
                          {r.error ? (
                            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                              <AlertTriangle className="h-3.5 w-3.5" /> {r.error}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {summary && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Import Summary</CardTitle>
              {revealedCredentials && revealedCredentials.length > 0 && (
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={handleCopyCredentials}>
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={downloadCredentialsReport}>
                    <Download className="h-3.5 w-3.5" /> Download credentials-report.csv
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Badge variant="success">Created: {summary.createdCount}</Badge>
              <Badge variant="warning">Skipped (Duplicates): {summary.skippedCount}</Badge>
              <Badge variant={summary.errorCount > 0 ? "danger" : "outline"}>
                Errors: {summary.errorCount}
              </Badge>
            </div>

            {summary.importId && (summary.credentialCount ?? 0) > 0 && !revealedCredentials && (
              <form
                onSubmit={handleRevealCredentials}
                className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs"
              >
                <p className="font-semibold text-amber-950">
                  Enter your administrator password to view temporary passwords once ({summary.credentialCount}). They will not be shown again.
                </p>
                {revealError && <p className="text-red-700 font-medium">{revealError}</p>}
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Administrator password"
                    className="h-9 flex-1 min-w-[200px] rounded-md border border-amber-300 bg-white px-3 text-slate-900"
                  />
                  <Button type="submit" size="sm" disabled={revealing || !adminPassword}>
                    <KeyRound className="h-3.5 w-3.5" />
                    {revealing ? "Revealing..." : "Reveal Credentials Once"}
                  </Button>
                </div>
              </form>
            )}

            {revealedCredentials && revealedCredentials.length > 0 && (
              <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                <p className="font-semibold text-amber-800">
                  Shown once only — these temporary passwords have been deleted from the server and will not be displayed again.
                </p>
                <div className="max-h-56 overflow-auto rounded border border-emerald-200 bg-white">
                  <table className="w-full text-left">
                    <thead className="bg-emerald-100/70 text-emerald-950">
                      <tr>
                        <th className="p-2">Name</th>
                        <th className="p-2">Email</th>
                        <th className="p-2">Temp Password</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {revealedCredentials.map((c, idx) => (
                        <tr key={`${c.email}-${idx}`}>
                          <td className="p-2 font-medium">{c.fullName}</td>
                          <td className="p-2 font-mono">{c.email}</td>
                          <td className="p-2 font-mono font-bold text-emerald-700">{c.temporaryPassword}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
