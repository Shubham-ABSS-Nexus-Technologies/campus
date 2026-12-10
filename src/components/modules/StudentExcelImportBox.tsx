"use client";

import React, { useState } from "react";
import * as XLSX from "xlsx";
import { Download, FileSpreadsheet, Upload, CheckCircle2, AlertCircle } from "lucide-react";
import { Badge, Button, Select } from "@/components/ui/primitives";

interface SectionOption {
  id: string;
  label: string;
}

interface ParsedPreviewRow {
  rowNum: number;
  firstName: string;
  lastName: string;
  email: string;
  dob: string;
  gender: string;
  bloodGroup: string;
  valid: boolean;
}

function formatExcelDate(val: unknown): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "number") {
    // Excel serial date
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return String(val ?? "").trim();
}

export function StudentExcelImportBox({
  sections,
  onSuccess,
}: {
  sections: SectionOption[];
  onSuccess?: (importedCount: number) => void;
}) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedPreviewRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [rowErrors, setRowErrors] = useState<string[]>([]);

  function downloadTemplate() {
    const templateRows = [
      {
        firstName: "Aarav",
        lastName: "Sharma",
        email: "aarav.sharma@sunrise.com",
        dob: "2012-03-10",
        gender: "MALE",
        bloodGroup: "A+",
      },
      {
        firstName: "Meera",
        lastName: "Nair",
        email: "meera.nair@sunrise.com",
        dob: "2012-07-21",
        gender: "FEMALE",
        bloodGroup: "O+",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(templateRows);
    ws["!cols"] = [
      { wch: 15 },
      { wch: 15 },
      { wch: 28 },
      { wch: 14 },
      { wch: 10 },
      { wch: 12 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, "CampusCore-Students-Format.xlsx");
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setStatusMsg(null);
    setRowErrors([]);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array", cellDates: true });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        setStatusMsg({ type: "err", text: "No worksheet found in file." });
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets[firstSheet],
        { defval: "" }
      );

      const mapped: ParsedPreviewRow[] = rawRows.map((r, idx) => {
        // Support flexible header casing/spacing
        const norm: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(r)) {
          norm[k.toLowerCase().replace(/[^a-z0-9]/g, "")] = v;
        }
        const firstName = String(norm.firstname ?? norm.first ?? "").trim();
        const lastName = String(norm.lastname ?? norm.last ?? "").trim();
        const email = String(norm.email ?? norm.studentemail ?? "").trim();
        const dob = formatExcelDate(norm.dob ?? norm.dateofbirth ?? "");
        const gender = String(norm.gender ?? "MALE").trim().toUpperCase() || "MALE";
        const bloodGroup = String(norm.bloodgroup ?? norm.blood ?? "").trim();

        const valid = Boolean(firstName && lastName && email.includes("@") && dob);
        return {
          rowNum: idx + 2,
          firstName,
          lastName,
          email,
          dob,
          gender,
          bloodGroup,
          valid,
        };
      });

      setRows(mapped);
      if (mapped.length === 0) {
        setStatusMsg({ type: "err", text: "File has no student rows." });
      }
    } catch {
      setStatusMsg({ type: "err", text: "Could not read Excel/CSV file. Please use the sample format." });
    }
  }

  async function handleImport() {
    if (!sectionId || rows.length === 0) return;
    setImporting(true);
    setStatusMsg(null);
    setRowErrors([]);

    const validRows = rows.filter((r) => r.valid);
    if (validRows.length === 0) {
      setStatusMsg({ type: "err", text: "No valid rows to import. Check required columns." });
      setImporting(false);
      return;
    }

    const csvText = [
      "firstName,lastName,email,dob,gender,bloodGroup",
      ...validRows.map(
        (r) =>
          `${r.firstName},${r.lastName},${r.email},${r.dob},${r.gender},${r.bloodGroup}`
      ),
    ].join("\n");

    try {
      const res = await fetch("/api/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionId, csvText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: "err", text: data.error ?? "Import failed." });
        return;
      }

      setStatusMsg({
        type: "ok",
        text: `Successfully imported ${data.importedCount} student(s) with auto-generated Roll Numbers!`,
      });
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        setRowErrors(data.errors);
      }
      if (onSuccess) onSuccess(data.importedCount);
    } catch {
      setStatusMsg({ type: "err", text: "Network error during import." });
    } finally {
      setImporting(false);
    }
  }

  const validCount = rows.filter((r) => r.valid).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Target Class &amp; Section</label>
          <Select
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            className="w-64 bg-white"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
          <Download className="h-4 w-4" />
          Download Excel Format (.xlsx)
        </Button>
      </div>

      {/* Column Format Guide */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
        <span className="font-semibold text-slate-800">Excel Columns Format: </span>
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
          firstName
        </code>{" "}
        ·{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
          lastName
        </code>{" "}
        ·{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
          email
        </code>{" "}
        ·{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
          dob (YYYY-MM-DD)
        </code>{" "}
        ·{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
          gender (MALE/FEMALE/OTHER)
        </code>{" "}
        ·{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
          bloodGroup (optional)
        </code>
      </div>

      {/* Excel / CSV File Upload Picker */}
      <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center hover:border-red-400 hover:bg-red-50/30 transition-colors cursor-pointer">
        <FileSpreadsheet className="h-8 w-8 text-emerald-600" />
        <div className="text-sm font-semibold text-slate-800">
          {fileName ? `Selected: ${fileName}` : "Click to Upload Excel (.xlsx / .xls) or .csv File"}
        </div>
        <p className="text-xs text-slate-500">
          Supports Microsoft Excel, Google Sheets export (.xlsx), and CSV files
        </p>
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleFileChange}
          className="hidden"
        />
      </label>

      {statusMsg && (
        <div
          className={`rounded-lg border p-3 text-xs font-medium flex items-center gap-2 ${
            statusMsg.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {statusMsg.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {rowErrors.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 space-y-1">
          <p className="font-semibold">Skipped Rows:</p>
          {rowErrors.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Preview: <strong>{rows.length}</strong> row(s) found ·{" "}
              <strong className="text-emerald-700">{validCount} valid</strong>
            </span>
          </div>
          <div className="max-h-60 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">DOB</th>
                  <th className="px-3 py-2">Gender</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.rowNum}>
                    <td className="px-3 py-1.5 text-slate-500">{r.rowNum}</td>
                    <td className="px-3 py-1.5 font-medium text-slate-900">
                      {r.firstName} {r.lastName}
                    </td>
                    <td className="px-3 py-1.5 text-slate-600">{r.email}</td>
                    <td className="px-3 py-1.5 text-slate-600">{r.dob}</td>
                    <td className="px-3 py-1.5 text-slate-600">{r.gender}</td>
                    <td className="px-3 py-1.5">
                      <Badge variant={r.valid ? "success" : "danger"}>
                        {r.valid ? "Valid" : "Invalid"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Button
            type="button"
            onClick={handleImport}
            disabled={importing || validCount === 0}
          >
            <Upload className="h-4 w-4" />
            {importing
              ? "Importing Students..."
              : `Import ${validCount} Validated Student(s)`}
          </Button>
        </div>
      )}
    </div>
  );
}
