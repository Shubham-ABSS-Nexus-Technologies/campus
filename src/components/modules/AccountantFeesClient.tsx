"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Download,
  FileText,
  Gavel,
  IndianRupee,
  Layers,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { ModalPortal } from "@/components/ui/ScreenModal";
import { showTopToast } from "@/lib/toast";
import { useDebounce } from "@/hooks/useDebounce";
import { MonthlyFeeCalendar } from "@/components/fees/MonthlyFeeCalendar";
import { FeeReceiptModal, type ReceiptData, type SchoolBillFormatProps } from "@/components/pdf/FeeReceiptModal";
import {
  buildMonthlyFeeSchedule,
  computeMonthlyScheduleEstimates,
  type MonthlyFeeSlot,
} from "@/lib/fee-schedule";
import { formatCurrencyINR, formatDateShort, toSafeCsvCell } from "@/lib/utils";

interface StructureRow {
  id: string;
  academicYearId?: string;
  classLevelId: string;
  className: string;
  feeHeadId: string;
  feeHeadName: string;
  amount: number;
  frequency: string;
  lateFeePerDay: number;
}

interface FeeHeadRow {
  id: string;
  name: string;
  description: string;
  isOptional: boolean;
}

interface StudentRow {
  id: string;
  label: string;
  fullName: string;
  admissionNumber: string;
  rollNumber: number;
  classLevelId: string;
  className: string;
  admissionDate: string;
  phone: string;
  isHostelResident: boolean;
  hasBusRoute?: boolean;
  transportRouteName: string | null;
  transportStopName: string | null;
  transportMonthlyFee: number;
}

interface ConcessionRow {
  id: string;
  studentId: string;
  studentName: string;
  title: string;
  discountType: string;
  discountValue: number;
  academicYear: string;
}

interface InvoiceRow {
  id: string;
  academicYearId?: string;
  studentId: string;
  invoiceNumber: string;
  title: string;
  dueDate: string;
  baseAmount: number;
  discountAmount: number;
  lateFeeAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  items: Array<{ name: string; amount: number }>;
}

interface PaymentRow {
  id: string;
  studentId: string;
  invoiceId: string;
  receiptNumber: string;
  studentName: string;
  admissionNumber?: string;
  className?: string;
  amount: number;
  paymentMethod: string;
  transactionRef: string | null;
  chequeNumber: string | null;
  chequeBank: string | null;
  remarks: string | null;
  paidAt: string;
  invoiceNumber: string;
  invoiceTitle: string;
  discountAmount?: number;
  lateFeeAmount?: number;
  collectorName: string;
  feeItems: Array<{ name: string; amount: number } | string>;
}

function getPaymentFeeItemLabels(items: PaymentRow["feeItems"]): string[] {
  return items.map((it) => (typeof it === "string" ? it : it.name));
}

function toReceiptLineItems(
  items: PaymentRow["feeItems"],
  fallbackTitle: string,
  fallbackAmount: number
): Array<{ name: string; amount: number }> {
  const structured = items.filter((it): it is { name: string; amount: number } => typeof it !== "string");
  if (structured.length > 0) return structured;
  return [{ name: fallbackTitle, amount: fallbackAmount }];
}

export function AccountantFeesClient({
  isCollege = false,
  onlinePaymentsEnabled = true,
  schoolName,
  billFormat: initialBillFormat,
  structures: initialStructures,
  feeHeads: initialFeeHeads,
  classLevels,
  years,
  students,
  initialConcessions,
  initialInvoices,
  initialPayments,
  allTimeCollectionSummary,
}: {
  isCollege?: boolean;
  onlinePaymentsEnabled?: boolean;
  schoolName: string;
  billFormat: SchoolBillFormatProps;
  structures: StructureRow[];
  feeHeads: FeeHeadRow[];
  classLevels: Array<{ id: string; name: string }>;
  years: Array<{ id: string; name: string; isCurrent: boolean; startDate?: string }>;
  students: StudentRow[];
  initialConcessions: ConcessionRow[];
  initialInvoices: InvoiceRow[];
  initialPayments: PaymentRow[];
  allTimeCollectionSummary?: {
    totalCollected: number;
    totalReceipts: number;
    modeBreakdown: Record<string, number>;
  };
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"lookup" | "structures" | "scholarships" | "invoices" | "collections" | "reports" | "bill-format">("lookup");
  const [structures, setStructures] = useState(initialStructures);
  const [feeHeads, setFeeHeads] = useState(initialFeeHeads);
  const [concessions, setConcessions] = useState(initialConcessions);
  const [invoices, setInvoices] = useState(initialInvoices);
  const [payments, setPayments] = useState(initialPayments);
  const [billFormat, setBillFormat] = useState<SchoolBillFormatProps>(initialBillFormat);

  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  // Student Lookup & Counter Desk State
  const [studentSearch, setStudentSearch] = useState("");
  const debouncedStudentSearch = useDebounce(studentSearch, 200);
  const [classFilter, setClassFilter] = useState("ALL");
  const [studentFinderShowAll, setStudentFinderShowAll] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? "");

  // Payment Reversal / Cheque Bounce Modal State
  const [reversePay, setReversePay] = useState<PaymentRow | null>(null);
  const [reverseAction, setReverseAction] = useState<"REVERSE" | "CHEQUE_BOUNCE">("REVERSE");
  const [reverseReason, setReverseReason] = useState("");
  const [reverseConfirmText, setReverseConfirmText] = useState("");
  const [reversePassword, setReversePassword] = useState("");
  const [reverseError, setReverseError] = useState("");
  const [reverseBusy, setReverseBusy] = useState(false);

  // Auto Late Fee Sync & Due Reminders State
  const [lateSyncBusy, setLateSyncBusy] = useState(false);
  const [reminderBusyId, setReminderBusyId] = useState<string | null>(null);

  // Payment Collection Modal State (single invoice OR batch "all pending invoices")
  const [collectingTarget, setCollectingTarget] = useState<{
    mode: "SINGLE" | "ALL_PENDING";
    invoices: InvoiceRow[];
    studentName: string;
    admissionNumber: string;
    className: string;
    title: string;
    totalBalance: number;
  } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"CASH" | "UPI" | "CARD" | "NET_BANKING" | "CHEQUE">("CASH");
  const [txnRef, setTxnRef] = useState("");
  const [chequeNo, setChequeNo] = useState("");
  const [chequeBank, setChequeBank] = useState("");
  const [payRemarks, setPayRemarks] = useState("");
  const [collectingBusy, setCollectingBusy] = useState(false);

  // Fine Impose / Late Fee Modal State
  const [fineModalOpen, setFineModalOpen] = useState(false);
  const [fineCategory, setFineCategory] = useState("Rule Break / Discipline Fine");
  const [fineAmount, setFineAmount] = useState("100");
  const [fineReason, setFineReason] = useState("");
  const [fineBusy, setFineBusy] = useState(false);

  const [adjustLateInv, setAdjustLateInv] = useState<InvoiceRow | null>(null);
  const [adjustLateAmt, setAdjustLateAmt] = useState("0");
  const [adjustLateReason, setAdjustLateReason] = useState("");

  // Secure Fee Waiver Authorization Modal State (never 1-click)
  const [waiveInv, setWaiveInv] = useState<InvoiceRow | null>(null);
  const [waiveReason, setWaiveReason] = useState("");
  const [waiveConfirmText, setWaiveConfirmText] = useState("");
  const [waivePassword, setWaivePassword] = useState("");
  const [waiveError, setWaiveError] = useState("");
  const [waiveBusy, setWaiveBusy] = useState(false);

  // Printable Receipt Modal
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  // Fee Head Form
  const [newHeadName, setNewHeadName] = useState("");
  const [newHeadDesc, setNewHeadDesc] = useState("");

  // Class Structure Form
  const currentYearId = years.find((y) => y.isCurrent)?.id ?? years[0]?.id ?? "";
  const [structForm, setStructForm] = useState({
    academicYearId: currentYearId,
    classLevelId: classLevels[0]?.id ?? "ALL",
    feeHeadId: initialFeeHeads[0]?.id ?? "",
    amount: "200",
    frequency: "MONTHLY",
    lateFeePerDay: "20",
  });
  const [structBusy, setStructBusy] = useState(false);

  // Bulk Class Invoice Generation Form
  const [bulkForm, setBulkForm] = useState({
    academicYearId: currentYearId,
    classLevelId: classLevels[0]?.id ?? "ALL",
    title: `Monthly Fee — ${new Date().toLocaleString("en-IN", { month: "short", year: "numeric" })}`,
    dueDate: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
    includeTransport: true,
    transportFeeAmount: "300",
    applyScholarships: true,
  });
  const [selectedBulkHeads, setSelectedBulkHeads] = useState<string[]>(initialFeeHeads.map((f) => f.id));
  const [bulkBusy, setBulkBusy] = useState(false);

  // Single Invoice Form
  const [invForm, setInvForm] = useState({
    studentId: students[0]?.id ?? "",
    title: "Tuition & Term Fee",
    dueDate: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
    feeHeadId: initialFeeHeads[0]?.id ?? "",
    baseAmount: "500",
    discountAmount: "0",
    autoApplyScholarship: true,
  });

  // Full Year & Schedule Generation State (used in Bulk Billing & Collection Desk read-only summary)
  const [showAnnualEstimate, setShowAnnualEstimate] = useState(false);
  const [fullYearMode, setFullYearMode] = useState<"CLASS" | "STUDENT">("CLASS");
  const [fullYearStudentQuery, setFullYearStudentQuery] = useState("");
  const debouncedFullYearQuery = useDebounce(fullYearStudentQuery, 200);
  const [fullYearStudentId, setFullYearStudentId] = useState(students[0]?.id ?? "");
  const [fullYearDueDate, setFullYearDueDate] = useState(
    new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );
  const [fullYearBusy, setFullYearBusy] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [busyMonthKey, setBusyMonthKey] = useState<string | null>(null);
  const [classScheduleCycle, setClassScheduleCycle] = useState<"MONTHLY_12" | "SEMESTER_6">(
    isCollege ? "SEMESTER_6" : "MONTHLY_12"
  );
  const [classSemesterHalf, setClassSemesterHalf] = useState<1 | 2>(1);

  // Scholarship Form & 2000+ Student Search Filters
  const [schForm, setSchForm] = useState({
    studentId: students[0]?.id ?? "",
    title: "Merit Scholarship",
    discountType: "PERCENTAGE",
    discountValue: "25",
    academicYear: years.find((y) => y.isCurrent)?.name ?? "2026-27",
  });
  const [schStudentClassFilter, setSchStudentClassFilter] = useState("ALL");
  const [schStudentQuery, setSchStudentQuery] = useState("");
  const debouncedSchStudentQuery = useDebounce(schStudentQuery, 200);
  const [schListClassFilter, setSchListClassFilter] = useState("ALL");
  const [schListTypeFilter, setSchListTypeFilter] = useState<"ALL" | "PERCENTAGE" | "FIXED">("ALL");
  const [schListQuery, setSchListQuery] = useState("");
  const debouncedSchListQuery = useDebounce(schListQuery, 200);

  // Bill Format Settings State
  const [templateSaving, setTemplateSaving] = useState(false);
  const [templateUploading, setTemplateUploading] = useState(false);

  // School-wide invoice & Collections filters
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const debouncedInvoiceSearch = useDebounce(invoiceSearch, 200);
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("ALL");
  const [collectionPreset, setCollectionPreset] = useState<"TODAY" | "THIS_MONTH" | "ALL" | "CUSTOM">("ALL");
  const [collectionModeFilter, setCollectionModeFilter] = useState<string>("ALL");
  const [collectionFromDate, setCollectionFromDate] = useState(new Date().toISOString().slice(0, 10));
  const [collectionToDate, setCollectionToDate] = useState(new Date().toISOString().slice(0, 10));
  const [collectionSearch, setCollectionSearch] = useState("");
  const debouncedCollectionSearch = useDebounce(collectionSearch, 200);

  // Due & Fee Reports Tab State
  const [reportYearFilter, setReportYearFilter] = useState<string>("ALL");
  const [reportView, setReportView] = useState<"STUDENTS" | "CLASS_SUMMARY">("STUDENTS");
  const [reportClassFilter, setReportClassFilter] = useState("ALL");
  const [reportStatusFilter, setReportStatusFilter] = useState<"WITH_DUE" | "OVERDUE" | "PAID_FULL" | "ALL">("WITH_DUE");
  const [reportSearch, setReportSearch] = useState("");
  const debouncedReportSearch = useDebounce(reportSearch, 200);
  const [reportMinDue, setReportMinDue] = useState("");
  const [reportSort, setReportSort] = useState<"DUE_DESC" | "NAME_ASC" | "CLASS_ASC" | "PENDING_DESC">("DUE_DESC");
  const [reportShowAll, setReportShowAll] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const currentYearObj = years.find((y) => y.isCurrent) ?? years[0];

  // Computed Student Dues Map (Combines Generated Invoices + Unbilled Active Session Months)
  const studentDueMap = useMemo(() => {
    const invByStu = new Map<string, InvoiceRow[]>();
    for (const inv of invoices) {
      const list = invByStu.get(inv.studentId) ?? [];
      list.push(inv);
      invByStu.set(inv.studentId, list);
    }

    const concessionsByStu = new Map<string, ConcessionRow[]>();
    for (const c of concessions) {
      const list = concessionsByStu.get(c.studentId) ?? [];
      list.push(c);
      concessionsByStu.set(c.studentId, list);
    }

    const map = new Map<
      string,
      {
        billed: number;
        paid: number;
        due: number;
        invoiceDue: number;
        unbilledDue: number;
        totalSessionFee: number;
        unbilledMonths: number;
        paidMonths: number;
        activeMonths: number;
        discount: number;
        fines: number;
      }
    >();

    for (const stu of students) {
      const stuInvs = invByStu.get(stu.id) ?? [];
      let billed = 0;
      let paid = 0;
      let discount = 0;
      let fines = 0;
      let invoiceDue = 0;

      for (const inv of stuInvs) {
        if (inv.status === "WAIVED") continue;
        billed += inv.totalAmount;
        paid += inv.paidAmount;
        discount += inv.discountAmount;
        fines += inv.lateFeeAmount;
        invoiceDue += Math.max(0, inv.totalAmount - inv.paidAmount);
      }

      const activeYearRules = structures.filter(
        (s) =>
          s.classLevelId === stu.classLevelId &&
          (!s.academicYearId || !currentYearObj?.id || s.academicYearId === currentYearObj.id)
      );
      const stuEst = computeMonthlyScheduleEstimates({
        academicYearStart: currentYearObj?.startDate ?? "2026-04-01T00:00:00.000Z",
        admissionDate: stu.admissionDate,
        rules: activeYearRules,
        isHostelResident: stu.isHostelResident,
        hasBusRoute: stu.hasBusRoute ?? stu.transportMonthlyFee > 0,
        transportMonthlyFee: stu.transportMonthlyFee,
        transportRouteName: stu.transportRouteName,
        concessions: concessionsByStu.get(stu.id) ?? [],
      });

      const sched = buildMonthlyFeeSchedule({
        academicYearStart: currentYearObj?.startDate ?? "2026-04-01T00:00:00.000Z",
        admissionDate: stu.admissionDate,
        expectedMonthlyFee: stuEst.expectedMonthlyBase,
        expectedByMonthKey: stuEst.expectedByMonthKey,
        cycleMonths: 12,
        todayIso,
        invoices: stuInvs.map((i) => ({
          id: i.id,
          invoiceNumber: i.invoiceNumber,
          title: i.title,
          dueDate: i.dueDate,
          totalAmount: i.totalAmount,
          paidAmount: i.paidAmount,
          status: i.status,
        })),
      });

      const unbilledSlots = sched.months.filter(
        (m) => !m.isPreAdmission && !m.isBilled && m.unpaidAmount > 0
      );
      const unbilledDue = Math.round(unbilledSlots.reduce((s, m) => s + m.unpaidAmount, 0) * 100) / 100;

      map.set(stu.id, {
        billed: Math.round(billed * 100) / 100,
        paid: Math.round(paid * 100) / 100,
        invoiceDue: Math.round(invoiceDue * 100) / 100,
        unbilledDue,
        totalSessionFee: Math.round((billed + unbilledDue) * 100) / 100,
        due: Math.round((invoiceDue + unbilledDue) * 100) / 100,
        unbilledMonths: unbilledSlots.length,
        paidMonths: sched.summary.paidMonths,
        activeMonths: sched.summary.activeMonths,
        discount: Math.round(discount * 100) / 100,
        fines: Math.round(fines * 100) / 100,
      });
    }

    return map;
  }, [students, invoices, structures, concessions, currentYearObj, todayIso]);

  const studentReportRows = useMemo(() => {
    const invByStu = new Map<string, InvoiceRow[]>();
    for (const inv of invoices) {
      if (inv.status === "WAIVED") continue;
      if (reportYearFilter !== "ALL" && inv.academicYearId && inv.academicYearId !== reportYearFilter) continue;
      const list = invByStu.get(inv.studentId) ?? [];
      list.push(inv);
      invByStu.set(inv.studentId, list);
    }

    const includeCurrentSessionUnbilled =
      reportYearFilter === "ALL" || reportYearFilter === currentYearObj?.id;

    return students.map((stu) => {
      const stuInvs = invByStu.get(stu.id) ?? [];
      let billed = 0;
      let paid = 0;
      let discount = 0;
      let fines = 0;
      let invoiceDue = 0;
      let pendingCount = 0;
      let overdueCount = 0;
      let overdueAmount = 0;
      const pendingTitles: string[] = [];

      for (const inv of stuInvs) {
        const bal = Math.max(0, inv.totalAmount - inv.paidAmount);
        billed += inv.totalAmount;
        paid += inv.paidAmount;
        discount += inv.discountAmount;
        fines += inv.lateFeeAmount;
        invoiceDue += bal;
        if (bal > 0 && inv.status !== "PAID") {
          pendingCount += 1;
          pendingTitles.push(inv.title);
          if (inv.dueDate.slice(0, 10) < todayIso || inv.status === "OVERDUE") {
            overdueCount += 1;
            overdueAmount += bal;
          }
        }
      }

      const fullStats = studentDueMap.get(stu.id);
      const unbilledDue = includeCurrentSessionUnbilled ? (fullStats?.unbilledDue ?? 0) : 0;
      const unbilledMonths = includeCurrentSessionUnbilled ? (fullStats?.unbilledMonths ?? 0) : 0;

      if (unbilledMonths > 0 && unbilledDue > 0) {
        pendingCount += unbilledMonths;
        pendingTitles.push(`${unbilledMonths} unbilled active month(s)`);
        // Estimate overdue portion of unbilled months up to current month
        const activeSched = buildMonthlyFeeSchedule({
          academicYearStart: currentYearObj?.startDate ?? "2026-04-01T00:00:00.000Z",
          admissionDate: stu.admissionDate,
          expectedMonthlyFee: unbilledDue / unbilledMonths,
          cycleMonths: 12,
          todayIso,
          invoices: stuInvs.map((i) => ({
            id: i.id,
            invoiceNumber: i.invoiceNumber,
            title: i.title,
            dueDate: i.dueDate,
            totalAmount: i.totalAmount,
            paidAmount: i.paidAmount,
            status: i.status,
          })),
        });
        for (const slot of activeSched.months) {
          if (!slot.isPreAdmission && !slot.isBilled && slot.status === "OVERDUE" && slot.unpaidAmount > 0) {
            overdueCount += 1;
            overdueAmount += slot.unpaidAmount;
          }
        }
      }

      return {
        student: stu,
        billed: Math.round((billed + unbilledDue) * 100) / 100,
        paid: Math.round(paid * 100) / 100,
        due: Math.round((invoiceDue + unbilledDue) * 100) / 100,
        discount: Math.round(discount * 100) / 100,
        fines: Math.round(fines * 100) / 100,
        pendingCount,
        overdueCount,
        overdueAmount: Math.round(overdueAmount * 100) / 100,
        pendingTitles,
      };
    });
  }, [students, invoices, todayIso, reportYearFilter, currentYearObj, studentDueMap]);

  const filteredReportStudents = useMemo(() => {
    const q = debouncedReportSearch.trim().toLowerCase();
    const minDueNum = Number(reportMinDue || 0);
    const list = studentReportRows.filter((r) => {
      if (reportClassFilter !== "ALL" && r.student.classLevelId !== reportClassFilter) return false;
      if (reportStatusFilter === "WITH_DUE" && r.due <= 0) return false;
      if (reportStatusFilter === "OVERDUE" && r.overdueAmount <= 0) return false;
      if (reportStatusFilter === "PAID_FULL" && (r.due > 0 || r.billed <= 0)) return false;
      if (minDueNum > 0 && r.due < minDueNum) return false;
      if (!q) return true;
      return (
        r.student.fullName.toLowerCase().includes(q) ||
        r.student.admissionNumber.toLowerCase().includes(q) ||
        r.student.className.toLowerCase().includes(q) ||
        r.student.phone.toLowerCase().includes(q) ||
        String(r.student.rollNumber ?? "").toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (reportSort === "DUE_DESC") return b.due - a.due || a.student.fullName.localeCompare(b.student.fullName);
      if (reportSort === "PENDING_DESC") return b.pendingCount - a.pendingCount || b.due - a.due;
      if (reportSort === "CLASS_ASC") return a.student.className.localeCompare(b.student.className) || b.due - a.due;
      return a.student.fullName.localeCompare(b.student.fullName);
    });
    return list;
  }, [studentReportRows, reportClassFilter, reportStatusFilter, debouncedReportSearch, reportMinDue, reportSort]);

  const reportTotals = useMemo(() => {
    return filteredReportStudents.reduce(
      (acc, r) => {
        acc.students += 1;
        if (r.due > 0) acc.withDue += 1;
        if (r.overdueAmount > 0) acc.overdueStudents += 1;
        acc.billed += r.billed;
        acc.paid += r.paid;
        acc.due += r.due;
        acc.overdueAmount += r.overdueAmount;
        acc.fines += r.fines;
        return acc;
      },
      { students: 0, withDue: 0, overdueStudents: 0, billed: 0, paid: 0, due: 0, overdueAmount: 0, fines: 0 }
    );
  }, [filteredReportStudents]);

  const reportClassSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        classLevelId: string;
        className: string;
        totalStudents: number;
        withDueCount: number;
        overdueCount: number;
        billed: number;
        paid: number;
        due: number;
        overdueAmount: number;
      }
    >();

    for (const r of studentReportRows) {
      const cName = r.student.className.split("-")[0] || r.student.className;
      const prev = map.get(r.student.classLevelId) ?? {
        classLevelId: r.student.classLevelId,
        className: cName,
        totalStudents: 0,
        withDueCount: 0,
        overdueCount: 0,
        billed: 0,
        paid: 0,
        due: 0,
        overdueAmount: 0,
      };
      prev.totalStudents += 1;
      if (r.due > 0) prev.withDueCount += 1;
      if (r.overdueAmount > 0) prev.overdueCount += 1;
      prev.billed += r.billed;
      prev.paid += r.paid;
      prev.due += r.due;
      prev.overdueAmount += r.overdueAmount;
      map.set(r.student.classLevelId, prev);
    }
    return Array.from(map.values());
  }, [studentReportRows]);

  const filteredStudents = useMemo(() => {
    const q = debouncedStudentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== "ALL" && s.classLevelId !== classFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.admissionNumber.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        String(s.rollNumber).includes(q)
      );
    });
  }, [students, debouncedStudentSearch, classFilter]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId) ?? filteredStudents[0] ?? null;
  const selectedStudentInvoices = useMemo(
    () => (selectedStudent ? invoices.filter((i) => i.studentId === selectedStudent.id) : []),
    [invoices, selectedStudent]
  );
  const selectedStudentPendingInvoices = useMemo(
    () => selectedStudentInvoices.filter((i) => i.status !== "PAID" && i.status !== "WAIVED" && i.totalAmount - i.paidAmount > 0),
    [selectedStudentInvoices]
  );
  const selectedStudentPayments = useMemo(
    () => (selectedStudent ? payments.filter((p) => p.studentId === selectedStudent.id) : []),
    [payments, selectedStudent]
  );
  const selectedStudentConcessions = useMemo(
    () => (selectedStudent ? concessions.filter((c) => c.studentId === selectedStudent.id) : []),
    [concessions, selectedStudent]
  );

  const studentMetaById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const schPickStudents = useMemo(() => {
    const q = debouncedSchStudentQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (schStudentClassFilter !== "ALL" && s.classLevelId !== schStudentClassFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.admissionNumber.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        String(s.rollNumber).includes(q)
      );
    });
  }, [students, schStudentClassFilter, debouncedSchStudentQuery]);

  const schSelectedStudent = studentMetaById.get(schForm.studentId) ?? null;

  const filteredConcessions = useMemo(() => {
    const q = debouncedSchListQuery.trim().toLowerCase();
    return concessions.filter((c) => {
      const stu = studentMetaById.get(c.studentId);
      if (schListClassFilter !== "ALL" && stu?.classLevelId !== schListClassFilter) return false;
      if (schListTypeFilter !== "ALL" && c.discountType !== schListTypeFilter) return false;
      if (!q) return true;
      return (
        c.studentName.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (stu?.admissionNumber ?? "").toLowerCase().includes(q) ||
        (stu?.className ?? "").toLowerCase().includes(q)
      );
    });
  }, [concessions, studentMetaById, schListClassFilter, schListTypeFilter, debouncedSchListQuery]);
  const selectedStudentTotals = selectedStudent
    ? studentDueMap.get(selectedStudent.id) ?? {
        billed: 0,
        paid: 0,
        due: 0,
        invoiceDue: 0,
        unbilledDue: 0,
        totalSessionFee: 0,
        unbilledMonths: 0,
        paidMonths: 0,
        activeMonths: 12,
        discount: 0,
        fines: 0,
      }
    : {
        billed: 0,
        paid: 0,
        due: 0,
        invoiceDue: 0,
        unbilledDue: 0,
        totalSessionFee: 0,
        unbilledMonths: 0,
        paidMonths: 0,
        activeMonths: 12,
        discount: 0,
        fines: 0,
      };

  // Compute Selected Student's Class Full Academic Year Fee Plan & Exact Monthly Slot Map
  const selectedStudentEstimate = useMemo(() => {
    if (!selectedStudent) {
      return {
        expectedMonthlyBase: 0,
        expectedByMonthKey: {} as Record<string, number>,
        totalAnnualGross: 0,
        totalAnnualDiscount: 0,
        totalAnnualNet: 0,
        activeMonthCount: 12,
        items: [] as Array<{ name: string; annual: number; detail: string }>,
      };
    }
    const classRules = structures.filter(
      (s) =>
        s.classLevelId === selectedStudent.classLevelId &&
        (!s.academicYearId || !currentYearObj?.id || s.academicYearId === currentYearObj.id)
    );
    return computeMonthlyScheduleEstimates({
      academicYearStart: currentYearObj?.startDate ?? "2026-04-01T00:00:00.000Z",
      admissionDate: selectedStudent.admissionDate,
      rules: classRules,
      isHostelResident: selectedStudent.isHostelResident,
      hasBusRoute: selectedStudent.hasBusRoute ?? selectedStudent.transportMonthlyFee > 0,
      transportMonthlyFee: selectedStudent.transportMonthlyFee,
      transportRouteName: selectedStudent.transportRouteName,
      concessions: selectedStudentConcessions,
    });
  }, [selectedStudent, structures, selectedStudentConcessions, currentYearObj]);

  const selectedStudentAnnualPlan = useMemo(
    () => ({
      gross: selectedStudentEstimate.totalAnnualGross,
      net: selectedStudentEstimate.totalAnnualNet,
      discount: selectedStudentEstimate.totalAnnualDiscount,
      activeMonthCount: selectedStudentEstimate.activeMonthCount,
      items: selectedStudentEstimate.items,
    }),
    [selectedStudentEstimate]
  );
  const selectedStudentExpectedMonthly = selectedStudentEstimate.expectedMonthlyBase;

  const structuresByClass = useMemo(() => {
    const grouped = new Map<string, { className: string; rows: StructureRow[]; total: number }>();
    for (const s of structures) {
      const existing = grouped.get(s.classLevelId) ?? { className: s.className, rows: [], total: 0 };
      existing.rows.push(s);
      existing.total += s.amount;
      grouped.set(s.classLevelId, existing);
    }
    return Array.from(grouped.entries());
  }, [structures]);

  const [sessionCollectedDelta, setSessionCollectedDelta] = useState<{ total: number; count: number; byMode: Record<string, number> }>({
    total: 0,
    count: 0,
    byMode: {},
  });

  const filteredAllInvoices = useMemo(() => {
    const q = debouncedInvoiceSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (reportYearFilter !== "ALL" && inv.academicYearId && inv.academicYearId !== reportYearFilter) return false;
      if (invoiceStatusFilter !== "ALL" && inv.status !== invoiceStatusFilter) return false;
      if (!q) return true;
      return (
        inv.studentName.toLowerCase().includes(q) ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.admissionNumber.toLowerCase().includes(q) ||
        inv.title.toLowerCase().includes(q)
      );
    });
  }, [invoices, debouncedInvoiceSearch, invoiceStatusFilter, reportYearFilter]);

  const filteredCollections = useMemo(() => {
    const q = debouncedCollectionSearch.trim().toLowerCase();
    const monthPrefix = todayIso.slice(0, 7);
    return payments.filter((p) => {
      const pDate = p.paidAt.slice(0, 10);
      if (collectionPreset === "TODAY" && pDate !== todayIso) return false;
      if (collectionPreset === "THIS_MONTH" && !pDate.startsWith(monthPrefix)) return false;
      if (collectionPreset === "CUSTOM") {
        if (collectionFromDate && pDate < collectionFromDate) return false;
        if (collectionToDate && pDate > collectionToDate) return false;
      }
      if (collectionModeFilter !== "ALL" && p.paymentMethod !== collectionModeFilter) return false;
      if (!q) return true;
      return (
        p.receiptNumber.toLowerCase().includes(q) ||
        p.studentName.toLowerCase().includes(q) ||
        (p.admissionNumber ?? "").toLowerCase().includes(q) ||
        p.invoiceNumber.toLowerCase().includes(q) ||
        (p.transactionRef ?? "").toLowerCase().includes(q) ||
        (p.chequeNumber ?? "").toLowerCase().includes(q)
      );
    });
  }, [
    payments,
    collectionPreset,
    collectionFromDate,
    collectionToDate,
    collectionModeFilter,
    debouncedCollectionSearch,
    todayIso,
  ]);

  const exactAllTimeTotal =
    (allTimeCollectionSummary?.totalCollected ?? payments.reduce((sum, p) => sum + p.amount, 0)) +
    sessionCollectedDelta.total;
  const exactAllTimeReceipts =
    (allTimeCollectionSummary?.totalReceipts ?? payments.length) + sessionCollectedDelta.count;

  const todayCollectedTotal = useMemo(
    () => payments.filter((p) => p.paidAt.slice(0, 10) === todayIso).reduce((s, p) => s + p.amount, 0),
    [payments, todayIso]
  );

  const dailyTotal = exactAllTimeTotal;
  const filteredCollectionTotal = useMemo(
    () => filteredCollections.reduce((sum, p) => sum + p.amount, 0),
    [filteredCollections]
  );
  const modeBreakdown = useMemo(() => {
    const base: Record<string, number> = {};
    if (collectionPreset === "ALL" && collectionModeFilter === "ALL" && !debouncedCollectionSearch.trim() && allTimeCollectionSummary) {
      for (const [k, v] of Object.entries(allTimeCollectionSummary.modeBreakdown)) {
        base[k] = v + (sessionCollectedDelta.byMode[k] ?? 0);
      }
      for (const [k, v] of Object.entries(sessionCollectedDelta.byMode)) {
        if (base[k] === undefined) base[k] = v;
      }
      return base;
    }
    for (const p of filteredCollections) {
      base[p.paymentMethod] = (base[p.paymentMethod] ?? 0) + p.amount;
    }
    return base;
  }, [
    filteredCollections,
    collectionPreset,
    collectionModeFilter,
    debouncedCollectionSearch,
    allTimeCollectionSummary,
    sessionCollectedDelta,
  ]);

  function getSuggestedLateFee(inv: InvoiceRow): { daysLate: number; suggested: number } {
    if (inv.status === "PAID" || inv.status === "WAIVED") return { daysLate: 0, suggested: 0 };
    if (inv.dueDate >= todayIso) return { daysLate: 0, suggested: 0 };
    const diffMs = new Date(todayIso).getTime() - new Date(inv.dueDate).getTime();
    const daysLate = Math.max(0, Math.floor(diffMs / 86400000));
    if (daysLate <= 0) return { daysLate: 0, suggested: 0 };
    const stu = students.find((s) => s.id === inv.studentId);
    const rate = stu
      ? structures.find((r) => r.classLevelId === stu.classLevelId)?.lateFeePerDay ?? 20
      : 20;
    return { daysLate, suggested: Math.min(1000, daysLate * rate) };
  }

  function openSingleCollectModal(inv: InvoiceRow) {
    const balance = Math.max(inv.totalAmount - inv.paidAmount, 0);
    setErrMsg("");
    setCollectingTarget({
      mode: "SINGLE",
      invoices: [inv],
      studentName: inv.studentName,
      admissionNumber: inv.admissionNumber,
      className: inv.className,
      title: inv.title,
      totalBalance: balance,
    });
    setPayAmount(String(balance));
    setPayMethod("CASH");
    setTxnRef("");
    setChequeNo("");
    setChequeBank("");
    setPayRemarks("");
  }

  function openCollectAllModal() {
    if (!selectedStudent || selectedStudentPendingInvoices.length === 0) return;
    const totalBal = selectedStudentPendingInvoices.reduce(
      (s, i) => s + Math.max(0, i.totalAmount - i.paidAmount),
      0
    );
    setErrMsg("");
    setCollectingTarget({
      mode: "ALL_PENDING",
      invoices: selectedStudentPendingInvoices,
      studentName: selectedStudent.fullName,
      admissionNumber: selectedStudent.admissionNumber,
      className: selectedStudent.className,
      title: `Full Balance Settlement (${selectedStudentPendingInvoices.length} Bills)`,
      totalBalance: totalBal,
    });
    setPayAmount(String(totalBal));
    setPayMethod("CASH");
    setTxnRef("");
    setChequeNo("");
    setChequeBank("");
    setPayRemarks("");
  }

  async function submitCollectPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!collectingTarget) return;
    const numericAmt = Number(payAmount);
    if (!numericAmt || numericAmt <= 0) return;

    if (payMethod === "UPI" && txnRef.trim().length < 6) {
      setErrMsg("UPI payment ke liye valid UTR / Transaction Number (kam se kam 6 characters) darj karein.");
      return;
    }

    setCollectingBusy(true);
    setErrMsg("");
    setMsg("");

    try {
      const res = await fetch("/api/fees/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceIds: collectingTarget.invoices.map((i) => i.id),
          amount: numericAmt,
          paymentMethod: payMethod,
          transactionRef: txnRef.trim() || undefined,
          chequeNumber: payMethod === "CHEQUE" ? chequeNo.trim() || undefined : undefined,
          chequeBank: payMethod === "CHEQUE" ? chequeBank.trim() || undefined : undefined,
          remarks: payRemarks.trim() || `${payMethod} collected at Fee Desk`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.payment) {
        setErrMsg(typeof data.error === "string" ? data.error : "Failed to record fee payment.");
        return;
      }

      const settledList: Array<{ id: string; invoiceId: string; receiptNumber: string; amount: string | number; paidAt: string; transactionRef?: string | null; chequeNumber?: string | null; chequeBank?: string | null; remarks?: string | null }> =
        Array.isArray(data.payments) ? data.payments : [data.payment];

      const paidByInv = new Map<string, number>();
      for (const sp of settledList) {
        paidByInv.set(sp.invoiceId, (paidByInv.get(sp.invoiceId) ?? 0) + Number(sp.amount));
      }

      setInvoices((prev) =>
        prev.map((x) => {
          const addAmt = paidByInv.get(x.id);
          if (!addAmt) return x;
          const newPaid = x.paidAmount + addAmt;
          const newStatus = newPaid >= x.totalAmount ? "PAID" : "PARTIAL";
          return { ...x, paidAmount: newPaid, status: newStatus };
        })
      );

      const newPayRows: PaymentRow[] = settledList.map((sp) => {
        const matchedInv = collectingTarget.invoices.find((i) => i.id === sp.invoiceId) ?? collectingTarget.invoices[0];
        return {
          id: sp.id,
          studentId: matchedInv.studentId,
          invoiceId: sp.invoiceId,
          receiptNumber: sp.receiptNumber,
          studentName: collectingTarget.studentName,
          admissionNumber: collectingTarget.admissionNumber,
          className: collectingTarget.className,
          amount: Number(sp.amount),
          paymentMethod: payMethod,
          transactionRef: sp.transactionRef ?? null,
          chequeNumber: sp.chequeNumber ?? null,
          chequeBank: sp.chequeBank ?? null,
          remarks: sp.remarks ?? null,
          paidAt: sp.paidAt ?? new Date().toISOString(),
          invoiceNumber: matchedInv.invoiceNumber,
          invoiceTitle: matchedInv.title,
          discountAmount: matchedInv.discountAmount,
          lateFeeAmount: matchedInv.lateFeeAmount,
          collectorName: "Fee Desk (You)",
          feeItems: matchedInv.items,
        };
      });

      setPayments((prev) => [...newPayRows, ...prev]);

      const totalPaidVal = Number(data.totalPaid ?? data.payment.amount);
      setSessionCollectedDelta((prev) => ({
        total: prev.total + totalPaidVal,
        count: prev.count + newPayRows.length,
        byMode: {
          ...prev.byMode,
          [payMethod]: (prev.byMode[payMethod] ?? 0) + totalPaidVal,
        },
      }));
      const settledInvoiceIds = new Set(settledList.map((s) => s.invoiceId));
      const settledInvoices = collectingTarget.invoices.filter((inv) => settledInvoiceIds.has(inv.id));
      const allReceiptNumbers = settledList.map((s) => s.receiptNumber).join(", ");
      setMsg(`Receipt #${allReceiptNumbers} generated for ${formatCurrencyINR(totalPaidVal)} (${payMethod}).`);

      const combinedItems = settledInvoices.flatMap((inv) => inv.items);
      const totalDisc = settledInvoices.reduce((s, inv) => s + inv.discountAmount, 0);
      const totalFine = settledInvoices.reduce((s, inv) => s + inv.lateFeeAmount, 0);

      setActiveReceipt({
        schoolName,
        receiptNumber: allReceiptNumbers,
        invoiceNumber:
          settledInvoices.length === 1
            ? settledInvoices[0].invoiceNumber
            : `${settledInvoices.length} Bills`,
        title: collectingTarget.title,
        studentName: collectingTarget.studentName,
        admissionNumber: collectingTarget.admissionNumber,
        className: collectingTarget.className,
        paidAt: newPayRows[0].paidAt,
        paymentMethod: payMethod,
        transactionRef: newPayRows[0].transactionRef ?? newPayRows[0].chequeNumber ?? null,
        amount: totalPaidVal,
        discountAmount: totalDisc,
        lateFeeAmount: totalFine,
        items: combinedItems.length > 0 ? combinedItems : [{ name: collectingTarget.title, amount: totalPaidVal }],
        billFormat,
      });
      setCollectingTarget(null);
    } finally {
      setCollectingBusy(false);
    }
  }

  const fullYearPickerStudents = useMemo(() => {
    const q = debouncedFullYearQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (bulkForm.classLevelId !== "ALL" && s.classLevelId !== bulkForm.classLevelId) return false;
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.admissionNumber.toLowerCase().includes(q) ||
          String(s.rollNumber ?? "").toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [students, bulkForm.classLevelId, debouncedFullYearQuery]);

  const effectiveFullYearStudentId = useMemo(() => {
    if (fullYearPickerStudents.some((s) => s.id === fullYearStudentId)) {
      return fullYearStudentId;
    }
    return fullYearPickerStudents[0]?.id ?? "";
  }, [fullYearPickerStudents, fullYearStudentId]);

  async function handleGenerateFullYearBill() {
    if (fullYearMode === "STUDENT" && !effectiveFullYearStudentId) {
      setErrMsg("Select a student first for single-student Full-Year billing.");
      return;
    }
    setFullYearBusy(true);
    setErrMsg("");
    setMsg("");
    try {
      const payload =
        fullYearMode === "STUDENT"
          ? {
              studentId: effectiveFullYearStudentId,
              includeTransport: bulkForm.includeTransport,
              applyScholarships: bulkForm.applyScholarships,
              dueDate: fullYearDueDate,
            }
          : {
              classLevelId: bulkForm.classLevelId,
              academicYearId: bulkForm.academicYearId,
              includeTransport: bulkForm.includeTransport,
              applyScholarships: bulkForm.applyScholarships,
              dueDate: fullYearDueDate,
            };
      const res = await fetch("/api/fees/invoices/full-year", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrMsg(data.error ?? "Failed to generate full-year fee bill.");
        return;
      }
      if (fullYearMode === "STUDENT" && data.invoice) {
        setMsg(`Full Academic Year fee bill (${data.invoice.invoiceNumber}) generated. Reloading...`);
      } else {
        setMsg(
          `Full-Year Bills Generated: ${data.createdCount} invoice(s) created (${formatCurrencyINR(data.totalBilled ?? 0)}), ${data.skippedCount ?? 0} skipped/already billed. Reloading...`
        );
      }
      window.location.reload();
    } finally {
      setFullYearBusy(false);
    }
  }

  async function handleGenerateStudentSchedule(cycle: 6 | 12, semesterHalf: 1 | 2) {
    if (!selectedStudent || !currentYearObj) return;
    setScheduleBusy(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/fees/invoices/generate-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academicYearId: currentYearObj.id,
          studentId: selectedStudent.id,
          billingCycle: cycle === 6 ? "SEMESTER_6" : "MONTHLY_12",
          semesterHalf,
          includeTransport: true,
          applyScholarships: true,
          includeAnnualOnJoinMonth: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrMsg(data.error ?? "Failed to generate monthly bills.");
        return;
      }
      setMsg(
        `Generated ${data.createdCount} monthly invoice(s) from joining month (${data.skippedPreAdmission} pre-admission skipped, ${data.skippedExisting} already billed). Reloading...`
      );
      window.location.reload();
    } finally {
      setScheduleBusy(false);
    }
  }

  async function handleCollectDueMonth(slot: MonthlyFeeSlot) {
    if (!selectedStudent) return;
    setErrMsg("");
    setMsg("");
    const existing = slot.matchedInvoices.find(
      (i) => i.status !== "PAID" && i.status !== "WAIVED" && i.totalAmount - i.paidAmount > 0
    );
    if (existing) {
      const inv = selectedStudentInvoices.find((x) => x.id === existing.id);
      if (inv) {
        openSingleCollectModal(inv);
        return;
      }
    }

    setBusyMonthKey(slot.monthKey);
    try {
      const res = await fetch("/api/fees/invoices/ensure-month", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: selectedStudent.id, monthKey: slot.monthKey }),
      });
      const data = await res.json();
      if (!res.ok || !data.invoice) {
        setErrMsg(data.error ?? "Failed to generate month fee invoice.");
        return;
      }
      const created: InvoiceRow = data.invoice;
      setInvoices((prev) => (prev.some((x) => x.id === created.id) ? prev : [created, ...prev]));
      openSingleCollectModal(created);
    } finally {
      setBusyMonthKey(null);
    }
  }

  async function handleCollectSelectedMonths(slots: MonthlyFeeSlot[]) {
    if (!selectedStudent || slots.length === 0) return;
    setErrMsg("");
    setMsg("");
    setBusyMonthKey("SELECTED");
    try {
      const res = await fetch("/api/fees/invoices/ensure-month", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SELECTED_MONTHS",
          studentId: selectedStudent.id,
          monthKeys: slots.map((s) => s.monthKey),
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.invoices)) {
        setErrMsg(data.error ?? "Could not prepare selected month bills.");
        return;
      }
      const createdList: InvoiceRow[] = data.invoices;
      setInvoices((prev) => {
        const map = new Map(prev.map((x) => [x.id, x]));
        for (const item of createdList) map.set(item.id, item);
        return Array.from(map.values());
      });
      if (createdList.length > 0) {
        const totalBal = createdList.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
        setCollectingTarget({
          mode: "ALL_PENDING",
          invoices: createdList,
          studentName: selectedStudent.fullName,
          admissionNumber: selectedStudent.admissionNumber,
          className: selectedStudent.className,
          title: `Selected ${createdList.length} Months (${slots.map((s) => s.shortLabel).join(", ")})`,
          totalBalance: totalBal,
        });
        setPayAmount(String(totalBal));
        setPayMethod("CASH");
        setTxnRef("");
        setChequeNo("");
        setChequeBank("");
        setPayRemarks("");
      }
    } finally {
      setBusyMonthKey(null);
    }
  }

  async function handleCollectAllDueMonths(cycle: 6 | 12, semesterHalf: 1 | 2) {
    if (!selectedStudent) return;
    setErrMsg("");
    setMsg("");
    setBusyMonthKey("ALL_DUE");
    try {
      const res = await fetch("/api/fees/invoices/ensure-month", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ALL_DUE",
          studentId: selectedStudent.id,
          billingCycle: cycle === 6 ? "SEMESTER_6" : "MONTHLY_12",
          semesterHalf,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.invoices)) {
        setErrMsg(data.error ?? "Could not prepare pending due invoices.");
        return;
      }
      const createdList: InvoiceRow[] = data.invoices;
      setInvoices((prev) => {
        const map = new Map(prev.map((x) => [x.id, x]));
        for (const item of createdList) map.set(item.id, item);
        return Array.from(map.values());
      });
      if (createdList.length > 0) {
        const totalBal = createdList.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
        setCollectingTarget({
          mode: "ALL_PENDING",
          invoices: createdList,
          studentName: selectedStudent.fullName,
          admissionNumber: selectedStudent.admissionNumber,
          className: selectedStudent.className,
          title: `All Due Months Settlement (${createdList.length} Bills)`,
          totalBalance: totalBal,
        });
        setPayAmount(String(totalBal));
        setPayMethod("CASH");
        setTxnRef("");
        setChequeNo("");
        setChequeBank("");
        setPayRemarks("");
      }
    } finally {
      setBusyMonthKey(null);
    }
  }

  async function handleBulkGenerateSchedule() {
    if (!bulkForm.academicYearId) return;
    setScheduleBusy(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/fees/invoices/generate-schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          academicYearId: bulkForm.academicYearId,
          classLevelId: bulkForm.classLevelId,
          billingCycle: classScheduleCycle,
          semesterHalf: classSemesterHalf,
          includeTransport: bulkForm.includeTransport,
          applyScholarships: bulkForm.applyScholarships,
          includeAnnualOnJoinMonth: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrMsg(data.error ?? "Failed to generate class monthly schedule.");
        return;
      }
      setMsg(
        `Class Schedule Generated: ${data.createdCount} monthly invoice(s) created (${formatCurrencyINR(data.totalBilled)}), ${data.skippedPreAdmission} pre-admission month(s) skipped.`
      );
      window.location.reload();
    } finally {
      setScheduleBusy(false);
    }
  }

  async function handleImposeFine(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedStudent) return;
    setFineBusy(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/fees/fines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          fineCategory,
          amount: Number(fineAmount),
          reason: fineReason,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.invoice) {
        setErrMsg(data.error ?? "Failed to impose fine.");
        return;
      }
      const inv = data.invoice;
      setInvoices((prev) => [
        {
          id: inv.id,
          studentId: inv.studentId,
          invoiceNumber: inv.invoiceNumber,
          title: inv.title,
          dueDate: new Date(inv.dueDate).toISOString().slice(0, 10),
          baseAmount: Number(inv.baseAmount),
          discountAmount: 0,
          lateFeeAmount: Number(inv.lateFeeAmount),
          totalAmount: Number(inv.totalAmount),
          paidAmount: 0,
          status: inv.status,
          studentName: selectedStudent.fullName,
          admissionNumber: selectedStudent.admissionNumber,
          className: selectedStudent.className,
          items: (inv.items ?? []).map((it: { feeHead: { name: string }; amount: number }) => ({
            name: it.feeHead.name,
            amount: Number(it.amount),
          })),
        },
        ...prev,
      ]);
      setFineReason("");
      setFineModalOpen(false);
      setMsg(`Fine ${inv.invoiceNumber} (${formatCurrencyINR(Number(inv.totalAmount))}) imposed on ${selectedStudent.fullName}.`);
    } finally {
      setFineBusy(false);
    }
  }

  async function handleSaveLateFeeAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustLateInv) return;
    setErrMsg("");
    const amt = Math.max(0, Number(adjustLateAmt) || 0);
    const res = await fetch("/api/fees/fines", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: adjustLateInv.id,
        lateFeeAmount: amt,
        reason: adjustLateReason || "Fee Desk / Admin late fine update",
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.invoice) {
      setErrMsg(data.error ?? "Failed to update late fee.");
      return;
    }
    setInvoices((prev) =>
      prev.map((x) =>
        x.id === adjustLateInv.id
          ? {
              ...x,
              lateFeeAmount: Number(data.invoice.lateFeeAmount),
              totalAmount: Number(data.invoice.totalAmount),
              status: data.invoice.status,
            }
          : x
      )
    );
    setMsg(`Late fine on ${adjustLateInv.invoiceNumber} updated to ${formatCurrencyINR(amt)}.`);
    setAdjustLateInv(null);
  }

  function openWaiveModal(inv: InvoiceRow) {
    setErrMsg("");
    setWaiveInv(inv);
    setWaiveReason("");
    setWaiveConfirmText("");
    setWaivePassword("");
    setWaiveError("");
  }

  async function handleConfirmWaive(e: React.FormEvent) {
    e.preventDefault();
    if (!waiveInv) return;
    setWaiveError("");

    if (waiveReason.trim().length < 5) {
      setWaiveError("Please enter a valid waiver reason (at least 5 characters).");
      return;
    }
    if (waiveConfirmText.trim().toUpperCase() !== "WAIVE") {
      setWaiveError('Please type WAIVE in the confirmation box.');
      return;
    }
    if (!waivePassword) {
      setWaiveError("Please enter your account password to authorize this waiver.");
      return;
    }

    setWaiveBusy(true);
    try {
      const res = await fetch("/api/fees/invoices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: waiveInv.id,
          action: "WAIVE",
          reason: waiveReason.trim(),
          confirmText: waiveConfirmText.trim(),
          password: waivePassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWaiveError(data.error ?? "Unable to waive invoice.");
        return;
      }
      setMsg(`Invoice ${waiveInv.invoiceNumber} waived & audit-logged (${waiveReason.trim()}).`);
      setInvoices((prev) => prev.map((x) => (x.id === waiveInv.id ? { ...x, status: "WAIVED" } : x)));
      setWaiveInv(null);
      setWaivePassword("");
    } finally {
      setWaiveBusy(false);
    }
  }

  async function handleDeleteUnpaidInvoice(inv: InvoiceRow) {
    if (inv.paidAmount > 0 || inv.status === "PAID") {
      setErrMsg("Paid or partially paid bills cannot be deleted. Reverse payments first.");
      return;
    }
    if (!window.confirm(`Delete unpaid bill ${inv.invoiceNumber} (${inv.title} — ${formatCurrencyINR(inv.totalAmount)})? This action is audit-logged.`)) {
      return;
    }
    setErrMsg("");
    setMsg("");
    const res = await fetch(`/api/fees/invoices?id=${encodeURIComponent(inv.id)}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrMsg(data.error ?? "Could not delete invoice.");
      return;
    }
    setInvoices((prev) => prev.filter((x) => x.id !== inv.id));
    setMsg(`Unpaid bill ${inv.invoiceNumber} deleted and audit-logged.`);
  }

  function openReverseModal(p: PaymentRow, defaultAction: "REVERSE" | "CHEQUE_BOUNCE" = "REVERSE") {
    setErrMsg("");
    setReversePay(p);
    setReverseAction(p.paymentMethod === "CHEQUE" ? defaultAction : "REVERSE");
    setReverseReason("");
    setReverseConfirmText("");
    setReversePassword("");
    setReverseError("");
  }

  async function handleConfirmReversePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!reversePay) return;
    setReverseError("");
    const expectedWord = reverseAction === "CHEQUE_BOUNCE" ? "BOUNCE" : "REVERSE";
    if (reverseReason.trim().length < 5) {
      setReverseError("Enter a clear reason (minimum 5 characters).");
      return;
    }
    if (reverseConfirmText.trim().toUpperCase() !== expectedWord) {
      setReverseError(`Please type ${expectedWord} to confirm.`);
      return;
    }
    if (!reversePassword) {
      setReverseError("Account password is required.");
      return;
    }

    setReverseBusy(true);
    try {
      const res = await fetch("/api/fees/pay", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: reversePay.id,
          action: reverseAction,
          reason: reverseReason.trim(),
          confirmText: reverseConfirmText.trim(),
          password: reversePassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReverseError(data.error ?? "Could not reverse receipt.");
        return;
      }

      setPayments((prev) => prev.filter((x) => x.id !== reversePay.id));
      if (data.invoice) {
        setInvoices((prev) =>
          prev.map((inv) =>
            inv.id === reversePay.invoiceId
              ? {
                  ...inv,
                  paidAmount: Number(data.invoice.paidAmount),
                  status: data.invoice.status,
                }
              : inv
          )
        );
      }
      setSessionCollectedDelta((prev) => ({
        total: prev.total - reversePay.amount,
        count: prev.count - 1,
        byMode: {
          ...prev.byMode,
          [reversePay.paymentMethod]: (prev.byMode[reversePay.paymentMethod] ?? 0) - reversePay.amount,
        },
      }));
      setMsg(
        `${reverseAction === "CHEQUE_BOUNCE" ? "Cheque Bounce marked" : "Receipt reversed"} on ${reversePay.receiptNumber} (${formatCurrencyINR(reversePay.amount)}).`
      );
      setReversePay(null);
      setReversePassword("");
    } finally {
      setReverseBusy(false);
    }
  }

  async function handleSyncAutoLateFees(targetClassId = "ALL") {
    setLateSyncBusy(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/fees/fines", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classLevelId: targetClassId,
          academicYearId: reportYearFilter !== "ALL" ? reportYearFilter : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(data.error ?? "Failed to sync late fees.");
        return;
      }
      setMsg(
        `Auto Late-Fee Sync complete: ${data.updatedCount ?? 0} invoice(s) updated (${data.overdueMarkedCount ?? 0} marked OVERDUE, +${formatCurrencyINR(data.totalLateAdded ?? 0)} added). Reloading...`
      );
      if ((data.updatedCount ?? 0) > 0) {
        window.location.reload();
      }
    } finally {
      setLateSyncBusy(false);
    }
  }

  async function handleSendDueReminders(studentIds: string[], singleStudentKey?: string) {
    if (studentIds.length === 0) return;
    setReminderBusyId(singleStudentKey ?? "BULK");
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/fees/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          studentIds.length === 1 ? { studentId: studentIds[0] } : { studentIds: studentIds.slice(0, 50) }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(data.error ?? "Failed to send fee reminder.");
        return;
      }
      setMsg(`Fee due reminder dispatched to ${data.sentCount ?? 0} parent(s)/student(s) via Email & WhatsApp (${data.skippedCount ?? 0} skipped).`);
    } finally {
      setReminderBusyId(null);
    }
  }

  async function handleCreateFeeHead(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    setMsg("");
    const res = await fetch("/api/fees/heads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newHeadName, description: newHeadDesc }),
    });
    const data = await res.json();
    if (!res.ok || !data.feeHead) {
      setErrMsg(data.error ?? "Could not add fee head.");
      return;
    }
    setFeeHeads((prev) => {
      const exists = prev.some((f) => f.id === data.feeHead.id);
      return exists
        ? prev
        : [...prev, { id: data.feeHead.id, name: data.feeHead.name, description: data.feeHead.description ?? "", isOptional: Boolean(data.feeHead.isOptional) }];
    });
    setSelectedBulkHeads((prev) => (prev.includes(data.feeHead.id) ? prev : [...prev, data.feeHead.id]));
    setStructForm((prev) => ({ ...prev, feeHeadId: data.feeHead.id }));
    setNewHeadName("");
    setNewHeadDesc("");
    const headMsg = `Fee Head "${data.feeHead.name}" saved!`;
    setMsg(headMsg);
    showTopToast("success", headMsg);
    router.refresh();
  }

  async function handleDeleteFeeHead(id: string) {
    setErrMsg("");
    const res = await fetch(`/api/fees/heads?id=${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setErrMsg(data.error ?? "Cannot delete fee head.");
      return;
    }
    setFeeHeads((prev) => prev.filter((f) => f.id !== id));
    setStructures((prev) => prev.filter((s) => s.feeHeadId !== id));
    setMsg("Fee Head deleted.");
  }

  async function handleSaveStructure(e: React.FormEvent) {
    e.preventDefault();
    if (!structForm.feeHeadId) {
      const err = "Please create/select a Fee Category in Step 1 first.";
      setErrMsg(err);
      showTopToast("error", err);
      return;
    }
    setStructBusy(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/fees/structures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(structForm),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        const savedList: Array<{
          id: string;
          academicYearId: string;
          classLevelId: string;
          feeHeadId: string;
          amount: number | string;
          frequency: string;
          lateFeePerDay: number | string;
          classLevel?: { name: string };
          feeHead?: { name: string };
        }> = Array.isArray(d.structures) ? d.structures : d.structure ? [d.structure] : [];

        if (savedList.length > 0) {
          setStructures((prev) => {
            const next = [...prev];
            for (const s of savedList) {
              const row: StructureRow = {
                id: s.id,
                academicYearId: s.academicYearId,
                classLevelId: s.classLevelId,
                className:
                  s.classLevel?.name ??
                  classLevels.find((c) => c.id === s.classLevelId)?.name ??
                  "Class",
                feeHeadId: s.feeHeadId,
                feeHeadName:
                  s.feeHead?.name ??
                  feeHeads.find((f) => f.id === s.feeHeadId)?.name ??
                  "Fee",
                amount: Number(s.amount),
                frequency: s.frequency,
                lateFeePerDay: Number(s.lateFeePerDay ?? 0),
              };
              const idx = next.findIndex(
                (item) =>
                  item.id === row.id ||
                  (item.classLevelId === row.classLevelId &&
                    item.feeHeadId === row.feeHeadId &&
                    (item.academicYearId ?? row.academicYearId) === row.academicYearId)
              );
              if (idx >= 0) {
                next[idx] = row;
              } else {
                next.push(row);
              }
            }
            return next;
          });
        }

        const successMsg =
          (d.appliedCount ?? savedList.length) > 1
            ? `Fee fixed across all ${d.appliedCount ?? savedList.length} classes & audit-logged.`
            : "Class fee structure saved & audit-logged.";
        setMsg(successMsg);
        showTopToast("success", successMsg);
        router.refresh();
      } else {
        const err = typeof d.error === "string" ? d.error : "Failed to save fee structure.";
        setErrMsg(err);
        showTopToast("error", err);
      }
    } catch {
      const err = "Network error while saving fee structure.";
      setErrMsg(err);
      showTopToast("error", err);
    } finally {
      setStructBusy(false);
    }
  }

  async function handleDeleteStructure(id: string) {
    const res = await fetch(`/api/fees/structures?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setStructures((prev) => prev.filter((s) => s.id !== id));
      setMsg("Fee structure rule removed.");
      showTopToast("success", "Fee structure rule removed.");
      router.refresh();
    }
  }

  async function handleBulkGenerateClassInvoices(e: React.FormEvent) {
    e.preventDefault();
    setBulkBusy(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/fees/invoices/generate-class", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...bulkForm,
          feeHeadIds: selectedBulkHeads,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrMsg(data.error ?? "Class billing failed.");
        return;
      }
      if (res.status === 202 && data.queued) {
        setMsg(data.message ?? "Bulk class billing queued in background worker.");
        return;
      }
      setMsg(
        `Generated ${data.createdCount} invoice(s) totaling ${formatCurrencyINR(data.totalBilled)} (${data.skippedCount} skipped/already billed).`
      );
      window.location.reload();
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleCreateSingleInvoice(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    const targetStudentId = selectedStudent?.id ?? invForm.studentId;
    const res = await fetch("/api/fees/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...invForm, studentId: targetStudentId }),
    });
    if (res.ok) {
      setMsg("Custom fee invoice generated.");
      window.location.reload();
    } else {
      const d = await res.json();
      setErrMsg(typeof d.error === "string" ? d.error : "Failed to create invoice.");
    }
  }

  async function handleAddScholarship(e: React.FormEvent) {
    e.preventDefault();
    setErrMsg("");
    const res = await fetch("/api/accountant/concessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(schForm),
    });
    const data = await res.json();
    if (!res.ok || !data.concession) {
      setErrMsg(data.error ?? "Failed to save scholarship.");
      return;
    }
    const stuLabel = students.find((s) => s.id === schForm.studentId)?.label ?? "Student";
    setConcessions((prev) => [
      {
        id: data.concession.id,
        studentId: schForm.studentId,
        studentName: stuLabel,
        title: data.concession.title,
        discountType: data.concession.discountType,
        discountValue: data.concession.discountValue,
        academicYear: data.concession.academicYear,
      },
      ...prev,
    ]);
    setMsg(`Scholarship (${data.concession.discountValue}${data.concession.discountType === "PERCENTAGE" ? "%" : " INR"}) assigned to ${stuLabel}.`);
  }

  async function handleDeleteScholarship(id: string) {
    const res = await fetch(`/api/accountant/concessions?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setConcessions((prev) => prev.filter((c) => c.id !== id));
      setMsg("Scholarship / concession removed.");
    }
  }

  async function handleUploadBillTemplate(rawFile: File) {
    setTemplateUploading(true);
    setErrMsg("");
    try {
      const { convertImageToWebp } = await import("@/lib/image-client");
      const file = await convertImageToWebp(rawFile, { maxDimension: 1400, quality: 0.86 });
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/branding", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setErrMsg(data.error ?? "Failed to upload bill format image.");
        return;
      }
      setBillFormat((prev) => ({ ...prev, templateUrl: data.url }));
      setMsg("Custom bill format image uploaded! Click Save Bill Format below to apply.");
    } finally {
      setTemplateUploading(false);
    }
  }

  async function handleSaveBillFormat(e: React.FormEvent) {
    e.preventDefault();
    setTemplateSaving(true);
    setErrMsg("");
    setMsg("");
    try {
      const res = await fetch("/api/fees/receipt-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiptTemplateUrl: billFormat.templateUrl || null,
          receiptHeaderText: billFormat.headerText || null,
          receiptFooterText: billFormat.footerText || null,
          receiptLayoutMode: billFormat.layoutMode || "HEADER_BANNER",
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setErrMsg(d.error ?? "Failed to save bill format.");
        return;
      }
      setMsg("School Bill / Receipt format saved! All printed fee bills will now use this format.");
    } finally {
      setTemplateSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Action Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <Button variant={tab === "lookup" ? "default" : "outline"} size="sm" onClick={() => setTab("lookup")}>
          <Search className="h-3.5 w-3.5" /> Student Fee Desk
        </Button>
        <Button variant={tab === "structures" ? "default" : "outline"} size="sm" onClick={() => setTab("structures")}>
          <Layers className="h-3.5 w-3.5" /> Class Fee Setup &amp; Bulk Billing
        </Button>
        <Button variant={tab === "scholarships" ? "default" : "outline"} size="sm" onClick={() => setTab("scholarships")}>
          <Award className="h-3.5 w-3.5" /> Scholarships ({concessions.length})
        </Button>
        <Button variant={tab === "invoices" ? "default" : "outline"} size="sm" onClick={() => setTab("invoices")}>
          All Invoices ({invoices.length})
        </Button>
        <Button variant={tab === "collections" ? "default" : "outline"} size="sm" onClick={() => setTab("collections")}>
          <Receipt className="h-3.5 w-3.5" /> Collections ({formatCurrencyINR(dailyTotal)})
        </Button>
        <Button variant={tab === "reports" ? "default" : "outline"} size="sm" onClick={() => setTab("reports")}>
          <BarChart3 className="h-3.5 w-3.5" /> Due Reports
        </Button>
        <Button variant={tab === "bill-format" ? "default" : "outline"} size="sm" onClick={() => setTab("bill-format")}>
          <FileText className="h-3.5 w-3.5" /> Bill Format
        </Button>
        <div className="ml-auto flex gap-2">
          <a href="/api/fees/tally-export?format=xml">
            <Button variant="outline" size="sm">Tally Prime XML</Button>
          </a>
          <a href="/api/fees/tally-export?format=csv">
            <Button variant="outline" size="sm">CSV Ledger</Button>
          </a>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {errMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-medium text-red-700 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: STUDENT FEE LOOKUP & COUNTER COLLECTION DESK                 */}
      {/* =================================================================== */}
      {tab === "lookup" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Student Finder List */}
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Search className="h-4 w-4 text-red-600" />
                Find Student ({filteredStudents.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Search Name, Adm #, Roll #, Phone..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
              <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                <option value="ALL">All Classes</option>
                {classLevels.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>

              <div className="max-h-[580px] space-y-1.5 overflow-y-auto pr-1">
                {filteredStudents.length > 0 ? (
                  (studentFinderShowAll ? filteredStudents : filteredStudents.slice(0, 80)).map((stu) => {
                    const totals = studentDueMap.get(stu.id) ?? { billed: 0, paid: 0, due: 0, discount: 0, fines: 0 };
                    const isSelected = selectedStudent?.id === stu.id;
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => setSelectedStudentId(stu.id)}
                        className={`w-full rounded-lg border p-3 text-left transition cursor-pointer ${
                          isSelected
                            ? "border-red-500 bg-red-50/70 shadow-sm"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">{stu.fullName}</span>
                          {totals.due > 0 ? (
                            <Badge variant="danger">Due {formatCurrencyINR(totals.due)}</Badge>
                          ) : totals.paid > 0 ? (
                            <Badge variant="success">Paid</Badge>
                          ) : (
                            <Badge variant="outline">No Bills</Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {stu.className} · Adm #{stu.admissionNumber} · Roll #{stu.rollNumber}
                        </p>
                      </button>
                    );
                  })
                ) : (
                  <p className="py-6 text-center text-xs text-slate-500">No matching students found.</p>
                )}
              </div>
              {!studentFinderShowAll && filteredStudents.length > 80 && (
                <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                  <span>Showing 80 of {filteredStudents.length} students</span>
                  <button
                    type="button"
                    onClick={() => setStudentFinderShowAll(true)}
                    className="font-semibold text-red-700 hover:underline cursor-pointer"
                  >
                    Show All
                  </button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right: Selected Student Complete Fee Profile, Full Year Plan, Fines & History */}
          <div className="space-y-5 lg:col-span-8">
            {selectedStudent ? (
              <>
                <Card>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <UserCheck className="h-5 w-5 text-red-600" />
                          <h2 className="text-xl font-bold text-slate-900">{selectedStudent.fullName}</h2>
                          <Badge variant="outline">{selectedStudent.className}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Adm #{selectedStudent.admissionNumber} · Roll #{selectedStudent.rollNumber} · Contact: {selectedStudent.phone}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {selectedStudent.isHostelResident ? (
                            <Badge variant="warning">
                              Hostel Resident (Transport Fee Exempt)
                            </Badge>
                          ) : selectedStudent.transportRouteName ? (
                            <Badge variant="outline">
                              Bus: {selectedStudent.transportRouteName}
                              {selectedStudent.transportStopName ? ` (${selectedStudent.transportStopName})` : ""}
                              {selectedStudent.transportMonthlyFee > 0
                                ? ` · ${formatCurrencyINR(selectedStudent.transportMonthlyFee)}/mo`
                                : ""}
                            </Badge>
                          ) : null}
                          {selectedStudentConcessions.map((c) => (
                            <Badge key={c.id} variant="success">
                              Scholarship: {c.title} ({c.discountType === "PERCENTAGE" ? `${c.discountValue}%` : formatCurrencyINR(c.discountValue)} OFF)
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedStudentPendingInvoices.length > 0 && (
                          <Button size="sm" onClick={openCollectAllModal}>
                            <CreditCard className="h-3.5 w-3.5" /> Pay Billed Pending ({formatCurrencyINR(selectedStudentTotals.invoiceDue)})
                          </Button>
                        )}
                        {onlinePaymentsEnabled && selectedStudentTotals.invoiceDue > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={reminderBusyId === selectedStudent.id}
                            onClick={() => handleSendDueReminders([selectedStudent.id], selectedStudent.id)}
                          >
                            <Bell className="h-3.5 w-3.5 text-red-600" />{" "}
                            {reminderBusyId === selectedStudent.id ? "Sending..." : "Remind Parent"}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setFineReason("");
                            setFineAmount("100");
                            setFineModalOpen(true);
                          }}
                        >
                          <Gavel className="h-3.5 w-3.5 text-amber-600" /> + Impose Fine
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSchForm((prev) => ({ ...prev, studentId: selectedStudent.id }));
                            setTab("scholarships");
                          }}
                        >
                          <Award className="h-3.5 w-3.5" /> Scholarship %
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-4">
                      <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
                        <p className="text-[11px] font-medium text-slate-500">Session Total (Net)</p>
                        <p className="text-lg font-bold text-slate-900">{formatCurrencyINR(selectedStudentTotals.totalSessionFee)}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Billed: {formatCurrencyINR(selectedStudentTotals.billed)}
                          {selectedStudentTotals.unbilledDue > 0
                            ? ` · Unbilled (${selectedStudentTotals.unbilledMonths} mo): ${formatCurrencyINR(selectedStudentTotals.unbilledDue)}`
                            : ""}
                        </p>
                      </div>
                      <div className="rounded-lg bg-emerald-50 p-3 border border-emerald-100">
                        <p className="text-[11px] font-medium text-emerald-700">Total Paid</p>
                        <p className="text-lg font-bold text-emerald-800">{formatCurrencyINR(selectedStudentTotals.paid)}</p>
                        <p className="text-[10px] text-emerald-700 mt-0.5">
                          {selectedStudentTotals.paidMonths} / {selectedStudentTotals.activeMonths} active mo paid
                        </p>
                      </div>
                      <div className="rounded-lg bg-blue-50 p-3 border border-blue-100">
                        <p className="text-[11px] font-medium text-blue-700">Scholarship / Fines</p>
                        <p className="text-sm font-bold text-blue-800">
                          -{formatCurrencyINR(selectedStudentTotals.discount)} / +{formatCurrencyINR(selectedStudentTotals.fines)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-red-50 p-3 border border-red-100">
                        <p className="text-[11px] font-medium text-red-700">Balance Due Now</p>
                        <p className="text-lg font-bold text-red-700">{formatCurrencyINR(selectedStudentTotals.due)}</p>
                        {selectedStudentTotals.due > 0 && (
                          <p className="text-[10px] text-red-700 mt-0.5">
                            {selectedStudentTotals.invoiceDue > 0
                              ? `Billed Due: ${formatCurrencyINR(selectedStudentTotals.invoiceDue)}`
                              : "Billed Due: ₹0"}
                            {selectedStudentTotals.unbilledDue > 0
                              ? ` · Unbilled (${selectedStudentTotals.unbilledMonths} mo): ${formatCurrencyINR(selectedStudentTotals.unbilledDue)}`
                              : ""}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Read-Only Collapsible Annual Fee Estimate Reference (Generation lives in Class Fee Setup & Bulk Billing) */}
                    {selectedStudentAnnualPlan.items.length > 0 && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setShowAnnualEstimate((v) => !v)}
                            className="inline-flex items-center gap-2 text-left text-xs text-slate-700 hover:text-slate-900 cursor-pointer"
                          >
                            {showAnnualEstimate ? (
                              <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                            )}
                            <span className="font-semibold text-slate-800">
                              Annual Fee Estimate ({selectedStudent.className} · {selectedStudentAnnualPlan.activeMonthCount} mo):
                            </span>
                            <span>
                              Gross <strong>{formatCurrencyINR(selectedStudentAnnualPlan.gross)}</strong> · After Scholarship{" "}
                              <strong className="text-indigo-700">{formatCurrencyINR(selectedStudentAnnualPlan.net)}</strong>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAnnualEstimate((v) => !v)}
                            className="text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                          >
                            {showAnnualEstimate ? "Hide Breakdown" : "View Breakdown"}
                          </button>
                        </div>
                        {showAnnualEstimate && (
                          <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 space-y-2">
                            <div className="flex flex-wrap gap-2 text-[11px]">
                              {selectedStudentAnnualPlan.items.map((it, idx) => (
                                <span
                                  key={idx}
                                  className="rounded bg-white px-2.5 py-1 border border-slate-200 text-slate-700 font-medium"
                                >
                                  {it.name}: <strong>{formatCurrencyINR(it.annual)}</strong> ({it.detail})
                                </span>
                              ))}
                            </div>
                            <p className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
                              <span>Need to issue a 1-time Full-Year consolidated invoice?</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setBulkForm((prev) => ({
                                    ...prev,
                                    classLevelId: selectedStudent.classLevelId,
                                  }));
                                  setFullYearStudentQuery("");
                                  setFullYearMode("STUDENT");
                                  setFullYearStudentId(selectedStudent.id);
                                  setTab("structures");
                                }}
                                className="font-semibold text-indigo-700 hover:underline cursor-pointer"
                              >
                                Go to Class Fee Setup &amp; Bulk Billing →
                              </button>
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Month-by-Month 12M (School) / 6M or 12M (College) Fee Tracker */}
                <MonthlyFeeCalendar
                  isCollege={isCollege}
                  academicYearName={currentYearObj?.name ?? "2026-2027"}
                  academicYearStart={currentYearObj?.startDate ?? "2026-04-01T00:00:00.000Z"}
                  admissionDate={selectedStudent.admissionDate}
                  expectedMonthlyFee={selectedStudentExpectedMonthly}
                  expectedByMonthKey={selectedStudentEstimate.expectedByMonthKey}
                  invoices={selectedStudentInvoices.map((i) => ({
                    id: i.id,
                    invoiceNumber: i.invoiceNumber,
                    title: i.title,
                    dueDate: i.dueDate,
                    totalAmount: i.totalAmount,
                    paidAmount: i.paidAmount,
                    status: i.status,
                  }))}
                  mode="ACCOUNTANT"
                  generating={scheduleBusy}
                  busyMonthKey={busyMonthKey}
                  onGenerateSchedule={handleGenerateStudentSchedule}
                  onCollectMonth={handleCollectDueMonth}
                  onCollectSelected={handleCollectSelectedMonths}
                  onCollectAllDue={handleCollectAllDueMonths}
                />

                {/* Student Fee Invoices (Pending + Paid + Late Fine Controls) */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Fee Invoices, Late Fine Controls &amp; Breakdown ({selectedStudentInvoices.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {selectedStudentInvoices.length > 0 ? (
                      selectedStudentInvoices.map((inv) => {
                        const bal = Math.max(inv.totalAmount - inv.paidAmount, 0);
                        const lateInfo = getSuggestedLateFee(inv);
                        return (
                          <div key={inv.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-slate-600">{inv.invoiceNumber}</span>
                                  <span className="text-sm font-bold text-slate-900">{inv.title}</span>
                                  <Badge
                                    variant={
                                      inv.status === "PAID"
                                        ? "success"
                                        : inv.status === "WAIVED"
                                        ? "outline"
                                        : inv.status === "PARTIAL"
                                        ? "warning"
                                        : "danger"
                                    }
                                  >
                                    {inv.status}
                                  </Badge>
                                  {lateInfo.daysLate > 0 && (
                                    <Badge variant="danger">
                                      <AlertTriangle className="h-3 w-3 mr-1" /> {lateInfo.daysLate}d Past Due Date
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  Due: {inv.dueDate} · Net Payable: {formatCurrencyINR(inv.totalAmount)} · Paid: {formatCurrencyINR(inv.paidAmount)}
                                  {inv.discountAmount > 0 ? ` · Scholarship: -${formatCurrencyINR(inv.discountAmount)}` : ""}
                                  {inv.lateFeeAmount > 0 ? ` · Fine/Late Fee: +${formatCurrencyINR(inv.lateFeeAmount)}` : ""}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {bal > 0 && inv.status !== "WAIVED" && (
                                  <>
                                    <Button size="sm" onClick={() => openSingleCollectModal(inv)}>
                                      <CreditCard className="h-3.5 w-3.5" /> Collect {formatCurrencyINR(bal)}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setAdjustLateInv(inv);
                                        setAdjustLateAmt(
                                          String(inv.lateFeeAmount > 0 ? inv.lateFeeAmount : lateInfo.suggested)
                                        );
                                        setAdjustLateReason(
                                          lateInfo.daysLate > 0
                                            ? `Late fee (${lateInfo.daysLate} days overdue)`
                                            : "Custom late fine adjustment"
                                        );
                                      }}
                                    >
                                      <Gavel className="h-3.5 w-3.5 text-amber-600" /> Fine
                                    </Button>
                                    <Button size="sm" variant="ghost" onClick={() => openWaiveModal(inv)}>
                                      Waive
                                    </Button>
                                    {inv.paidAmount === 0 && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleDeleteUnpaidInvoice(inv)}
                                        title="Delete Unpaid Mistake Bill"
                                      >
                                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                                      </Button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>

                            {inv.items.length > 0 && (
                              <div className="flex flex-wrap gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                                {inv.items.map((it, idx) => (
                                  <span key={idx} className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 border border-slate-200 font-medium text-slate-700">
                                    {it.name}: <strong>{formatCurrencyINR(it.amount)}</strong>
                                  </span>
                                ))}
                                {inv.discountAmount > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 border border-emerald-200 font-medium text-emerald-700">
                                    Scholarship: <strong>-{formatCurrencyINR(inv.discountAmount)}</strong>
                                  </span>
                                )}
                                {inv.lateFeeAmount > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-0.5 border border-red-200 font-medium text-red-700">
                                    Late/Rule Fine: <strong>+{formatCurrencyINR(inv.lateFeeAmount)}</strong>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-sm text-slate-500">
                        No invoices generated for {selectedStudent.fullName} yet. Click a due month above, open{" "}
                        <button
                          type="button"
                          onClick={() => setTab("structures")}
                          className="font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          Class Fee Setup &amp; Bulk Billing
                        </button>{" "}
                        to generate class/full-year bills, or add a custom fee bill below.
                      </p>
                    )}

                    {/* Quick Single Custom Fee Bill for This Student */}
                    <div className="border-t border-slate-100 pt-4">
                      <p className="text-xs font-bold uppercase text-slate-500 mb-2">
                        Quick Add Extra Fee Bill for {selectedStudent.fullName}
                      </p>
                      <form onSubmit={handleCreateSingleInvoice} className="grid gap-2.5 sm:grid-cols-5">
                        <Input
                          required
                          placeholder="Bill Title (e.g. Exam Fee)"
                          value={invForm.title}
                          onChange={(e) => setInvForm({ ...invForm, title: e.target.value })}
                        />
                        <Select
                          value={invForm.feeHeadId}
                          onChange={(e) => setInvForm({ ...invForm, feeHeadId: e.target.value })}
                        >
                          {feeHeads.map((f) => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </Select>
                        <Input
                          type="number"
                          required
                          placeholder="Amount (INR)"
                          value={invForm.baseAmount}
                          onChange={(e) => setInvForm({ ...invForm, baseAmount: e.target.value })}
                        />
                        <Input
                          type="date"
                          required
                          value={invForm.dueDate}
                          onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                        />
                        <Button type="submit" size="sm">
                          <Plus className="h-3.5 w-3.5" /> Add Bill
                        </Button>
                      </form>
                    </div>
                  </CardContent>
                </Card>

                {/* Complete Student Payment History */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Receipt className="h-4 w-4 text-emerald-600" />
                      Payment History — Kab, Kitna, Kaise &amp; Kis Fee Ka ({selectedStudentPayments.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {selectedStudentPayments.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 uppercase text-slate-500">
                            <tr>
                              <th className="py-2 pr-3">Date</th>
                              <th className="py-2 pr-3">Receipt #</th>
                              <th className="py-2 pr-3">Paid For (Fee Heads)</th>
                              <th className="py-2 pr-3">Mode &amp; UTR / Ref</th>
                              <th className="py-2 pr-3">Collected By</th>
                              <th className="py-2 pr-3">Amount</th>
                              <th className="py-2 text-right">Print Bill</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {selectedStudentPayments.map((p) => {
                              const parentInv = invoices.find((i) => i.id === p.invoiceId);
                              return (
                                <tr key={p.id}>
                                  <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">{formatDateShort(p.paidAt)}</td>
                                  <td className="py-2.5 pr-3 font-mono font-semibold text-blue-700">{p.receiptNumber}</td>
                                  <td className="py-2.5 pr-3">
                                    <div className="font-semibold text-slate-900">{p.invoiceTitle}</div>
                                    <div className="text-[11px] text-slate-500">
                                      {p.feeItems.length > 0 ? getPaymentFeeItemLabels(p.feeItems).join(", ") : p.invoiceNumber}
                                    </div>
                                  </td>
                                  <td className="py-2.5 pr-3">
                                    <Badge variant="outline">{p.paymentMethod}</Badge>
                                    {(p.transactionRef || p.chequeNumber) && (
                                      <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                                        UTR/Ref: {p.transactionRef || `${p.chequeNumber} (${p.chequeBank ?? ""})`}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 pr-3 text-slate-600">{p.collectorName}</td>
                                  <td className="py-2.5 pr-3 font-bold text-emerald-700">{formatCurrencyINR(p.amount)}</td>
                                  <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        setActiveReceipt({
                                          schoolName,
                                          receiptNumber: p.receiptNumber,
                                          invoiceNumber: p.invoiceNumber,
                                          title: p.invoiceTitle,
                                          studentName: selectedStudent.fullName,
                                          admissionNumber: selectedStudent.admissionNumber,
                                          className: selectedStudent.className,
                                          paidAt: p.paidAt,
                                          paymentMethod: p.paymentMethod,
                                          transactionRef: p.transactionRef ?? p.chequeNumber ?? null,
                                          amount: p.amount,
                                          discountAmount: parentInv?.discountAmount ?? p.discountAmount,
                                          lateFeeAmount: parentInv?.lateFeeAmount ?? p.lateFeeAmount,
                                          items:
                                            parentInv?.items.length
                                              ? parentInv.items
                                              : toReceiptLineItems(p.feeItems, p.invoiceTitle, p.amount),
                                          billFormat,
                                        })
                                      }
                                      title="Print Receipt"
                                    >
                                      <Printer className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => openReverseModal(p, p.paymentMethod === "CHEQUE" ? "CHEQUE_BOUNCE" : "REVERSE")}
                                      title={p.paymentMethod === "CHEQUE" ? "Mark Cheque Bounce / Reverse" : "Reverse / Refund Receipt"}
                                    >
                                      <RotateCcw className="h-3.5 w-3.5 text-red-600" />
                                    </Button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No payments recorded yet for this student.</p>
                    )}
                  </CardContent>
                </Card>
              </>
            ) : (
              <Card>
                <CardContent className="p-8 text-center text-sm text-slate-500">
                  Select a student from the left panel to view their full fee ledger and collect fees.
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: CLASS FEE SETUP, FEE HEADS & BULK INVOICE GENERATOR          */}
      {/* =================================================================== */}
      {tab === "structures" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Step 1: Manage Fee Categories (Tuition, Transport, Annual, Exam, Fine, etc.)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleCreateFeeHead} className="grid gap-3 sm:grid-cols-4">
                <Input
                  required
                  placeholder="Fee Name (e.g. Tuition Fee, Exam Fee, Annual Fee)"
                  value={newHeadName}
                  onChange={(e) => setNewHeadName(e.target.value)}
                  className="sm:col-span-2"
                />
                <Input
                  placeholder="Short description (optional)"
                  value={newHeadDesc}
                  onChange={(e) => setNewHeadDesc(e.target.value)}
                />
                <Button type="submit">
                  <Plus className="h-4 w-4" /> Add Fee Head
                </Button>
              </form>

              <div className="flex flex-wrap gap-2">
                {feeHeads.map((fh) => (
                  <div
                    key={fh.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    <span>{fh.name}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteFeeHead(fh.id)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Delete Fee Head"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Step 2: Fix Class-Wise Fees (e.g. Class 1 = ₹200, Class 2 = ₹250, or All Classes = Fixed Fee)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={handleSaveStructure} className="grid gap-3 sm:grid-cols-5">
                <Select value={structForm.classLevelId} onChange={(e) => setStructForm({ ...structForm, classLevelId: e.target.value })}>
                  <option value="ALL">All Classes (Same Fee for All)</option>
                  {classLevels.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
                <Select value={structForm.feeHeadId} onChange={(e) => setStructForm({ ...structForm, feeHeadId: e.target.value })}>
                  {feeHeads.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </Select>
                <Input
                  type="number"
                  required
                  placeholder="Amount (INR)"
                  value={structForm.amount}
                  onChange={(e) => setStructForm({ ...structForm, amount: e.target.value })}
                />
                <Select value={structForm.frequency} onChange={(e) => setStructForm({ ...structForm, frequency: e.target.value })}>
                  <option value="MONTHLY">Monthly (×12/yr)</option>
                  <option value="QUARTERLY">Quarterly (×4/yr)</option>
                  <option value="HALF_YEARLY">Half-Yearly (×2/yr)</option>
                  <option value="ANNUAL">Annual (×1/yr)</option>
                  <option value="ONE_TIME">One-Time</option>
                </Select>
                <Button type="submit" disabled={structBusy}>
                  {structBusy
                    ? "Saving..."
                    : structForm.classLevelId === "ALL"
                    ? "Apply to All Classes"
                    : "Save Class Fee"}
                </Button>
              </form>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {structuresByClass.length > 0 ? (
                  structuresByClass.map(([cId, group]) => (
                    <div key={cId} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                        <span className="font-bold text-slate-900">{group.className}</span>
                        <Badge variant="success">Base Total {formatCurrencyINR(group.total)}</Badge>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        {group.rows.map((row) => (
                          <div key={row.id} className="flex items-center justify-between">
                            <span className="text-slate-700">
                              {row.feeHeadName} <span className="text-slate-400">({row.frequency})</span>
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">{formatCurrencyINR(row.amount)}</span>
                              <button
                                type="button"
                                onClick={() => handleDeleteStructure(row.id)}
                                className="text-slate-400 hover:text-red-600 cursor-pointer"
                                title="Remove"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500 col-span-full">No class fee structures configured yet.</p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-red-200">
            <CardHeader>
              <CardTitle>Step 3: 1-Click Generate Fee Invoices for Entire Class (Auto Transport + Scholarship %)</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleBulkGenerateClassInvoices} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Target Class</label>
                    <Select
                      value={bulkForm.classLevelId}
                      onChange={(e) => setBulkForm({ ...bulkForm, classLevelId: e.target.value })}
                    >
                      <option value="ALL">All Classes</option>
                      {classLevels.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-600">Invoice / Cycle Title</label>
                    <Input
                      required
                      value={bulkForm.title}
                      onChange={(e) => setBulkForm({ ...bulkForm, title: e.target.value })}
                      placeholder="e.g. Tuition & Transport — Jan 2027"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Due Date (Last Date Without Fine)</label>
                    <Input
                      type="date"
                      required
                      value={bulkForm.dueDate}
                      onChange={(e) => setBulkForm({ ...bulkForm, dueDate: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-600 mb-1.5">Include Fee Categories from Class Setup:</p>
                  <div className="flex flex-wrap gap-2">
                    {feeHeads.map((fh) => {
                      const checked = selectedBulkHeads.includes(fh.id);
                      return (
                        <label
                          key={fh.id}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                            checked ? "border-red-500 bg-red-50 text-red-800" : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedBulkHeads((prev) =>
                                checked ? prev.filter((id) => id !== fh.id) : [...prev, fh.id]
                              )
                            }
                          />
                          {fh.name}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bulkForm.includeTransport}
                      onChange={(e) => setBulkForm({ ...bulkForm, includeTransport: e.target.checked })}
                    />
                    Auto-add Transport Fee for Bus Students (₹)
                  </label>
                  {bulkForm.includeTransport && (
                    <Input
                      type="number"
                      min="0"
                      className="w-28 h-8 text-xs"
                      value={bulkForm.transportFeeAmount}
                      onChange={(e) => setBulkForm({ ...bulkForm, transportFeeAmount: e.target.value })}
                    />
                  )}
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bulkForm.applyScholarships}
                      onChange={(e) => setBulkForm({ ...bulkForm, applyScholarships: e.target.checked })}
                    />
                    Auto-deduct Student Scholarships (%) &amp; Concessions
                  </label>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={bulkBusy}>
                    {bulkBusy ? "Generating Class Bills..." : "Generate Single Cycle Invoices for Class"}
                  </Button>
                </div>
              </form>

              <div className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase text-indigo-900">
                      Option A: Auto-Generate Full Monthly Schedule (Prorated by Each Student&apos;s Joining Month)
                    </p>
                    <p className="text-xs text-indigo-700 mt-0.5">
                      {isCollege
                        ? "College supports 6-Month Semester or 12-Month schedules. Pre-admission months are skipped automatically."
                        : "Generates all 12 monthly bills (Apr–Mar) starting from each student's admission month. Already billed months are skipped."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isCollege && (
                      <>
                        <Select
                          value={classScheduleCycle}
                          onChange={(e) => setClassScheduleCycle(e.target.value as "MONTHLY_12" | "SEMESTER_6")}
                          className="w-40 h-8 text-xs bg-white"
                        >
                          <option value="SEMESTER_6">6 Months (Semester)</option>
                          <option value="MONTHLY_12">12 Months (Annual)</option>
                        </Select>
                        {classScheduleCycle === "SEMESTER_6" && (
                          <Select
                            value={String(classSemesterHalf)}
                            onChange={(e) => setClassSemesterHalf(e.target.value === "2" ? 2 : 1)}
                            className="w-32 h-8 text-xs bg-white"
                          >
                            <option value="1">Sem 1 (M1–M6)</option>
                            <option value="2">Sem 2 (M7–M12)</option>
                          </Select>
                        )}
                      </>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      disabled={scheduleBusy}
                      onClick={handleBulkGenerateSchedule}
                    >
                      {scheduleBusy
                        ? "Generating Schedule..."
                        : isCollege
                        ? `Generate ${classScheduleCycle === "SEMESTER_6" ? "6-Month" : "12-Month"} Class Schedule`
                        : "Generate 12-Month Class Schedule"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-purple-200 bg-purple-50/50 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase text-purple-900">
                      Option B: Generate Full-Year Fee Bill (Single Consolidated Annual Invoice)
                    </p>
                    <p className="text-xs text-purple-700 mt-0.5">
                      Creates 1 consolidated Full Academic Year bill per student (prorated by joining month, with Transport &amp; Scholarship % applied). Already billed students are skipped.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-lg border border-purple-200 bg-white p-1">
                    <button
                      type="button"
                      onClick={() => setFullYearMode("CLASS")}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                        fullYearMode === "CLASS" ? "bg-purple-700 text-white" : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      Entire Target Class
                    </button>
                    <button
                      type="button"
                      onClick={() => setFullYearMode("STUDENT")}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                        fullYearMode === "STUDENT" ? "bg-purple-700 text-white" : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      Single Student
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4 items-end">
                  {fullYearMode === "STUDENT" ? (
                    <>
                      <div className="sm:col-span-2">
                        <label className="text-xs font-semibold text-purple-900">
                          Search Student by ERP / Admission # or Name
                        </label>
                        <div className="flex gap-2 mt-1">
                          <Input
                            placeholder="Search ERP # / Name..."
                            value={fullYearStudentQuery}
                            onChange={(e) => {
                              setFullYearStudentQuery(e.target.value);
                              const q = e.target.value.trim().toLowerCase();
                              const firstMatch = students.find(
                                (s) =>
                                  (bulkForm.classLevelId === "ALL" || s.classLevelId === bulkForm.classLevelId) &&
                                  (!q ||
                                    s.fullName.toLowerCase().includes(q) ||
                                    s.admissionNumber.toLowerCase().includes(q))
                              );
                              if (firstMatch) setFullYearStudentId(firstMatch.id);
                            }}
                            className="h-9 text-xs bg-white"
                          />
                          <Select
                            value={effectiveFullYearStudentId}
                            onChange={(e) => setFullYearStudentId(e.target.value)}
                            className="h-9 text-xs bg-white"
                          >
                            {fullYearPickerStudents.length === 0 ? (
                              <option value="">No matching student</option>
                            ) : (
                              fullYearPickerStudents.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.admissionNumber} · {s.fullName} ({s.className})
                                </option>
                              ))
                            )}
                          </Select>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="sm:col-span-2 rounded-lg border border-purple-200 bg-white px-3 py-2 text-xs text-slate-700">
                      Target Scope:{" "}
                      <strong>
                        {bulkForm.classLevelId === "ALL"
                          ? "All Classes"
                          : classLevels.find((c) => c.id === bulkForm.classLevelId)?.name ?? "Selected Class"}
                      </strong>{" "}
                      ({students.filter((s) => bulkForm.classLevelId === "ALL" || s.classLevelId === bulkForm.classLevelId).length} student(s))
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-semibold text-purple-900">Full-Year Due Date</label>
                    <Input
                      type="date"
                      value={fullYearDueDate}
                      onChange={(e) => setFullYearDueDate(e.target.value)}
                      className="h-9 text-xs bg-white mt-1"
                    />
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={fullYearBusy}
                    onClick={handleGenerateFullYearBill}
                    className="h-9 border-purple-400 text-purple-900 hover:bg-purple-100"
                  >
                    {fullYearBusy
                      ? "Generating..."
                      : fullYearMode === "STUDENT"
                      ? "Generate Full-Year Fee Bill"
                      : "Generate Full-Year Bills for Class"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: SCHOLARSHIPS & FEE CONCESSIONS (%)                           */}
      {/* =================================================================== */}
      {tab === "scholarships" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="h-4 w-4 text-red-600" />
                Assign Student Scholarship / Waiver
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddScholarship} className="space-y-3">
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span>Find Student (ERP # / Class / Name)</span>
                    <span className="text-slate-500">
                      {schPickStudents.length} / {students.length}
                    </span>
                  </div>
                  <Select
                    value={schStudentClassFilter}
                    onChange={(e) => {
                      const nextCls = e.target.value;
                      setSchStudentClassFilter(nextCls);
                      const firstMatch = students.find(
                        (s) => nextCls === "ALL" || s.classLevelId === nextCls
                      );
                      if (firstMatch) setSchForm((prev) => ({ ...prev, studentId: firstMatch.id }));
                    }}
                  >
                    <option value="ALL">All Classes ({students.length} Students)</option>
                    {classLevels.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      placeholder="Search ERP / Adm #, Roll #, or Name..."
                      value={schStudentQuery}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSchStudentQuery(val);
                        const q = val.trim().toLowerCase();
                        if (q) {
                          const match = students.find(
                            (s) =>
                              (schStudentClassFilter === "ALL" || s.classLevelId === schStudentClassFilter) &&
                              (s.admissionNumber.toLowerCase() === q ||
                                s.admissionNumber.toLowerCase().includes(q) ||
                                s.fullName.toLowerCase().includes(q))
                          );
                          if (match) setSchForm((prev) => ({ ...prev, studentId: match.id }));
                        }
                      }}
                      className="pl-8 bg-white"
                    />
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                    {schPickStudents.length === 0 ? (
                      <p className="p-3 text-xs text-slate-500">No students match this ERP ID / Class.</p>
                    ) : (
                      schPickStudents.slice(0, 60).map((s) => {
                        const active = s.id === schForm.studentId;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSchForm((prev) => ({ ...prev, studentId: s.id }))}
                            className={`w-full px-3 py-2 text-left text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              active ? "bg-red-50 text-red-900 font-semibold" : "hover:bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate">{s.fullName}</p>
                              <p className="text-[11px] text-slate-500 font-mono">
                                {s.admissionNumber} · Roll #{s.rollNumber}
                              </p>
                            </div>
                            <Badge variant="outline" className="shrink-0">
                              {s.className}
                            </Badge>
                          </button>
                        );
                      })
                    )}
                    {schPickStudents.length > 60 && (
                      <p className="p-2 text-center text-[11px] text-slate-400">
                        Showing first 60 matches — type ERP ID or filter class to narrow down.
                      </p>
                    )}
                  </div>
                  {schSelectedStudent && (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] text-emerald-900">
                      Selected: <strong>{schSelectedStudent.fullName}</strong> ({schSelectedStudent.className} ·{" "}
                      <span className="font-mono">{schSelectedStudent.admissionNumber}</span>)
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Scholarship / Quota Name</label>
                  <Input
                    required
                    value={schForm.title}
                    onChange={(e) => setSchForm({ ...schForm, title: e.target.value })}
                    placeholder="Merit Scholarship / RTE / Sibling"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Discount Type</label>
                    <Select
                      value={schForm.discountType}
                      onChange={(e) => setSchForm({ ...schForm, discountType: e.target.value })}
                    >
                      <option value="PERCENTAGE">Percentage (%)</option>
                      <option value="FIXED">Fixed Annual Concession (₹/yr)</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      {schForm.discountType === "PERCENTAGE" ? "Percentage (%)" : "Amount (₹)"}
                    </label>
                    <Input
                      type="number"
                      required
                      min="1"
                      max={schForm.discountType === "PERCENTAGE" ? "100" : undefined}
                      value={schForm.discountValue}
                      onChange={(e) => setSchForm({ ...schForm, discountValue: e.target.value })}
                    />
                  </div>
                </div>
                <Button type="submit" disabled={!schForm.studentId} className="w-full">
                  Save Scholarship
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="flex-wrap gap-3">
              <div>
                <CardTitle>
                  Active Student Scholarships &amp; Concessions ({filteredConcessions.length}
                  {filteredConcessions.length !== concessions.length ? ` / ${concessions.length}` : ""})
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Search by ERP Admission #, student name, quota title, or filter by class.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    placeholder="Search ERP #, name, title..."
                    value={schListQuery}
                    onChange={(e) => setSchListQuery(e.target.value)}
                    className="pl-8 w-full"
                  />
                </div>
                <Select
                  value={schListClassFilter}
                  onChange={(e) => setSchListClassFilter(e.target.value)}
                  className="w-full sm:w-36"
                >
                  <option value="ALL">All Classes</option>
                  {classLevels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={schListTypeFilter}
                  onChange={(e) => setSchListTypeFilter(e.target.value as "ALL" | "PERCENTAGE" | "FIXED")}
                  className="w-full sm:w-36"
                >
                  <option value="ALL">All Types</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Fixed (₹)</option>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const rows = [
                      ["Student", "ERP / Adm #", "Class", "Scholarship", "Session", "Type", "Value"],
                      ...filteredConcessions.map((c) => {
                        const stu = studentMetaById.get(c.studentId);
                        return [
                          stu?.fullName ?? c.studentName,
                          stu?.admissionNumber ?? "",
                          stu?.className ?? "",
                          c.title,
                          c.academicYear,
                          c.discountType,
                          c.discountValue,
                        ];
                      }),
                    ];
                    const csv = rows.map((r) => r.map((v) => toSafeCsvCell(v)).join(",")).join("\n");
                    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `Scholarships_Report_${new Date().toISOString().slice(0, 10)}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              {filteredConcessions.length > 0 ? (
                filteredConcessions.map((c) => {
                  const stu = studentMetaById.get(c.studentId);
                  return (
                    <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-slate-900">{stu?.fullName ?? c.studentName}</p>
                          {stu && (
                            <>
                              <Badge variant="outline" className="font-mono text-[11px]">
                                {stu.admissionNumber}
                              </Badge>
                              <Badge variant="outline">{stu.className}</Badge>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {c.title} · {c.academicYear}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="success">
                          {c.discountType === "PERCENTAGE"
                            ? `${c.discountValue}% OFF`
                            : `${formatCurrencyINR(c.discountValue)} OFF`}
                        </Badge>
                        {stu && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedStudentId(stu.id);
                              setTab("lookup");
                            }}
                          >
                            Fee Ledger
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteScholarship(c.id)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Remove Scholarship"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="py-6 text-sm text-slate-500">
                  No scholarships match your ERP ID / Class / Title filter.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: SCHOOL-WIDE INVOICE LEDGER                                   */}
      {/* =================================================================== */}
      {tab === "invoices" && (
        <Card>
          <CardHeader className="flex-wrap gap-3">
            <CardTitle>All Fee Invoices ({filteredAllInvoices.length})</CardTitle>
            <div className="flex flex-wrap gap-2 ml-auto">
              <Select value={reportYearFilter} onChange={(e) => setReportYearFilter(e.target.value)} className="w-full sm:w-36">
                <option value="ALL">All Sessions</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}</option>
                ))}
              </Select>
              <Input
                className="w-full sm:w-52"
                placeholder="Search student / invoice..."
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
              />
              <Select value={invoiceStatusFilter} onChange={(e) => setInvoiceStatusFilter(e.target.value)} className="w-full sm:w-36">
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="PARTIAL">Partial</option>
                <option value="OVERDUE">Overdue</option>
                <option value="PAID">Paid</option>
                <option value="WAIVED">Waived</option>
              </Select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={lateSyncBusy}
                onClick={() => handleSyncAutoLateFees("ALL")}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${lateSyncBusy ? "animate-spin" : ""}`} />{" "}
                {lateSyncBusy ? "Syncing..." : "Sync Auto Late Fees"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Invoice</th>
                    <th className="py-2 pr-4">Student</th>
                    <th className="py-2 pr-4">Fee Heads</th>
                    <th className="py-2 pr-4">Net / Paid</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAllInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 pr-4">
                        <div className="font-mono text-xs font-semibold text-slate-800">{inv.invoiceNumber}</div>
                        <div className="text-xs text-slate-500">{inv.title}</div>
                      </td>
                      <td className="py-2.5 pr-4">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(inv.studentId);
                            setTab("lookup");
                          }}
                          className="font-semibold text-red-700 hover:underline cursor-pointer text-left"
                        >
                          {inv.studentName}
                        </button>
                        <div className="text-xs text-slate-500">{inv.className} · {inv.admissionNumber}</div>
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">
                        {inv.items.map((i) => i.name).join(", ") || "—"}
                      </td>
                      <td className="py-2.5 pr-4 font-medium">
                        {formatCurrencyINR(inv.totalAmount)} /{" "}
                        <span className="text-emerald-700">{formatCurrencyINR(inv.paidAmount)}</span>
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant={
                            inv.status === "PAID"
                              ? "success"
                              : inv.status === "WAIVED"
                              ? "outline"
                              : inv.status === "PARTIAL"
                              ? "warning"
                              : "danger"
                          }
                        >
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                        {inv.status !== "PAID" && inv.status !== "WAIVED" && (
                          <>
                            <Button size="sm" onClick={() => openSingleCollectModal(inv)}>
                              Collect
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => openWaiveModal(inv)}>
                              Waive
                            </Button>
                            {inv.paidAmount === 0 && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeleteUnpaidInvoice(inv)}
                                title="Delete Unpaid Mistake Bill"
                              >
                                <Trash2 className="h-3.5 w-3.5 text-red-600" />
                              </Button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* =================================================================== */}
      {/* TAB 5: COLLECTIONS SUMMARY & MODE BREAKDOWN                        */}
      {/* =================================================================== */}
      {tab === "collections" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
            <Card className="border-emerald-200 bg-emerald-50/40">
              <CardContent className="p-4">
                <p className="text-[11px] font-medium text-emerald-700">All-Time Collected ({exactAllTimeReceipts})</p>
                <p className="text-lg font-bold text-emerald-800">{formatCurrencyINR(exactAllTimeTotal)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-slate-500">Today ({todayIso})</p>
                <p className="text-lg font-bold text-slate-900">{formatCurrencyINR(todayCollectedTotal)}</p>
              </CardContent>
            </Card>
            {["CASH", "UPI", "CARD", "CHEQUE", "NET_BANKING"].map((mode) => (
              <Card key={mode}>
                <CardContent className="p-4">
                  <p className="text-[11px] text-slate-500">{mode}</p>
                  <p className="text-base font-bold text-slate-900">{formatCurrencyINR(modeBreakdown[mode] ?? 0)}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader className="flex-wrap gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-emerald-600" />
                  Fee Receipts &amp; Collections ({filteredCollections.length})
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Showing {filteredCollections.length} matching receipt(s) · Filtered Sum:{" "}
                  <strong className="text-emerald-700">{formatCurrencyINR(filteredCollectionTotal)}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                  {(
                    [
                      ["TODAY", "Today"],
                      ["THIS_MONTH", "This Month"],
                      ["ALL", "All Loaded"],
                      ["CUSTOM", "Custom"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCollectionPreset(key)}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        collectionPreset === key ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const lines = [
                      ["Receipt #", "Date", "Student", "Adm #", "Class", "Invoice #", "Title", "Method", "UTR / Cheque", "Collector", "Amount"].join(","),
                      ...filteredCollections.map((p) =>
                        [
                          toSafeCsvCell(p.receiptNumber),
                          p.paidAt.slice(0, 10),
                          toSafeCsvCell(p.studentName),
                          toSafeCsvCell(p.admissionNumber ?? ""),
                          toSafeCsvCell(p.className ?? ""),
                          toSafeCsvCell(p.invoiceNumber),
                          toSafeCsvCell(p.invoiceTitle),
                          p.paymentMethod,
                          toSafeCsvCell(p.transactionRef ?? (p.chequeNumber ? `${p.chequeNumber} (${p.chequeBank ?? ""})` : "")),
                          toSafeCsvCell(p.collectorName),
                          p.amount.toFixed(2),
                        ].join(",")
                      ),
                    ];
                    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `Collections_${collectionPreset}_${todayIso}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <Input
                  placeholder="Search Receipt #, Student, Adm #, UTR..."
                  value={collectionSearch}
                  onChange={(e) => setCollectionSearch(e.target.value)}
                />
                <Select value={collectionModeFilter} onChange={(e) => setCollectionModeFilter(e.target.value)}>
                  <option value="ALL">All Payment Modes</option>
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="NET_BANKING">Net Banking</option>
                  <option value="CHEQUE">Cheque</option>
                </Select>
                {collectionPreset === "CUSTOM" && (
                  <>
                    <Input type="date" value={collectionFromDate} onChange={(e) => setCollectionFromDate(e.target.value)} />
                    <Input type="date" value={collectionToDate} onChange={(e) => setCollectionToDate(e.target.value)} />
                  </>
                )}
              </div>

              <div className="divide-y divide-slate-100">
                {filteredCollections.map((p) => {
                  const stuMeta = studentMetaById.get(p.studentId);
                  const parentInv = invoices.find((i) => i.id === p.invoiceId);
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <span className="font-mono text-xs font-semibold text-blue-700">{p.receiptNumber}</span>
                        <span className="ml-2 font-medium text-slate-900">{p.studentName}</span>
                        {(p.className || stuMeta?.className) && (
                          <span className="ml-1.5 text-xs text-slate-500">
                            ({p.className ?? stuMeta?.className} · {p.admissionNumber ?? stuMeta?.admissionNumber})
                          </span>
                        )}
                        <div className="text-xs text-slate-500 mt-0.5">
                          {p.invoiceTitle}
                          {p.feeItems.length > 0 ? ` — ${getPaymentFeeItemLabels(p.feeItems).join(", ")}` : ""}
                          {p.transactionRef && <span className="ml-2 font-mono">· UTR: {p.transactionRef}</span>}
                          {p.chequeNumber && (
                            <span className="ml-2 font-mono">
                              · Cheque: {p.chequeNumber} ({p.chequeBank ?? ""})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{p.paymentMethod}</Badge>
                        <span className="text-xs text-slate-400">{formatDateShort(p.paidAt)}</span>
                        <span className="font-bold text-emerald-700">{formatCurrencyINR(p.amount)}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setActiveReceipt({
                              schoolName,
                              receiptNumber: p.receiptNumber,
                              invoiceNumber: p.invoiceNumber,
                              title: p.invoiceTitle,
                              studentName: p.studentName,
                              admissionNumber: p.admissionNumber ?? stuMeta?.admissionNumber ?? "—",
                              className: p.className ?? stuMeta?.className ?? "—",
                              paidAt: p.paidAt,
                              paymentMethod: p.paymentMethod,
                              transactionRef: p.transactionRef ?? p.chequeNumber ?? null,
                              amount: p.amount,
                              discountAmount: parentInv?.discountAmount ?? p.discountAmount,
                              lateFeeAmount: parentInv?.lateFeeAmount ?? p.lateFeeAmount,
                              items:
                                parentInv?.items.length
                                  ? parentInv.items
                                  : toReceiptLineItems(p.feeItems, p.invoiceTitle, p.amount),
                              billFormat,
                            })
                          }
                          title="Print Official Receipt"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openReverseModal(p, p.paymentMethod === "CHEQUE" ? "CHEQUE_BOUNCE" : "REVERSE")}
                          title={p.paymentMethod === "CHEQUE" ? "Mark Cheque Bounce" : "Reverse / Refund Receipt"}
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {filteredCollections.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No receipts match the selected date / mode / search filters.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: STUDENT-WISE & CLASS-WISE DUE FEE REPORTS                    */}
      {/* =================================================================== */}
      {tab === "reports" && (
        <div className="space-y-5">
          {/* Dynamic KPI Strip */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Matched Students / With Due</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {reportTotals.students}{" "}
                  <span className="text-sm font-semibold text-red-600">({reportTotals.withDue} pending)</span>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500">Total Billed (Net)</p>
                <p className="text-xl font-bold text-slate-900 mt-1">{formatCurrencyINR(reportTotals.billed)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-emerald-700">Total Collected</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">{formatCurrencyINR(reportTotals.paid)}</p>
              </CardContent>
            </Card>
            <Card className="border-red-200 bg-red-50/40">
              <CardContent className="p-4">
                <p className="text-xs font-semibold text-red-700">Total Balance Due Now</p>
                <p className="text-xl font-bold text-red-700 mt-1">{formatCurrencyINR(reportTotals.due)}</p>
                {reportTotals.overdueAmount > 0 && (
                  <p className="text-[11px] font-medium text-red-600 mt-0.5">
                    Overdue: {formatCurrencyINR(reportTotals.overdueAmount)} ({reportTotals.overdueStudents} students)
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-wrap gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-5 w-5 text-red-600" />
                  Student-Wise &amp; Class-Wise Due Fee Report
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Har student ya class ka pending balance, overdue status, aur unpaid months turant dekhein, CSV/Excel export karein ya A4 register print karein.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setReportView("STUDENTS")}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      reportView === "STUDENTS" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Student-Wise ({filteredReportStudents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportView("CLASS_SUMMARY")}
                    className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      reportView === "CLASS_SUMMARY" ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Class Summary ({reportClassSummary.length})
                  </button>
                </div>

                <Select
                  value={reportYearFilter}
                  onChange={(e) => setReportYearFilter(e.target.value)}
                  className="w-36 h-8 text-xs"
                >
                  <option value="ALL">All Sessions</option>
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </Select>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={lateSyncBusy}
                  onClick={() => handleSyncAutoLateFees(reportClassFilter)}
                  title="Calculate late fee from Fee Structure rules on overdue bills"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${lateSyncBusy ? "animate-spin" : ""}`} /> Sync Late Fees
                </Button>

                {onlinePaymentsEnabled && filteredReportStudents.some((r) => r.due > 0) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={reminderBusyId === "BULK"}
                    onClick={() =>
                      handleSendDueReminders(
                        filteredReportStudents
                          .filter((r) => r.due > 0)
                          .slice(0, 25)
                          .map((r) => r.student.id),
                        "BULK"
                      )
                    }
                  >
                    <Bell className="h-3.5 w-3.5 text-red-600" />{" "}
                    {reminderBusyId === "BULK" ? "Sending..." : "Remind Top 25 Due"}
                  </Button>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const lines =
                      reportView === "CLASS_SUMMARY"
                        ? [
                            ["Class", "Total Students", "Students With Due", "Overdue Students", "Total Billed", "Total Paid", "Balance Due", "Overdue Amount", "Collection %"].join(","),
                            ...reportClassSummary.map((c) => {
                              const pct = c.billed > 0 ? Math.round((c.paid / c.billed) * 100) : 100;
                              return [
                                toSafeCsvCell(c.className),
                                c.totalStudents,
                                c.withDueCount,
                                c.overdueCount,
                                c.billed.toFixed(2),
                                c.paid.toFixed(2),
                                c.due.toFixed(2),
                                c.overdueAmount.toFixed(2),
                                `${pct}%`,
                              ].join(",");
                            }),
                          ]
                        : [
                            ["ERP / Adm No", "Student Name", "Class", "Roll No", "Phone / Contact", "Pending Bills Count", "Pending Months / Invoices", "Total Billed", "Total Paid", "Fines", "Scholarship Discount", "Balance Due", "Overdue Amount"].join(","),
                            ...filteredReportStudents.map((r) =>
                              [
                                toSafeCsvCell(r.student.admissionNumber),
                                toSafeCsvCell(r.student.fullName),
                                toSafeCsvCell(r.student.className),
                                r.student.rollNumber,
                                toSafeCsvCell(r.student.phone),
                                r.pendingCount,
                                toSafeCsvCell(r.pendingTitles.join(" | ") || "None"),
                                r.billed.toFixed(2),
                                r.paid.toFixed(2),
                                r.fines.toFixed(2),
                                r.discount.toFixed(2),
                                r.due.toFixed(2),
                                r.overdueAmount.toFixed(2),
                              ].join(",")
                            ),
                          ];
                    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    const clsTag =
                      reportClassFilter === "ALL"
                        ? "AllClasses"
                        : (classLevels.find((c) => c.id === reportClassFilter)?.name ?? "Class").replace(/\s+/g, "_");
                    a.download =
                      reportView === "CLASS_SUMMARY"
                        ? `Class_Fee_Summary_${todayIso}.csv`
                        : `Student_Due_Fees_${clsTag}_${todayIso}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const win = window.open("", "_blank", "width=1024,height=780");
                    if (!win) {
                      setErrMsg("Allow pop-ups to print the Due Fee Report register.");
                      return;
                    }
                    const escHtml = (s: string | number) =>
                      String(s)
                        .replace(/&/g, "&amp;")
                        .replace(/</g, "&lt;")
                        .replace(/>/g, "&gt;")
                        .replace(/"/g, "&quot;");
                    const clsName =
                      reportClassFilter === "ALL"
                        ? "All Classes"
                        : classLevels.find((c) => c.id === reportClassFilter)?.name ?? "Selected Class";
                    const rowsHtml =
                      reportView === "CLASS_SUMMARY"
                        ? reportClassSummary
                            .map((c) => {
                              const pct = c.billed > 0 ? Math.round((c.paid / c.billed) * 100) : 100;
                              return `<tr>
                                <td><strong>${escHtml(c.className)}</strong></td>
                                <td class="num">${c.totalStudents}</td>
                                <td class="num">${c.withDueCount}</td>
                                <td class="num">${formatCurrencyINR(c.billed)}</td>
                                <td class="num">${formatCurrencyINR(c.paid)}</td>
                                <td class="num due">${formatCurrencyINR(c.due)}</td>
                                <td class="num">${pct}%</td>
                              </tr>`;
                            })
                            .join("")
                        : filteredReportStudents
                            .map(
                              (r, i) => `<tr>
                                <td>${i + 1}</td>
                                <td class="mono">${escHtml(r.student.admissionNumber)}</td>
                                <td><strong>${escHtml(r.student.fullName)}</strong><br/><span class="muted">Roll #${escHtml(r.student.rollNumber)} · ${escHtml(r.student.phone)}</span></td>
                                <td>${escHtml(r.student.className)}</td>
                                <td class="muted">${r.pendingCount > 0 ? `${r.pendingCount} bill(s): ${escHtml(r.pendingTitles.slice(0, 3).join(", "))}${r.pendingTitles.length > 3 ? ` +${r.pendingTitles.length - 3} more` : ""}` : "Cleared"}</td>
                                <td class="num">${formatCurrencyINR(r.billed)}</td>
                                <td class="num">${formatCurrencyINR(r.paid)}</td>
                                <td class="num due">${formatCurrencyINR(r.due)}</td>
                              </tr>`
                            )
                            .join("");

                    const tableHeader =
                      reportView === "CLASS_SUMMARY"
                        ? `<tr><th>Class</th><th class="num">Students</th><th class="num">With Due</th><th class="num">Billed</th><th class="num">Collected</th><th class="num">Balance Due</th><th class="num">Collection %</th></tr>`
                        : `<tr><th>#</th><th>ERP #</th><th>Student &amp; Contact</th><th>Class</th><th>Pending Bills</th><th class="num">Billed</th><th class="num">Paid</th><th class="num">Due Now</th></tr>`;

                    win.document.write(`<!DOCTYPE html>
<html><head><title>Due Fee Report — ${escHtml(schoolName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 24px; font-size: 12px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 14px; }
  .head h1 { margin: 0; font-size: 18px; }
  .head p { margin: 3px 0 0; color: #475569; font-size: 11px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; }
  .kpi .lbl { font-size: 10px; color: #64748b; text-transform: uppercase; }
  .kpi .val { font-size: 14px; font-weight: 700; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f8fafc; font-size: 10px; text-transform: uppercase; color: #475569; border-top: 1px solid #cbd5e1; }
  .num { text-align: right; white-space: nowrap; }
  .due { color: #b91c1c; font-weight: 700; }
  .mono { font-family: ui-monospace, monospace; font-size: 11px; }
  .muted { color: #64748b; font-size: 10px; }
  .foot { margin-top: 18px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
  @media print { body { margin: 12px; } }
</style></head>
<body>
  <div class="head">
    <div>
      <h1>${escHtml(schoolName)} — ${reportView === "CLASS_SUMMARY" ? "Class-Wise Fee Collection &amp; Due Summary" : "Student-Wise Outstanding Fee Register"}</h1>
      <p>Scope: ${escHtml(clsName)} · Filter: ${escHtml(reportStatusFilter)} · Generated on ${escHtml(new Date().toLocaleString("en-IN"))}</p>
    </div>
    <div style="text-align:right"><strong>Official Fee Register</strong></div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Students (Pending)</div><div class="val">${reportTotals.students} (${reportTotals.withDue})</div></div>
    <div class="kpi"><div class="lbl">Total Billed (Net)</div><div class="val">${formatCurrencyINR(reportTotals.billed)}</div></div>
    <div class="kpi"><div class="lbl">Total Collected</div><div class="val">${formatCurrencyINR(reportTotals.paid)}</div></div>
    <div class="kpi"><div class="lbl">Balance Due Now</div><div class="val" style="color:#b91c1c">${formatCurrencyINR(reportTotals.due)}</div></div>
  </div>
  <table><thead>${tableHeader}</thead><tbody>${rowsHtml}</tbody></table>
  <div class="foot"><span>Generated via CampusCore ERP</span><span>Authorised Signatory / Accountant</span></div>
  <script>window.onload = function(){ window.print(); };</script>
</body></html>`);
                    win.document.close();
                  }}
                >
                  <Printer className="h-3.5 w-3.5" /> Print / Save PDF
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {reportView === "STUDENTS" && (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  <Input
                    placeholder="Search Name, ERP #, Phone, Roll..."
                    value={reportSearch}
                    onChange={(e) => {
                      setReportSearch(e.target.value);
                      setReportShowAll(false);
                    }}
                  />
                  <Select
                    value={reportClassFilter}
                    onChange={(e) => {
                      setReportClassFilter(e.target.value);
                      setReportShowAll(false);
                    }}
                  >
                    <option value="ALL">All Classes</option>
                    {classLevels.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={reportStatusFilter}
                    onChange={(e) =>
                      setReportStatusFilter(e.target.value as "WITH_DUE" | "OVERDUE" | "PAID_FULL" | "ALL")
                    }
                  >
                    <option value="WITH_DUE">Students With Due (&gt; ₹0)</option>
                    <option value="OVERDUE">Only Overdue (Past Due Date)</option>
                    <option value="PAID_FULL">Fully Paid (₹0 Due)</option>
                    <option value="ALL">All Active Students</option>
                  </Select>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Min Due ₹ (e.g. 1000)"
                    value={reportMinDue}
                    onChange={(e) => setReportMinDue(e.target.value)}
                  />
                  <Select
                    value={reportSort}
                    onChange={(e) =>
                      setReportSort(e.target.value as "DUE_DESC" | "NAME_ASC" | "CLASS_ASC" | "PENDING_DESC")
                    }
                  >
                    <option value="DUE_DESC">Sort: Highest Due First</option>
                    <option value="PENDING_DESC">Sort: Most Unpaid Bills</option>
                    <option value="CLASS_ASC">Sort: Class Order</option>
                    <option value="NAME_ASC">Sort: Student Name A–Z</option>
                  </Select>
                </div>
              )}

              {reportView === "STUDENTS" ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 pr-3">ERP #</th>
                          <th className="py-2.5 pr-3">Student &amp; Contact</th>
                          <th className="py-2.5 pr-3">Class</th>
                          <th className="py-2.5 pr-3">Pending Bills / Months</th>
                          <th className="py-2.5 pr-3 text-right">Billed</th>
                          <th className="py-2.5 pr-3 text-right">Paid</th>
                          <th className="py-2.5 pr-3 text-right">Due Now</th>
                          <th className="py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(reportShowAll ? filteredReportStudents : filteredReportStudents.slice(0, 150)).map((r) => (
                          <tr key={r.student.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                              {r.student.admissionNumber}
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="font-semibold text-slate-900">{r.student.fullName}</div>
                              <div className="text-[11px] text-slate-500">
                                Roll #{r.student.rollNumber} · {r.student.phone}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                              {r.student.className}
                            </td>
                            <td className="py-2.5 pr-3 text-xs text-slate-600 max-w-xs">
                              {r.pendingCount > 0 ? (
                                <div>
                                  <span className="font-semibold text-slate-800">{r.pendingCount} bill(s):</span>{" "}
                                  {r.pendingTitles.slice(0, 2).join(", ")}
                                  {r.pendingTitles.length > 2 && ` +${r.pendingTitles.length - 2} more`}
                                </div>
                              ) : (
                                <span className="text-emerald-700 font-medium">No pending bills</span>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 text-right text-xs font-medium text-slate-700 whitespace-nowrap">
                              {formatCurrencyINR(r.billed)}
                            </td>
                            <td className="py-2.5 pr-3 text-right text-xs font-medium text-emerald-700 whitespace-nowrap">
                              {formatCurrencyINR(r.paid)}
                            </td>
                            <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                              <div className={`font-bold ${r.due > 0 ? "text-red-700" : "text-emerald-700"}`}>
                                {formatCurrencyINR(r.due)}
                              </div>
                              {r.overdueAmount > 0 && (
                                <div className="text-[10px] font-semibold text-red-600">
                                  Overdue ({r.overdueCount})
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                              {onlinePaymentsEnabled && r.due > 0 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={reminderBusyId === r.student.id}
                                  onClick={() => handleSendDueReminders([r.student.id], r.student.id)}
                                  title="Send Due Fee Reminder (Email / WhatsApp)"
                                >
                                  <Bell className="h-3.5 w-3.5 text-amber-600" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant={r.due > 0 ? "default" : "outline"}
                                onClick={() => {
                                  setSelectedStudentId(r.student.id);
                                  setTab("lookup");
                                }}
                              >
                                {r.due > 0 ? "Collect Fee" : "View Ledger"}
                              </Button>
                            </td>
                          </tr>
                        ))}
                        {filteredReportStudents.length === 0 && (
                          <tr>
                            <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                              No students match the selected due report filters.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {!reportShowAll && filteredReportStudents.length > 150 && (
                    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                      <span>
                        Showing top 150 of <strong>{filteredReportStudents.length}</strong> students (Export CSV &amp; Print PDF include all {filteredReportStudents.length}).
                      </span>
                      <Button size="sm" variant="outline" onClick={() => setReportShowAll(true)}>
                        Show All {filteredReportStudents.length} Rows
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-3">Class</th>
                        <th className="py-2.5 pr-3 text-right">Students</th>
                        <th className="py-2.5 pr-3 text-right">With Due</th>
                        <th className="py-2.5 pr-3 text-right">Billed (Net)</th>
                        <th className="py-2.5 pr-3 text-right">Collected</th>
                        <th className="py-2.5 pr-3 text-right">Balance Due</th>
                        <th className="py-2.5 pr-3 text-right">Collection %</th>
                        <th className="py-2.5 text-right">Drill Down</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reportClassSummary.map((c) => {
                        const pct = c.billed > 0 ? Math.round((c.paid / c.billed) * 100) : 100;
                        return (
                          <tr key={c.classLevelId} className="hover:bg-slate-50/70">
                            <td className="py-2.5 pr-3 font-semibold text-slate-900">{c.className}</td>
                            <td className="py-2.5 pr-3 text-right">{c.totalStudents}</td>
                            <td className="py-2.5 pr-3 text-right">
                              <span className={c.withDueCount > 0 ? "font-semibold text-red-700" : "text-emerald-700"}>
                                {c.withDueCount}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-right font-medium">{formatCurrencyINR(c.billed)}</td>
                            <td className="py-2.5 pr-3 text-right font-medium text-emerald-700">
                              {formatCurrencyINR(c.paid)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-bold text-red-700">
                              {formatCurrencyINR(c.due)}
                            </td>
                            <td className="py-2.5 pr-3 text-right">
                              <Badge variant={pct >= 80 ? "success" : pct >= 50 ? "warning" : "danger"}>{pct}%</Badge>
                            </td>
                            <td className="py-2.5 text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setReportClassFilter(c.classLevelId);
                                  setReportView("STUDENTS");
                                }}
                              >
                                View Students →
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                      {reportClassSummary.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                            No class data available.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 7: CUSTOM SCHOOL BILL / RECEIPT FORMAT UPLOADER                 */}
      {/* =================================================================== */}
      {tab === "bill-format" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileText className="h-4 w-4 text-red-600" />
                Upload Custom School Fee Bill Format ({schoolName})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveBillFormat} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Upload School Bill Header / Letterhead Template (PNG, JPG, WEBP)
                  </label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                      <Upload className="h-4 w-4" />
                      {templateUploading ? "Uploading..." : "Choose Bill Format Image"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadBillTemplate(file);
                        }}
                      />
                    </label>
                    {billFormat.templateUrl && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setBillFormat((prev) => ({ ...prev, templateUrl: null }))}
                      >
                        Remove Image
                      </Button>
                    )}
                  </div>
                  {billFormat.templateUrl && (
                    <img
                      src={billFormat.templateUrl}
                      alt="Uploaded Bill Format Preview"
                      loading="lazy"
                      decoding="async"
                      className="mt-3 max-h-28 rounded-lg border border-slate-200 object-contain bg-white p-1"
                    />
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Print Layout Mode</label>
                  <Select
                    value={billFormat.layoutMode || "CAMPUSCORE_DEFAULT"}
                    onChange={(e) => setBillFormat((prev) => ({ ...prev, layoutMode: e.target.value }))}
                  >
                    <option value="CAMPUSCORE_DEFAULT">CampusCore Official Signature Format (Recommended — Includes Powered by CampusCore)</option>
                    <option value="HEADER_BANNER">Custom Uploaded Image as Top Letterhead Banner</option>
                    <option value="FULL_WATERMARK">Custom Uploaded Image as Full-Page Watermark</option>
                    <option value="CLASSIC">Classic Logo + School Text Header</option>
                  </Select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Custom Header / Affiliation / Trust Subtitle</label>
                  <Input
                    value={billFormat.headerText ?? ""}
                    onChange={(e) => setBillFormat((prev) => ({ ...prev, headerText: e.target.value }))}
                    placeholder="e.g. Managed by Sunrise Educational Trust · CBSE Affiliation No. 123456"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600">Bill Footer / Terms &amp; Instructions</label>
                  <Input
                    value={billFormat.footerText ?? ""}
                    onChange={(e) => setBillFormat((prev) => ({ ...prev, footerText: e.target.value }))}
                    placeholder="e.g. Fee once paid is non-refundable. Late fine ₹20/day after 10th of month."
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={templateSaving}>
                    {templateSaving ? "Saving Format..." : "Save School Bill Format"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setActiveReceipt({
                        schoolName,
                        receiptNumber: "RCPT-2026-SAMPLE",
                        invoiceNumber: "INV-2026-0001",
                        title: "Sample School Fee Bill Preview",
                        studentName: selectedStudent?.fullName ?? "Aarav Sharma",
                        admissionNumber: selectedStudent?.admissionNumber ?? "ADM-2026-0001",
                        className: selectedStudent?.className ?? "Class 1-A",
                        paidAt: new Date().toISOString(),
                        paymentMethod: "UPI",
                        transactionRef: "623489012345",
                        amount: 550,
                        discountAmount: 100,
                        lateFeeAmount: 50,
                        items: [
                          { name: "Tuition Fee", amount: 200 },
                          { name: "Transport Fee", amount: 300 },
                          { name: "Exam Fee", amount: 100 },
                        ],
                        billFormat,
                        isPreview: true,
                      })
                    }
                  >
                    <Printer className="h-4 w-4" /> Preview Sample Bill Print
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Har School ka Apna Bill Format Kaise Kaam Karta Hai?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-600">
              <p>
                1. Har school apna custom <strong>Letterhead / Bill Banner image</strong> (logo, trust naam, affiliation number, stamp design ke saath) yahan upload kar sakta hai.
              </p>
              <p>
                2. <strong>Top Letterhead Banner</strong> mode mein aapka uploaded banner bill ke bilkul upar print hoga; <strong>Full-Page Watermark</strong> mode mein poore A4/A5 bill ke background mein dikhega.
              </p>
              <p>
                3. Har receipt par student ke fee components (Tuition, Transport, Annual, Exam), Scholarship discount, Late/Rule Fine, aur UPI UTR / Cheque number automatically print honge.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* =================================================================== */}
      {/* COLLECT FEE MODAL (With Strict UPI UTR Security Check)              */}
      {/* =================================================================== */}
      {collectingTarget && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Collect Fee at Desk</h3>
                <p className="text-xs text-slate-500">
                  {collectingTarget.studentName} ({collectingTarget.className})
                </p>
              </div>
              <button onClick={() => setCollectingTarget(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-900">{collectingTarget.title}</div>
              <div className="text-red-700 font-bold">
                Total Balance Due: {formatCurrencyINR(collectingTarget.totalBalance)}
              </div>
            </div>

            <form onSubmit={submitCollectPayment} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Amount Paying Now (Supports Partial &amp; Decimals)</label>
                <Input
                  type="number"
                  required
                  step="0.01"
                  min={collectingTarget.totalBalance < 1 ? "0.01" : "1"}
                  max={Math.max(1, collectingTarget.totalBalance)}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600">Payment Mode</label>
                <Select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI / QR Code (UTR Mandatory)</option>
                  <option value="CARD">Debit / Credit Card</option>
                  <option value="NET_BANKING">Net Banking / NEFT / IMPS</option>
                  <option value="CHEQUE">Cheque / DD</option>
                </Select>
              </div>

              {payMethod === "UPI" ? (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-red-700">
                    UPI UTR / Transaction Number * (Duplicate Blocked)
                  </label>
                  <Input
                    required
                    minLength={6}
                    placeholder="Enter 12-digit UPI UTR (e.g. 623489012345)"
                    value={txnRef}
                    onChange={(e) => setTxnRef(e.target.value.toUpperCase())}
                  />
                  <p className="text-[11px] text-slate-500">
                    Ek UTR number sirf ek hi payment mein use ho sakta hai; kisi aur student mein duplicate entry reject ho jayegi.
                  </p>
                </div>
              ) : payMethod === "CHEQUE" ? (
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    placeholder="Cheque Number"
                    value={chequeNo}
                    onChange={(e) => setChequeNo(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Bank Name"
                    value={chequeBank}
                    onChange={(e) => setChequeBank(e.target.value)}
                  />
                </div>
              ) : payMethod !== "CASH" ? (
                <Input
                  placeholder="Card / NEFT Transaction Ref No."
                  value={txnRef}
                  onChange={(e) => setTxnRef(e.target.value.toUpperCase())}
                />
              ) : null}

              <Input
                placeholder="Remarks (e.g. Paid by parent at Counter 1)"
                value={payRemarks}
                onChange={(e) => setPayRemarks(e.target.value)}
              />

              <Button type="submit" className="w-full" disabled={collectingBusy}>
                <Printer className="h-4 w-4" />
                {collectingBusy ? "Recording Payment..." : `Confirm ${formatCurrencyINR(Number(payAmount) || 0)} & Print Receipt`}
              </Button>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* =================================================================== */}
      {/* IMPOSE FINE MODAL (Rule Break / Discipline / Library / Custom)      */}
      {/* =================================================================== */}
      {fineModalOpen && selectedStudent && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Impose Fine (Admin / Fee Desk Control)</h3>
                <p className="text-xs text-slate-500">
                  {selectedStudent.fullName} ({selectedStudent.className})
                </p>
              </div>
              <button onClick={() => setFineModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleImposeFine} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Fine Category</label>
                <Select value={fineCategory} onChange={(e) => setFineCategory(e.target.value)}>
                  <option value="Rule Break / Discipline Fine">Rule Break / Discipline Fine</option>
                  <option value="Late Fee Fine">Late Fee Fine</option>
                  <option value="Library Late / Book Damage Fine">Library Late / Book Damage Fine</option>
                  <option value="Lab Equipment Breakage Fine">Lab Equipment Breakage Fine</option>
                  <option value="Uniform / ID Card Fine">Uniform / ID Card Fine</option>
                  <option value="Custom Fine">Custom Fine</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Fine Amount (₹)</label>
                <Input
                  type="number"
                  required
                  min="1"
                  value={fineAmount}
                  onChange={(e) => setFineAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Reason / Remarks</label>
                <Input
                  required
                  placeholder="Exact reason for fine..."
                  value={fineReason}
                  onChange={(e) => setFineReason(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={fineBusy}>
                {fineBusy ? "Saving Fine..." : `Add ${formatCurrencyINR(Number(fineAmount) || 0)} Fine to Student Ledger`}
              </Button>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* =================================================================== */}
      {/* ADJUST / WAIVE LATE FEE ON INVOICE MODAL                            */}
      {/* =================================================================== */}
      {adjustLateInv && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Adjust / Waive Late Fine</h3>
                <p className="text-xs text-slate-500">
                  {adjustLateInv.invoiceNumber} — {adjustLateInv.title} (Due: {adjustLateInv.dueDate})
                </p>
              </div>
              <button onClick={() => setAdjustLateInv(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveLateFeeAdjustment} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Late Fine Amount (₹0 to Waive Completely)
                </label>
                <Input
                  type="number"
                  required
                  min="0"
                  value={adjustLateAmt}
                  onChange={(e) => setAdjustLateAmt(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Reason / Approval Note</label>
                <Input
                  value={adjustLateReason}
                  onChange={(e) => setAdjustLateReason(e.target.value)}
                  placeholder="Optional note for audit log"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1">Save Late Fine</Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAdjustLateAmt("0")}
                >
                  Set ₹0 (No Fine)
                </Button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* =================================================================== */}
      {/* SECURE FEE WAIVER CONFIRMATION MODAL (Password + Reason Required)   */}
      {/* =================================================================== */}
      {waiveInv && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 border border-red-100">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Authorize Fee Waiver</h3>
                  <p className="text-xs text-slate-500">
                    {waiveInv.invoiceNumber} · {waiveInv.studentName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWaiveInv(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
              <p className="font-semibold">
                Pending Balance to Waive: {formatCurrencyINR(Math.max(0, waiveInv.totalAmount - waiveInv.paidAmount))}
              </p>
              <p>
                Once marked WAIVED, this invoice will be removed from pending dues and permanently recorded in the compliance audit log.
              </p>
            </div>

            {waiveError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {waiveError}
              </div>
            )}

            <form onSubmit={handleConfirmWaive} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Waiver Reason * (min 5 chars)
                </label>
                <Input
                  required
                  value={waiveReason}
                  onChange={(e) => setWaiveReason(e.target.value)}
                  placeholder="e.g. Principal approved 100% hardship waiver / Duplicate bill"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Type <span className="font-mono font-bold text-red-700">WAIVE</span> to confirm *
                </label>
                <Input
                  required
                  value={waiveConfirmText}
                  onChange={(e) => setWaiveConfirmText(e.target.value)}
                  placeholder="Type WAIVE"
                  className="font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Account Password * (Security Verification)
                </label>
                <Input
                  type="password"
                  required
                  value={waivePassword}
                  onChange={(e) => setWaivePassword(e.target.value)}
                  placeholder="Enter your login password"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setWaiveInv(null)}
                  disabled={waiveBusy}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                  disabled={waiveBusy}
                >
                  {waiveBusy ? "Verifying..." : "Confirm Fee Waiver"}
                </Button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* =================================================================== */}
      {/* SECURE RECEIPT REVERSE / CHEQUE BOUNCE MODAL                        */}
      {/* =================================================================== */}
      {reversePay && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 border border-red-100">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Reverse / Cheque Bounce Receipt</h3>
                  <p className="text-xs text-slate-500">
                    {reversePay.receiptNumber} · {reversePay.studentName} ({formatCurrencyINR(reversePay.amount)})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReversePay(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {reversePay.paymentMethod === "CHEQUE" && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setReverseAction("CHEQUE_BOUNCE")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                    reverseAction === "CHEQUE_BOUNCE"
                      ? "border-red-600 bg-red-50 text-red-800"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Mark Cheque Bounce
                </button>
                <button
                  type="button"
                  onClick={() => setReverseAction("REVERSE")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                    reverseAction === "REVERSE"
                      ? "border-red-600 bg-red-50 text-red-800"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Reverse / Refund
                </button>
              </div>
            )}

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              This will restore <strong>{formatCurrencyINR(reversePay.amount)}</strong> back as due balance on invoice{" "}
              <strong>{reversePay.invoiceNumber}</strong> and log your authorization permanently.
            </div>

            {reverseError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {reverseError}
              </div>
            )}

            <form onSubmit={handleConfirmReversePayment} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason * (min 5 chars)
                </label>
                <Input
                  required
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="e.g. Cheque returned / Wrong amount entered"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Type{" "}
                  <span className="font-mono font-bold text-red-700">
                    {reverseAction === "CHEQUE_BOUNCE" ? "BOUNCE" : "REVERSE"}
                  </span>{" "}
                  to confirm *
                </label>
                <Input
                  required
                  value={reverseConfirmText}
                  onChange={(e) => setReverseConfirmText(e.target.value)}
                  placeholder={`Type ${reverseAction === "CHEQUE_BOUNCE" ? "BOUNCE" : "REVERSE"}`}
                  className="font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Account Password *
                </label>
                <Input
                  type="password"
                  required
                  value={reversePassword}
                  onChange={(e) => setReversePassword(e.target.value)}
                  placeholder="Enter your login password"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setReversePay(null)} disabled={reverseBusy}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1 bg-red-600 hover:bg-red-700 text-white" disabled={reverseBusy}>
                  {reverseBusy ? "Processing..." : reverseAction === "CHEQUE_BOUNCE" ? "Confirm Bounce" : "Confirm Reversal"}
                </Button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}

      {activeReceipt && <FeeReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />}
    </div>
  );
}
