"use client";

import React from "react";
import { Printer, X, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { formatCurrencyINR, formatDateShort } from "@/lib/utils";

export interface SchoolBillFormatProps {
  templateUrl?: string | null;
  headerText?: string | null;
  footerText?: string | null;
  layoutMode?: string | null;
  logoUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  affiliationNo?: string | null;
}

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
  discountAmount?: number;
  lateFeeAmount?: number;
  items: Array<{ name: string; amount: number }>;
  billFormat?: SchoolBillFormatProps;
}

export function FeeReceiptModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData;
  onClose: () => void;
}) {
  const fmt = receipt.billFormat;
  const layoutMode = fmt?.layoutMode || "HEADER_BANNER";
  const hasTemplate = Boolean(fmt?.templateUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto print:bg-white print:p-0">
      <div className="relative w-full max-w-xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-0 my-auto">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 print:hidden bg-white">
          <h3 className="font-bold text-slate-900">Official School Fee Bill / Receipt</h3>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print / Save PDF
            </Button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Full-Page Watermark Background Mode */}
        {hasTemplate && layoutMode === "FULL_WATERMARK" && (
          <img
            src={fmt!.templateUrl!}
            alt="School Letterhead Format"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
          />
        )}

        <div className="relative p-6 space-y-5 text-sm">
          {/* Uploaded Custom Letterhead Banner Mode */}
          {hasTemplate && layoutMode === "HEADER_BANNER" ? (
            <div className="border-b border-slate-200 pb-3 text-center space-y-2">
              <img
                src={fmt!.templateUrl!}
                alt={`${receipt.schoolName} Bill Header`}
                className="mx-auto max-h-28 w-full object-contain rounded"
              />
              {fmt?.headerText && <p className="text-xs text-slate-600">{fmt.headerText}</p>}
            </div>
          ) : (
            <div className="text-center border-b border-slate-200 pb-4 space-y-1">
              {fmt?.logoUrl && (
                <img
                  src={fmt.logoUrl}
                  alt={receipt.schoolName}
                  className="mx-auto h-14 w-14 rounded-full object-cover border border-slate-200 mb-1"
                />
              )}
              <h2 className="text-xl font-bold text-slate-900">{receipt.schoolName}</h2>
              <p className="text-xs text-slate-500">
                {fmt?.headerText ||
                  [
                    fmt?.affiliationNo ? `Affiliation No: ${fmt.affiliationNo}` : null,
                    fmt?.address,
                    fmt?.phone ? `Ph: ${fmt.phone}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") ||
                  "Official Fee Payment Receipt"}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/90 rounded-lg p-3 border border-slate-200">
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
              <span className="text-slate-500">Invoice:</span>{" "}
              <span className="font-mono font-semibold text-slate-800">{receipt.invoiceNumber}</span>
            </div>
            <div className="col-span-2">
              <span className="text-slate-500">Payment Mode &amp; Ref / UTR:</span>{" "}
              <span className="font-semibold text-slate-900">
                {receipt.paymentMethod}
                {receipt.transactionRef ? ` — Ref/UTR: ${receipt.transactionRef}` : ""}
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
                {receipt.discountAmount && receipt.discountAmount > 0 ? (
                  <tr>
                    <td className="py-2 text-emerald-700">Scholarship / Fee Concession</td>
                    <td className="py-2 text-right font-medium text-emerald-700">
                      -{formatCurrencyINR(receipt.discountAmount)}
                    </td>
                  </tr>
                ) : null}
                {receipt.lateFeeAmount && receipt.lateFeeAmount > 0 ? (
                  <tr>
                    <td className="py-2 text-red-700">Late Fee / Fine Applied</td>
                    <td className="py-2 text-right font-medium text-red-700">
                      +{formatCurrencyINR(receipt.lateFeeAmount)}
                    </td>
                  </tr>
                ) : null}
                <tr className="border-t-2 border-slate-200 font-bold">
                  <td className="py-2.5 text-slate-900">Total Amount Paid</td>
                  <td className="py-2.5 text-right text-emerald-700 text-base">
                    {formatCurrencyINR(receipt.amount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 pt-4 border-t border-slate-200">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-600 px-3 py-1 text-xs font-bold text-emerald-700 uppercase">
                <CheckCircle2 className="h-4 w-4" /> PAID &amp; VERIFIED
              </div>
              <p className="text-[11px] text-slate-500 max-w-xs">
                {fmt?.footerText || "Fee once paid is non-refundable. Computer-generated receipt."}
              </p>
            </div>
            <div className="text-right">
              <div className="h-8 border-b border-slate-300 w-36 ml-auto" />
              <p className="text-[11px] font-semibold text-slate-600 mt-1">Authorized Signatory / Cashier</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
