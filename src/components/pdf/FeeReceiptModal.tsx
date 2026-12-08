"use client";

import React from "react";
import { Printer, X, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { formatCurrencyINR, formatDateShort } from "@/lib/utils";

export interface ReceiptData {
  schoolName: string;
  receiptNumber: string;
  invoiceNumber: string;
  title: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  paidAt: string;
  paymentMethod: string;
  transactionRef: string | null;
  amount: number;
  items: Array<{ name: string; amount: number }>;
}

export function FeeReceiptModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:bg-white print:p-0">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-0">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 print:hidden">
          <h3 className="font-bold text-slate-900">Official Fee Receipt</h3>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print / Save PDF
            </Button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 text-sm">
          {/* School Header */}
          <div className="text-center border-b border-slate-200 pb-4">
            <h2 className="text-xl font-bold text-slate-900">{receipt.schoolName}</h2>
            <p className="text-xs text-slate-500">Affiliated to CBSE · Official Fee Payment Receipt</p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-lg p-3 border border-slate-100">
            <div>
              <span className="text-slate-500">Receipt No:</span>{" "}
              <span className="font-bold text-slate-900">{receipt.receiptNumber}</span>
            </div>
            <div>
              <span className="text-slate-500">Date:</span>{" "}
              <span className="font-semibold text-slate-900">{formatDateShort(receipt.paidAt)}</span>
            </div>
            <div>
              <span className="text-slate-500">Student:</span>{" "}
              <span className="font-semibold text-slate-900">{receipt.studentName}</span>
            </div>
            <div>
              <span className="text-slate-500">Adm No:</span>{" "}
              <span className="font-semibold text-slate-900">{receipt.admissionNumber}</span>
            </div>
            <div>
              <span className="text-slate-500">Class:</span>{" "}
              <span className="font-semibold text-slate-900">{receipt.className}</span>
            </div>
            <div>
              <span className="text-slate-500">Mode:</span>{" "}
              <span className="font-semibold text-slate-900">
                {receipt.paymentMethod} {receipt.transactionRef ? `(${receipt.transactionRef})` : ""}
              </span>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
              Particulars ({receipt.title})
            </p>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {receipt.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2 text-slate-700">{item.name}</td>
                    <td className="py-2 text-right font-medium text-slate-900">
                      {formatCurrencyINR(item.amount)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-slate-200 font-bold">
                  <td className="py-2.5 text-slate-900">Total Amount Paid</td>
                  <td className="py-2.5 text-right text-emerald-700 text-base">
                    {formatCurrencyINR(receipt.amount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-600 px-3 py-1 text-xs font-bold text-emerald-700 uppercase">
              <CheckCircle2 className="h-4 w-4" /> PAID &amp; VERIFIED
            </div>
            <p className="text-[11px] text-slate-400">Computer-generated receipt · CampusCore ERP</p>
          </div>
        </div>
      </div>
    </div>
  );
}
