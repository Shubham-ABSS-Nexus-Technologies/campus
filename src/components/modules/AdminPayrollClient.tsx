"use client";

import React, { useState } from "react";
import { Wallet, Printer, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Badge } from "@/components/ui/primitives";
import { ModalPortal } from "@/components/ui/ScreenModal";
import { formatCurrencyINR } from "@/lib/utils";

interface PayrollRow {
  id: string;
  month: string;
  staffName: string;
  employeeCode: string;
  designation: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netPay: number;
  unpaidLeaveDays: number;
  status: string;
}

export function AdminPayrollClient({
  schoolName,
  initialRuns,
}: {
  schoolName: string;
  initialRuns: PayrollRow[];
}) {
  const [runs] = useState(initialRuns);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [slip, setSlip] = useState<PayrollRow | null>(null);

  async function runPayroll() {
    setRunning(true);
    setStatusMsg("");
    setErrMsg("");
    try {
      const res = await fetch("/api/hr/attendance-payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "RUN_PAYROLL", month }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(data.error ?? "Payroll run failed.");
        return;
      }
      setStatusMsg(
        `Payroll ${month}: ${data.count ?? 0} processed, ${data.skippedAlreadyPaid ?? 0} already paid (skipped), ${data.skippedNoSalary ?? 0} missing encrypted salary.`
      );
      if ((data.count ?? 0) > 0) {
        window.location.reload();
      }
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-4">
      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errMsg}
        </div>
      )}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-emerald-600" />
            Run Monthly Payroll
          </CardTitle>
          <div className="flex items-center gap-2">
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" />
            <Button onClick={runPayroll} disabled={running}>
              {running ? "Processing..." : "Generate Payroll"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Month</th>
                  <th className="py-2 pr-4">Employee</th>
                  <th className="py-2 pr-4">Basic + Allow.</th>
                  <th className="py-2 pr-4">Deductions</th>
                  <th className="py-2 pr-4">Net Pay</th>
                  <th className="py-2 text-right">Salary Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs">{r.month}</td>
                    <td className="py-2.5 pr-4">
                      <div className="font-semibold text-slate-900">{r.staffName}</div>
                      <div className="text-xs text-slate-500">{r.employeeCode} · {r.designation}</div>
                    </td>
                    <td className="py-2.5 pr-4">
                      {formatCurrencyINR(r.basicSalary)} + {formatCurrencyINR(r.allowances)}
                    </td>
                    <td className="py-2.5 pr-4 text-red-600">
                      -{formatCurrencyINR(r.deductions)} ({r.unpaidLeaveDays}d)
                    </td>
                    <td className="py-2.5 pr-4 font-bold text-emerald-700">{formatCurrencyINR(r.netPay)}</td>
                    <td className="py-2.5 text-right">
                      <Button size="sm" variant="outline" onClick={() => setSlip(r)}>
                        <Printer className="h-3.5 w-3.5" /> PDF Slip
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {slip && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 overflow-y-auto print:bg-white print:p-0">
          <div className="my-auto w-full max-w-md rounded-xl bg-white p-6 shadow-2xl space-y-4 print:shadow-none">
            <div className="flex justify-between items-center print:hidden">
              <h3 className="font-bold text-slate-900">Salary Slip ({slip.month})</h3>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print PDF</Button>
                <button onClick={() => setSlip(null)} className="cursor-pointer"><X className="h-5 w-5" /></button>
              </div>
            </div>
            <div className="border-b pb-3 text-center">
              <h2 className="text-lg font-bold text-slate-900">{schoolName}</h2>
              <p className="text-xs text-slate-500">Payslip for {slip.month}</p>
            </div>
            <div className="text-xs space-y-1">
              <p><strong>Name:</strong> {slip.staffName} ({slip.employeeCode})</p>
              <p><strong>Designation:</strong> {slip.designation}</p>
            </div>
            <div className="space-y-1.5 text-sm border-t border-b py-3">
              <div className="flex justify-between"><span>Basic Salary</span><span>{formatCurrencyINR(slip.basicSalary)}</span></div>
              <div className="flex justify-between"><span>Allowances (15%)</span><span>{formatCurrencyINR(slip.allowances)}</span></div>
              <div className="flex justify-between text-red-600"><span>Unpaid Leave ({slip.unpaidLeaveDays}d)</span><span>-{formatCurrencyINR(slip.deductions)}</span></div>
              <div className="flex justify-between font-bold text-base pt-2 border-t"><span>Net Pay</span><span className="text-emerald-700">{formatCurrencyINR(slip.netPay)}</span></div>
            </div>
            <Badge variant="success">PAID</Badge>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
