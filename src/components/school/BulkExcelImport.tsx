"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/primitives";
import type { BulkImportType } from "@/lib/excel-import";

interface FailureRow {
  rowNumber: number;
  reason: string;
  rowData: Record<string, string>;
}

interface ImportReport {
  total: number;
  inserted: number;
  failed: number;
  failures: FailureRow[];
}

const LABELS: Record<BulkImportType, string> = {
  students: "Students",
  staff: "Staff & Teachers",
  classes: "Classes & Sections",
  fees: "Fee Invoices",
  library: "Library Books",
  hostel: "Hostel Rooms",
  transport: "Transport Routes",
};

export function BulkExcelImport({ type }: { type: BulkImportType }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);

  const label = LABELS[type];

  async function processFile(file: File) {
    setError("");
    setReport(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("type", type);
      fd.append("file", file);

      const res = await fetch("/api/school/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Import failed. Please verify your Excel format.");
        return;
      }

      setReport(data as ImportReport);
      if ((data.inserted ?? 0) > 0) {
        router.refresh();
      }
    } catch {
      setError("Network error while uploading Excel file.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  }

  function downloadFailedRows() {
    if (!report || report.failures.length === 0) return;
    const rows = report.failures.map((f) => ({
      RowNumber: f.rowNumber,
      ...f.rowData,
      "Error Reason": f.reason,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Failed Rows");
    XLSX.writeFile(wb, `${type}_failed_rows_report.xlsx`);
  }

  function getRowIdentifier(rowData: Record<string, string>): string {
    const firstNonEmpty = Object.values(rowData).find((v) => v && v.trim().length > 0);
    return firstNonEmpty || "—";
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setOpen(true);
          setError("");
        }}
      >
        <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
        Bulk Excel Import
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Bulk Excel Import — {label}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Upload .xlsx, .xls, or .csv (up to 2,000 rows, max 5MB).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">Step 1: Download Sample Format</p>
                  <p>Use exact column headers so every row imports cleanly.</p>
                </div>
                <a
                  href={`/api/school/import/template?type=${type}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Excel Format
                </a>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
                  dragging
                    ? "border-emerald-500 bg-emerald-50/60"
                    : "border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50/60"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {uploading ? (
                  <>
                    <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
                    <p className="mt-2 text-sm font-semibold text-slate-800">
                      Processing &amp; importing rows...
                    </p>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-slate-400" />
                    <p className="mt-2 text-sm font-semibold text-slate-800">
                      Drag &amp; drop Excel / CSV file here, or click to browse
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Valid rows are saved immediately; failed rows generate an error report.
                    </p>
                  </>
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              {report && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Total Rows</p>
                      <p className="mt-1 text-xl font-bold text-slate-900">{report.total}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center">
                      <p className="flex items-center justify-center gap-1 text-[11px] font-semibold uppercase text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Added
                      </p>
                      <p className="mt-1 text-xl font-bold text-emerald-700">{report.inserted}</p>
                    </div>
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-center">
                      <p className="flex items-center justify-center gap-1 text-[11px] font-semibold uppercase text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> Failed
                      </p>
                      <p className="mt-1 text-xl font-bold text-red-700">{report.failed}</p>
                    </div>
                  </div>

                  {report.failures.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-800">
                          Failed Rows ({report.failures.length})
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={downloadFailedRows}
                        >
                          <Download className="h-3.5 w-3.5 text-red-600" />
                          Download Failed Rows Report (.xlsx)
                        </Button>
                      </div>

                      <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 bg-slate-100 text-slate-700">
                            <tr>
                              <th className="px-3 py-2 font-semibold">Row #</th>
                              <th className="px-3 py-2 font-semibold">Identifier</th>
                              <th className="px-3 py-2 font-semibold">Error Reason</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {report.failures.map((f, idx) => (
                              <tr key={`${f.rowNumber}-${idx}`} className="bg-white">
                                <td className="px-3 py-2 font-mono font-semibold text-slate-700">
                                  {f.rowNumber}
                                </td>
                                <td className="px-3 py-2 text-slate-800 max-w-[180px] truncate">
                                  {getRowIdentifier(f.rowData)}
                                </td>
                                <td className="px-3 py-2 text-red-600 font-medium">{f.reason}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
