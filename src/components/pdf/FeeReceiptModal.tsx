"use client";

import React from "react";
import { Printer, X, CheckCircle2, Eye } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { ModalPortal } from "@/components/ui/ScreenModal";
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
  isPreview?: boolean;
}

export function FeeReceiptModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData;
  onClose: () => void;
}) {
  const fmt = receipt.billFormat;
  const hasTemplate = Boolean(fmt?.templateUrl);
  const layoutMode = fmt?.layoutMode || (hasTemplate ? "HEADER_BANNER" : "CAMPUSCORE_DEFAULT");
  const isCampusCoreDefault = !hasTemplate || layoutMode === "CAMPUSCORE_DEFAULT";

  // Safety guard: never allow printing a zero/unpaid bill unless explicitly a Settings Preview
  if (!receipt.isPreview && receipt.amount <= 0) {
    return null;
  }

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto print:bg-white print:p-0">
      <div className="relative w-full max-w-xl max-h-[92dvh] overflow-y-auto rounded-xl bg-white shadow-2xl border border-slate-200 print:max-h-none print:overflow-visible print:shadow-none print:border-0 my-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 sm:px-6 py-3 sm:py-4 print:hidden bg-white sticky top-0 z-10">
          <h3 className="font-bold text-slate-900">
            {receipt.isPreview ? "Bill Format Preview (Sample Only)" : "Official Paid Fee Bill / Receipt"}
          </h3>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print / Save PDF
            </Button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Top Accent Strip for CampusCore Default Format */}
        {isCampusCoreDefault && (
          <div className="bg-slate-900 px-6 py-2 text-white flex items-center justify-between text-[11px]">
            <span className="font-semibold tracking-wide uppercase">Official Fee Payment Receipt</span>
            <span className="text-slate-300 font-medium">Powered by CampusCore</span>
          </div>
        )}

        {/* Full-Page Watermark Background Mode */}
        {hasTemplate && layoutMode === "FULL_WATERMARK" && (
          <img
            src={fmt!.templateUrl!}
            alt="School Letterhead Format"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-15"
          />
        )}

        <div className="relative p-6 space-y-5 text-sm">
          {/* Header Block */}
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
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                {fmt?.logoUrl ? (
                  <img
                    src={fmt.logoUrl}
                    alt={receipt.schoolName}
                    className="h-14 w-14 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 text-white font-bold text-lg shrink-0">
                    {receipt.schoolName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold text-slate-900 leading-tight">{receipt.schoolName}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {fmt?.headerText ||
                      [
                        fmt?.affiliationNo ? `Affiliation No: ${fmt.affiliationNo}` : null,
                        fmt?.address,
                        fmt?.phone ? `Ph: ${fmt.phone}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") ||
                      "Official School Fee Receipt"}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="inline-block rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold uppercase text-slate-700">
                  FEE RECEIPT
                </span>
              </div>
            </div>
          )}

          {/* Metadata Box */}
          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/90 rounded-lg p-3.5 border border-slate-200">
            <div>
              <span className="text-slate-500">Receipt No:</span>{" "}
              <span className="font-bold text-slate-900">{receipt.receiptNumber}</span>
            </div>
            <div>
              <span className="text-slate-500">Payment Date:</span>{" "}
              <span className="font-semibold text-slate-900">{formatDateShort(receipt.paidAt)}</span>
            </div>
            <div>
              <span className="text-slate-500">Student Name:</span>{" "}
              <span className="font-semibold text-slate-900">{receipt.studentName}</span>
            </div>
            <div>
              <span className="text-slate-500">Admission No:</span>{" "}
              <span className="font-semibold text-slate-900">{receipt.admissionNumber}</span>
            </div>
            <div>
              <span className="text-slate-500">Class / Section:</span>{" "}
              <span className="font-semibold text-slate-900">{receipt.className}</span>
            </div>
            <div>
              <span className="text-slate-500">Bill / Invoice #:</span>{" "}
              <span className="font-mono font-semibold text-slate-800">{receipt.invoiceNumber}</span>
            </div>
            <div className="col-span-2">
              <span className="text-slate-500">Payment Mode &amp; UTR / Ref:</span>{" "}
              <span className="font-semibold text-slate-900">
                {receipt.paymentMethod}
                {receipt.transactionRef ? ` — Ref/UTR: ${receipt.transactionRef}` : ""}
              </span>
            </div>
          </div>

          {/* Particulars Table */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
              Paid Fee Particulars ({receipt.title})
            </p>
            <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 text-left">Fee Description</th>
                  <th className="py-2 px-3 text-right">Amount (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receipt.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 text-slate-700">{item.name}</td>
                    <td className="py-2 px-3 text-right font-medium text-slate-900">
                      {formatCurrencyINR(item.amount)}
                    </td>
                  </tr>
                ))}
                {receipt.discountAmount && receipt.discountAmount > 0 ? (
                  <tr>
                    <td className="py-2 px-3 text-emerald-700">Scholarship / Fee Concession</td>
                    <td className="py-2 px-3 text-right font-medium text-emerald-700">
                      -{formatCurrencyINR(receipt.discountAmount)}
                    </td>
                  </tr>
                ) : null}
                {receipt.lateFeeAmount && receipt.lateFeeAmount > 0 ? (
                  <tr>
                    <td className="py-2 px-3 text-red-700">Late Fee / Fine Paid</td>
                    <td className="py-2 px-3 text-right font-medium text-red-700">
                      +{formatCurrencyINR(receipt.lateFeeAmount)}
                    </td>
                  </tr>
                ) : null}
                <tr className="border-t-2 border-slate-300 bg-emerald-50/40 font-bold">
                  <td className="py-2.5 px-3 text-slate-900">Total Amount Paid</td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 text-base">
                    {formatCurrencyINR(receipt.amount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Footer & Stamp */}
          <div className="flex flex-wrap items-end justify-between gap-4 pt-4 border-t border-slate-200">
            <div className="space-y-1.5">
              {receipt.isPreview ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-500 px-3 py-1 text-xs font-bold text-amber-700 uppercase">
                  <Eye className="h-4 w-4" /> FORMAT PREVIEW ONLY
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-emerald-600 px-3 py-1 text-xs font-bold text-emerald-700 uppercase">
                  <CheckCircle2 className="h-4 w-4" /> PAID &amp; VERIFIED
                </div>
              )}
              <p className="text-[11px] text-slate-500 max-w-xs">
                {fmt?.footerText || "Fee once paid is non-refundable. Only paid amounts appear on official receipts."}
              </p>
              <p className="text-[11px] font-semibold text-slate-600">
                Powered by <span className="text-red-600">CampusCore</span>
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
    </ModalPortal>
  );
}
