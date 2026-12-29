"use client";

import React, { useMemo, useState } from "react";
import { Calendar, CheckCircle2, Clock, CreditCard, Sparkles } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { buildMonthlyFeeSchedule, type MonthlyFeeSlot, type ScheduleInvoiceInput } from "@/lib/fee-schedule";
import { formatCurrencyINR } from "@/lib/utils";

export function MonthlyFeeCalendar({
  isCollege,
  studentLabel,
  academicYearName,
  academicYearStart,
  admissionDate,
  expectedMonthlyFee,
  expectedByMonthKey,
  invoices,
  mode,
  onPayMonth,
  onPaySelected,
  onPayAllDue,
  onCollectMonth,
  onCollectSelected,
  onCollectAllDue,
  onGenerateSchedule,
  generating = false,
  busyMonthKey = null,
}: {
  isCollege: boolean;
  studentLabel?: string;
  academicYearName: string;
  academicYearStart: string;
  admissionDate: string;
  expectedMonthlyFee: number;
  expectedByMonthKey?: Record<string, number>;
  invoices: ScheduleInvoiceInput[];
  mode: "STUDENT" | "PARENT" | "ACCOUNTANT";
  onPayMonth?: (slot: MonthlyFeeSlot) => void;
  onPaySelected?: (slots: MonthlyFeeSlot[]) => void;
  onPayAllDue?: (cycle: 6 | 12, semesterHalf: 1 | 2) => void;
  onCollectMonth?: (slot: MonthlyFeeSlot) => void;
  onCollectSelected?: (slots: MonthlyFeeSlot[]) => void;
  onCollectAllDue?: (cycle: 6 | 12, semesterHalf: 1 | 2) => void;
  onGenerateSchedule?: (cycle: 6 | 12, semesterHalf: 1 | 2) => void;
  generating?: boolean;
  busyMonthKey?: string | null;
}) {
  const [cycleMonths, setCycleMonths] = useState<6 | 12>(isCollege ? 6 : 12);
  const [semesterHalf, setSemesterHalf] = useState<1 | 2>(1);
  const [filter, setFilter] = useState<"ALL" | "UNPAID" | "PAID">("ALL");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const schedule = useMemo(
    () =>
      buildMonthlyFeeSchedule({
        academicYearStart,
        admissionDate,
        invoices,
        expectedMonthlyFee,
        expectedByMonthKey,
        cycleMonths: isCollege ? cycleMonths : 12,
        semesterHalf: isCollege && cycleMonths === 6 ? semesterHalf : 1,
      }),
    [academicYearStart, admissionDate, invoices, expectedMonthlyFee, expectedByMonthKey, isCollege, cycleMonths, semesterHalf]
  );

  const dueSlots = useMemo(
    () =>
      schedule.months.filter(
        (m) =>
          !m.isPreAdmission &&
          m.status !== "PAID" &&
          m.status !== "WAIVED" &&
          m.unpaidAmount > 0
      ),
    [schedule.months]
  );

  const selectedSlots = useMemo(
    () => dueSlots.filter((s) => selectedKeys.includes(s.monthKey)),
    [dueSlots, selectedKeys]
  );

  const selectedTotal = useMemo(
    () => Math.round(selectedSlots.reduce((sum, s) => sum + s.unpaidAmount, 0) * 100) / 100,
    [selectedSlots]
  );

  const visibleMonths = useMemo(() => {
    if (filter === "UNPAID") {
      return schedule.months.filter(
        (m) => !m.isPreAdmission && (m.status === "UNPAID" || m.status === "OVERDUE" || m.status === "PARTIAL")
      );
    }
    if (filter === "PAID") {
      return schedule.months.filter(
        (m) => !m.isPreAdmission && (m.status === "PAID" || m.status === "WAIVED")
      );
    }
    return schedule.months;
  }, [schedule.months, filter]);

  const activeCycle: 6 | 12 = isCollege ? cycleMonths : 12;

  function toggleKey(monthKey: string) {
    setSelectedKeys((prev) =>
      prev.includes(monthKey) ? prev.filter((k) => k !== monthKey) : [...prev, monthKey]
    );
  }

  return (
    <Card>
      <CardHeader className="flex-wrap gap-3">
        <div>
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <Calendar className="h-5 w-5 text-red-600" />
            {isCollege
              ? `College Fee Schedule (${cycleMonths === 6 ? `6 Months — Sem ${semesterHalf}` : "12 Months Annual"})`
              : "12-Month School Fee Tracker"}
            {studentLabel && <Badge variant="outline">{studentLabel}</Badge>}
          </CardTitle>
          <p className="text-xs text-slate-500 mt-1">
            Session: <strong>{academicYearName}</strong> · Joined Month:{" "}
            <strong className="text-slate-800">{schedule.joinMonthLabel}</strong> · Monthly Base Estimate:{" "}
            <strong>{formatCurrencyINR(expectedMonthlyFee)}/mo</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCollege && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setCycleMonths(6);
                  setSelectedKeys([]);
                }}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  cycleMonths === 6 ? "bg-red-600 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                6 Months (Sem)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCycleMonths(12);
                  setSelectedKeys([]);
                }}
                className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                  cycleMonths === 12 ? "bg-red-600 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                12 Months
              </button>
            </div>
          )}

          {isCollege && cycleMonths === 6 && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSemesterHalf(1);
                  setSelectedKeys([]);
                }}
                className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                  semesterHalf === 1 ? "bg-slate-900 text-white" : "text-slate-600"
                }`}
              >
                Sem 1 (M1–M6)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSemesterHalf(2);
                  setSelectedKeys([]);
                }}
                className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                  semesterHalf === 2 ? "bg-slate-900 text-white" : "text-slate-600"
                }`}
              >
                Sem 2 (M7–M12)
              </button>
            </div>
          )}

          {mode === "ACCOUNTANT" && onGenerateSchedule && (
            <Button
              size="sm"
              variant="outline"
              disabled={generating}
              onClick={() => onGenerateSchedule(activeCycle, semesterHalf)}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {generating
                ? "Generating..."
                : `Generate ${isCollege ? `${cycleMonths}M` : "12M"} Bills (From ${schedule.joinMonthLabel})`}
            </Button>
          )}

          {mode === "ACCOUNTANT" && onCollectAllDue && schedule.summary.totalUnpaid > 0 && (
            <Button
              size="sm"
              variant={selectedSlots.length > 0 ? "outline" : "default"}
              disabled={busyMonthKey === "ALL_DUE"}
              onClick={() => onCollectAllDue(activeCycle, semesterHalf)}
            >
              <CreditCard className="h-3.5 w-3.5" />
              {busyMonthKey === "ALL_DUE"
                ? "Preparing..."
                : `Collect All Due (${formatCurrencyINR(schedule.summary.totalUnpaid)})`}
            </Button>
          )}

          {(mode === "STUDENT" || mode === "PARENT") && onPayAllDue && schedule.summary.totalUnpaid > 0 && (
            <Button
              size="sm"
              variant={selectedSlots.length > 0 ? "outline" : "default"}
              disabled={busyMonthKey === "ALL_DUE"}
              onClick={() => onPayAllDue(activeCycle, semesterHalf)}
            >
              <CreditCard className="h-3.5 w-3.5" />
              {busyMonthKey === "ALL_DUE"
                ? "Preparing..."
                : `Pay All Due (${formatCurrencyINR(schedule.summary.totalUnpaid)})`}
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Summary Strip + Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Active Months: <strong>{schedule.summary.activeMonths}</strong>
            </span>
            {schedule.summary.preAdmissionMonths > 0 && (
              <span className="text-slate-500">
                Pre-Admission: <strong>{schedule.summary.preAdmissionMonths}</strong>
              </span>
            )}
            <span className="text-emerald-700 font-semibold">
              Paid: {schedule.summary.paidMonths} mo ({formatCurrencyINR(schedule.summary.totalPaid)})
            </span>
            <span className="text-red-700 font-semibold">
              Unpaid / Due: {schedule.summary.unpaidMonths} mo ({formatCurrencyINR(schedule.summary.totalUnpaid)})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {dueSlots.length > 0 &&
              (mode === "ACCOUNTANT" ? Boolean(onCollectSelected) : Boolean(onPaySelected)) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setSelectedKeys(
                    selectedKeys.length === dueSlots.length ? [] : dueSlots.map((s) => s.monthKey)
                  )
                }
              >
                {selectedKeys.length === dueSlots.length ? "Clear Selection" : `Select All Due (${dueSlots.length})`}
              </Button>
            )}
            <Button size="sm" variant={filter === "ALL" ? "default" : "outline"} onClick={() => setFilter("ALL")}>
              All ({schedule.months.length})
            </Button>
            <Button size="sm" variant={filter === "UNPAID" ? "default" : "outline"} onClick={() => setFilter("UNPAID")}>
              Unpaid ({schedule.summary.unpaidMonths})
            </Button>
            <Button size="sm" variant={filter === "PAID" ? "default" : "outline"} onClick={() => setFilter("PAID")}>
              Paid ({schedule.summary.paidMonths})
            </Button>
          </div>
        </div>

        {/* Multi-Month Selection Action Bar */}
        {selectedSlots.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-red-200 bg-red-50 px-4 py-3 text-xs">
            <div>
              <p className="font-bold text-red-900">
                {selectedSlots.length} Month(s) Selected: {selectedSlots.map((s) => s.shortLabel).join(", ")}
              </p>
              <p className="text-red-700 mt-0.5">
                Combined Payable Amount: <strong>{formatCurrencyINR(selectedTotal)}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setSelectedKeys([])}>
                Clear
              </Button>
              {mode === "ACCOUNTANT" && onCollectSelected && (
                <Button
                  size="sm"
                  disabled={busyMonthKey === "SELECTED"}
                  onClick={() => onCollectSelected(selectedSlots)}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {busyMonthKey === "SELECTED"
                    ? "Preparing..."
                    : `Collect Selected (${selectedSlots.length} mo · ${formatCurrencyINR(selectedTotal)})`}
                </Button>
              )}
              {(mode === "STUDENT" || mode === "PARENT") && onPaySelected && (
                <Button
                  size="sm"
                  disabled={busyMonthKey === "SELECTED"}
                  onClick={() => onPaySelected(selectedSlots)}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  {busyMonthKey === "SELECTED"
                    ? "Preparing..."
                    : `Pay Selected (${selectedSlots.length} mo · ${formatCurrencyINR(selectedTotal)})`}
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Monthly Grid */}
        {visibleMonths.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">No months match the selected filter.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleMonths.map((slot) => {
              const isBusy = busyMonthKey === slot.monthKey;
              const isPayable =
                !slot.isPreAdmission &&
                slot.status !== "PAID" &&
                slot.status !== "WAIVED" &&
                slot.unpaidAmount > 0;
              const isChecked = selectedKeys.includes(slot.monthKey);

              return (
                <div
                  key={slot.monthKey}
                  className={`rounded-xl border p-3.5 text-xs flex flex-col justify-between gap-2.5 transition-all ${
                    isChecked
                      ? "border-red-500 ring-2 ring-red-500/30 bg-red-50/40"
                      : slot.isPreAdmission
                      ? "border-slate-200 bg-slate-50/70 opacity-75"
                      : slot.status === "PAID" || slot.status === "WAIVED"
                      ? "border-emerald-200 bg-emerald-50/40"
                      : slot.status === "OVERDUE"
                      ? "border-red-300 bg-red-50/50"
                      : "border-amber-200 bg-amber-50/40"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <label
                        className={`flex items-start gap-2 ${
                          isPayable && (mode === "ACCOUNTANT" ? Boolean(onCollectSelected) : Boolean(onPaySelected))
                            ? "cursor-pointer"
                            : ""
                        }`}
                      >
                        {isPayable &&
                          (mode === "ACCOUNTANT" ? Boolean(onCollectSelected) : Boolean(onPaySelected)) && (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleKey(slot.monthKey)}
                            className="mt-0.5 h-4 w-4 accent-red-600 cursor-pointer"
                            title="Select month to pay together"
                          />
                        )}
                        <div>
                          <p className="text-sm font-bold text-slate-900">{slot.shortLabel}</p>
                          <p className="text-[11px] text-slate-500">
                            {slot.isPreAdmission
                              ? `Joined ${schedule.joinMonthLabel}`
                              : `Due: ${slot.defaultDueDate}`}
                          </p>
                        </div>
                      </label>
                      {slot.status === "PRE_ADMISSION" ? (
                        <Badge variant="outline">Pre-Join</Badge>
                      ) : slot.status === "PAID" ? (
                        <Badge variant="success">PAID</Badge>
                      ) : slot.status === "WAIVED" ? (
                        <Badge variant="outline">WAIVED</Badge>
                      ) : slot.status === "PARTIAL" ? (
                        <Badge variant="warning">PARTIAL</Badge>
                      ) : slot.status === "OVERDUE" ? (
                        <Badge variant="danger">UNPAID (DUE)</Badge>
                      ) : (
                        <Badge variant="warning">UNPAID</Badge>
                      )}
                    </div>

                    {!slot.isPreAdmission && (
                      <div className="mt-2.5 space-y-1">
                        {slot.isBilled ? (
                          <p className="font-mono text-[11px] text-slate-600">
                            {slot.matchedInvoices.map((i) => i.invoiceNumber).join(", ")}
                          </p>
                        ) : (
                          <p className="text-[11px] font-medium text-amber-800 flex items-center gap-1">
                            <Clock className="h-3 w-3" />{" "}
                            {slot.unpaidAmount > expectedMonthlyFee + 1
                              ? "Monthly + Quarterly/Annual Due"
                              : "Monthly Due (Ready to Pay)"}
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-slate-500">
                            {slot.status === "PAID" ? "Paid" : "Due Amount"}
                          </span>
                          <span
                            className={`text-sm font-extrabold ${
                              slot.status === "PAID" ? "text-emerald-700" : "text-red-700"
                            }`}
                          >
                            {slot.status === "PAID"
                              ? formatCurrencyINR(slot.paidAmount)
                              : formatCurrencyINR(slot.unpaidAmount)}
                          </span>
                        </div>
                        {slot.status === "PARTIAL" && (
                          <p className="text-[11px] text-emerald-700">
                            Paid so far: {formatCurrencyINR(slot.paidAmount)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {isPayable && (
                    <div className="pt-2 border-t border-slate-200/70">
                      {mode === "ACCOUNTANT" && onCollectMonth ? (
                        <Button
                          size="sm"
                          className="w-full"
                          disabled={isBusy}
                          onClick={() => onCollectMonth(slot)}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {isBusy ? "Opening..." : `Collect Due ${formatCurrencyINR(slot.unpaidAmount)}`}
                        </Button>
                      ) : (mode === "STUDENT" || mode === "PARENT") && onPayMonth ? (
                        <Button
                          size="sm"
                          className="w-full"
                          disabled={isBusy}
                          onClick={() => onPayMonth(slot)}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {isBusy ? "Preparing..." : `Pay Due ${formatCurrencyINR(slot.unpaidAmount)}`}
                        </Button>
                      ) : null}
                    </div>
                  )}

                  {!slot.isPreAdmission && slot.status === "PAID" && (
                    <div className="pt-1 text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Cleared
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
