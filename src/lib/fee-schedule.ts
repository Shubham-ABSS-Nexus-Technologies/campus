export interface ScheduleInvoiceInput {
  id: string;
  invoiceNumber: string;
  title: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  status: string;
}

export type MonthFeeStatus =
  | "PRE_ADMISSION"
  | "PAID"
  | "WAIVED"
  | "PARTIAL"
  | "OVERDUE"
  | "UNPAID";

export interface MonthlyFeeSlot {
  monthIndex: number; // 0..11 in academic year
  monthKey: string; // YYYY-MM
  shortLabel: string; // e.g. Apr 2026
  longLabel: string; // e.g. April 2026
  defaultDueDate: string; // YYYY-MM-10
  isPreAdmission: boolean;
  isBilled: boolean;
  status: MonthFeeStatus;
  expectedAmount: number;
  billedAmount: number;
  paidAmount: number;
  unpaidAmount: number;
  matchedInvoices: ScheduleInvoiceInput[];
}

export interface MonthlyFeeScheduleResult {
  joinMonthKey: string;
  joinMonthLabel: string;
  academicStartKey: string;
  months: MonthlyFeeSlot[];
  summary: {
    totalSlots: number;
    activeMonths: number;
    preAdmissionMonths: number;
    paidMonths: number;
    unpaidMonths: number;
    totalPaid: number;
    totalUnpaid: number;
  };
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function toMonthKey(d: Date | string): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(dt.getTime())) {
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  }
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthKeyLabel(monthKey: string, long = false): string {
  const [yStr, mStr] = monthKey.split("-");
  const mIdx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${long ? MONTH_LONG[mIdx] : MONTH_SHORT[mIdx]} ${yStr}`;
}

export function listAcademicYearMonths(
  academicYearStart?: string | Date | null,
  monthsTotal = 12
): Array<{ monthIndex: number; year: number; month0: number; monthKey: string; shortLabel: string; longLabel: string; defaultDueDate: string }> {
  const startDt = academicYearStart ? new Date(academicYearStart) : new Date(new Date().getFullYear(), 3, 1);
  const baseYear = Number.isNaN(startDt.getTime()) ? new Date().getFullYear() : startDt.getUTCFullYear();
  const baseMonth0 = Number.isNaN(startDt.getTime()) ? 3 : startDt.getUTCMonth();

  const out = [];
  for (let i = 0; i < monthsTotal; i++) {
    const dt = new Date(Date.UTC(baseYear, baseMonth0 + i, 1));
    const y = dt.getUTCFullYear();
    const m0 = dt.getUTCMonth();
    const mNum = String(m0 + 1).padStart(2, "0");
    out.push({
      monthIndex: i,
      year: y,
      month0: m0,
      monthKey: `${y}-${mNum}`,
      shortLabel: `${MONTH_SHORT[m0]} ${y}`,
      longLabel: `${MONTH_LONG[m0]} ${y}`,
      defaultDueDate: `${y}-${mNum}-10`,
    });
  }
  return out;
}

function isFullYearInvoice(title: string): boolean {
  const low = title.toLowerCase();
  return low.includes("full academic year") || low.includes("full year") || low.includes("annual package");
}

function matchInvoiceToMonth(inv: ScheduleInvoiceInput, monthKey: string, shortLabel: string, longLabel: string): boolean {
  if (isFullYearInvoice(inv.title)) return false;
  const titleLower = inv.title.toLowerCase();
  const [yStr, mStr] = monthKey.split("-");
  const m0 = Number(mStr) - 1;
  const shortMonth = MONTH_SHORT[m0].toLowerCase();
  const longMonth = MONTH_LONG[m0].toLowerCase();

  if (
    titleLower.includes(shortLabel.toLowerCase()) ||
    titleLower.includes(longLabel.toLowerCase()) ||
    (titleLower.includes(longMonth) && titleLower.includes(yStr)) ||
    (new RegExp(`\\b${shortMonth}\\b`).test(titleLower) && titleLower.includes(yStr))
  ) {
    return true;
  }

  return inv.dueDate.slice(0, 7) === monthKey;
}

export interface FeeRuleInput {
  feeHeadName: string;
  amount: number;
  frequency: string;
}

export interface ConcessionInput {
  discountType: string;
  discountValue: number;
}

export interface StudentAnnualEstimateResult {
  expectedMonthlyBase: number;
  expectedByMonthKey: Record<string, number>;
  totalAnnualGross: number;
  totalAnnualDiscount: number;
  totalAnnualNet: number;
  activeMonthCount: number;
  items: Array<{ name: string; annual: number; detail: string }>;
}

const ANNUAL_FREQ_MULTIPLIER: Record<string, number> = {
  MONTHLY: 12,
  QUARTERLY: 4,
  HALF_YEARLY: 2,
  ANNUAL: 1,
  ONE_TIME: 1,
};

/**
 * Single deterministic fee calculator shared across Accountant Desk, Student Portal,
 * Parent Portal, and Billing Engines so monthly slots match Annual Estimate 100%.
 */
export function computeMonthlyScheduleEstimates(params: {
  academicYearStart?: string | Date | null;
  admissionDate?: string | Date | null;
  rules: FeeRuleInput[];
  isHostelResident: boolean;
  hasBusRoute?: boolean;
  transportMonthlyFee: number;
  transportRouteName?: string | null;
  concessions: ConcessionInput[];
}): StudentAnnualEstimateResult {
  const all12 = listAcademicYearMonths(params.academicYearStart, 12);
  const startKey = all12[0].monthKey;
  const rawJoinKey = params.admissionDate ? toMonthKey(params.admissionDate) : startKey;
  const joinKey = rawJoinKey < startKey ? startKey : rawJoinKey;
  const activeMonths = all12.filter((m) => m.monthKey >= joinKey);
  const activeMonthCount = Math.max(1, activeMonths.length);

  const allowTransport = !params.isHostelResident && (params.hasBusRoute ?? params.transportMonthlyFee > 0);
  const nonTransportRules = params.rules.filter(
    (r) => !r.feeHeadName.toLowerCase().includes("transport")
  );
  const transportStructureRule = params.rules.find((r) =>
    r.feeHeadName.toLowerCase().includes("transport")
  );
  const effectiveTransportMonthly = allowTransport
    ? params.transportMonthlyFee > 0
      ? params.transportMonthlyFee
      : transportStructureRule?.amount ?? 0
    : 0;

  const expectedByMonthKey: Record<string, number> = {};
  let totalAnnualGross = 0;
  let totalAnnualDiscount = 0;

  for (const m of activeMonths) {
    let monthGross = 0;
    for (const r of nonTransportRules) {
      if (r.frequency === "MONTHLY") {
        monthGross += r.amount;
      } else if (r.frequency === "QUARTERLY" && m.monthIndex % 3 === 0) {
        monthGross += r.amount;
      } else if (r.frequency === "HALF_YEARLY" && m.monthIndex % 6 === 0) {
        monthGross += r.amount;
      } else if ((r.frequency === "ANNUAL" || r.frequency === "ONE_TIME") && m.monthKey === joinKey) {
        monthGross += r.amount;
      }
    }
    if (effectiveTransportMonthly > 0) {
      monthGross += effectiveTransportMonthly;
    }

    let monthDisc = 0;
    for (const c of params.concessions) {
      if (c.discountType === "PERCENTAGE") {
        monthDisc += (monthGross * Math.min(100, Math.max(0, c.discountValue))) / 100;
      } else {
        monthDisc += Math.max(0, c.discountValue) / activeMonthCount;
      }
    }
    monthDisc = Math.min(monthGross, Math.round(monthDisc * 100) / 100);
    const monthNet = Math.max(0, Math.round((monthGross - monthDisc) * 100) / 100);
    expectedByMonthKey[m.monthKey] = monthNet;
    totalAnnualGross += monthGross;
    totalAnnualDiscount += monthDisc;
  }

  totalAnnualGross = Math.round(totalAnnualGross * 100) / 100;
  totalAnnualDiscount = Math.min(totalAnnualGross, Math.round(totalAnnualDiscount * 100) / 100);
  const totalAnnualNet = Math.max(0, Math.round((totalAnnualGross - totalAnnualDiscount) * 100) / 100);

  // Recurring monthly baseline (excluding one-time/annual/quarterly spikes)
  const monthlyRecurringGross =
    nonTransportRules
      .filter((r) => r.frequency === "MONTHLY")
      .reduce((s, r) => s + r.amount, 0) + effectiveTransportMonthly;
  let monthlyRecurringDisc = 0;
  for (const c of params.concessions) {
    if (c.discountType === "PERCENTAGE") {
      monthlyRecurringDisc += (monthlyRecurringGross * Math.min(100, Math.max(0, c.discountValue))) / 100;
    } else {
      monthlyRecurringDisc += Math.max(0, c.discountValue) / activeMonthCount;
    }
  }
  const expectedMonthlyBase = Math.max(
    0,
    Math.round((monthlyRecurringGross - monthlyRecurringDisc) * 100) / 100
  );

  // Annual itemized breakdown matching activeMonths frequencies
  const items: Array<{ name: string; annual: number; detail: string }> = nonTransportRules.map((r) => {
    const mult =
      r.frequency === "MONTHLY"
        ? activeMonthCount
        : r.frequency === "QUARTERLY"
        ? activeMonths.filter((m) => m.monthIndex % 3 === 0).length
        : r.frequency === "HALF_YEARLY"
        ? activeMonths.filter((m) => m.monthIndex % 6 === 0).length
        : ANNUAL_FREQ_MULTIPLIER[r.frequency] ?? 1;
    const annual = Math.round(r.amount * mult * 100) / 100;
    return {
      name: r.feeHeadName,
      annual,
      detail: `₹${r.amount.toLocaleString("en-IN")} × ${mult} (${r.frequency})`,
    };
  });
  if (effectiveTransportMonthly > 0) {
    items.push({
      name: `Transport Fee (${params.transportRouteName ?? "Bus"})`,
      annual: Math.round(effectiveTransportMonthly * activeMonthCount * 100) / 100,
      detail: `₹${effectiveTransportMonthly.toLocaleString("en-IN")} × ${activeMonthCount} (MONTHLY)`,
    });
  }

  return {
    expectedMonthlyBase,
    expectedByMonthKey,
    totalAnnualGross,
    totalAnnualDiscount,
    totalAnnualNet,
    activeMonthCount,
    items,
  };
}

export function buildMonthlyFeeSchedule(params: {
  academicYearStart?: string | Date | null;
  admissionDate?: string | Date | null;
  invoices: ScheduleInvoiceInput[];
  expectedMonthlyFee: number;
  expectedByMonthKey?: Record<string, number>;
  cycleMonths?: 6 | 12;
  semesterHalf?: 1 | 2;
  todayIso?: string;
}): MonthlyFeeScheduleResult {
  const cycleMonths = params.cycleMonths === 6 ? 6 : 12;
  const semesterHalf = params.semesterHalf === 2 ? 2 : 1;
  const all12 = listAcademicYearMonths(params.academicYearStart, 12);
  const academicStartKey = all12[0].monthKey;

  const rawJoinKey = params.admissionDate ? toMonthKey(params.admissionDate) : academicStartKey;
  const joinMonthKey = rawJoinKey < academicStartKey ? academicStartKey : rawJoinKey;
  const joinMonthLabel = formatMonthKeyLabel(joinMonthKey, false);

  const sliceStart = cycleMonths === 6 && semesterHalf === 2 ? 6 : 0;
  const targetMonths = all12.slice(sliceStart, sliceStart + cycleMonths);

  const todayStr = params.todayIso ?? new Date().toISOString().slice(0, 10);
  const currentMonthKey = todayStr.slice(0, 7);

  // Check if a full-year invoice is already paid
  const fullYearPaidInv = params.invoices.find(
    (inv) => isFullYearInvoice(inv.title) && inv.status === "PAID"
  );

  const slots: MonthlyFeeSlot[] = targetMonths.map((m) => {
    const isPreAdmission = m.monthKey < joinMonthKey;
    if (isPreAdmission) {
      return {
        monthIndex: m.monthIndex,
        monthKey: m.monthKey,
        shortLabel: m.shortLabel,
        longLabel: m.longLabel,
        defaultDueDate: m.defaultDueDate,
        isPreAdmission: true,
        isBilled: false,
        status: "PRE_ADMISSION",
        expectedAmount: 0,
        billedAmount: 0,
        paidAmount: 0,
        unpaidAmount: 0,
        matchedInvoices: [],
      };
    }

    const matched = params.invoices.filter((inv) =>
      matchInvoiceToMonth(inv, m.monthKey, m.shortLabel, m.longLabel)
    );

    if (matched.length > 0) {
      const nonWaived = matched.filter((i) => i.status !== "WAIVED");
      if (nonWaived.length === 0) {
        return {
          monthIndex: m.monthIndex,
          monthKey: m.monthKey,
          shortLabel: m.shortLabel,
          longLabel: m.longLabel,
          defaultDueDate: m.defaultDueDate,
          isPreAdmission: false,
          isBilled: true,
          status: "WAIVED",
          expectedAmount: 0,
          billedAmount: 0,
          paidAmount: 0,
          unpaidAmount: 0,
          matchedInvoices: matched,
        };
      }

      const billedAmount = nonWaived.reduce((s, i) => s + i.totalAmount, 0);
      const paidAmount = nonWaived.reduce((s, i) => s + i.paidAmount, 0);
      const unpaidAmount = Math.max(0, Math.round((billedAmount - paidAmount) * 100) / 100);

      let status: MonthFeeStatus = "UNPAID";
      if (unpaidAmount <= 0) {
        status = "PAID";
      } else if (paidAmount > 0) {
        status = "PARTIAL";
      } else if (nonWaived.some((i) => i.status === "OVERDUE" || i.dueDate.slice(0, 10) < todayStr)) {
        status = "OVERDUE";
      }

      return {
        monthIndex: m.monthIndex,
        monthKey: m.monthKey,
        shortLabel: m.shortLabel,
        longLabel: m.longLabel,
        defaultDueDate: m.defaultDueDate,
        isPreAdmission: false,
        isBilled: true,
        status,
        expectedAmount: billedAmount,
        billedAmount,
        paidAmount,
        unpaidAmount,
        matchedInvoices: matched,
      };
    }

    // No monthly invoice generated yet for this active month
    const slotExpected = Math.max(
      0,
      Math.round((params.expectedByMonthKey?.[m.monthKey] ?? params.expectedMonthlyFee) * 100) / 100
    );

    if (fullYearPaidInv) {
      return {
        monthIndex: m.monthIndex,
        monthKey: m.monthKey,
        shortLabel: m.shortLabel,
        longLabel: m.longLabel,
        defaultDueDate: m.defaultDueDate,
        isPreAdmission: false,
        isBilled: true,
        status: "PAID",
        expectedAmount: slotExpected,
        billedAmount: slotExpected,
        paidAmount: slotExpected,
        unpaidAmount: 0,
        matchedInvoices: [fullYearPaidInv],
      };
    }

    const expected = slotExpected;
    const isPastMonth = m.monthKey < currentMonthKey || (m.monthKey === currentMonthKey && todayStr > m.defaultDueDate);

    return {
      monthIndex: m.monthIndex,
      monthKey: m.monthKey,
      shortLabel: m.shortLabel,
      longLabel: m.longLabel,
      defaultDueDate: m.defaultDueDate,
      isPreAdmission: false,
      isBilled: false,
      status: expected === 0 ? "PAID" : isPastMonth ? "OVERDUE" : "UNPAID",
      expectedAmount: expected,
      billedAmount: 0,
      paidAmount: 0,
      unpaidAmount: expected,
      matchedInvoices: [],
    };
  });

  const activeSlots = slots.filter((s) => !s.isPreAdmission);
  const preAdmissionMonths = slots.filter((s) => s.isPreAdmission).length;
  const paidMonths = activeSlots.filter((s) => s.status === "PAID" || s.status === "WAIVED").length;
  const unpaidMonths = activeSlots.filter(
    (s) => s.status === "UNPAID" || s.status === "OVERDUE" || s.status === "PARTIAL"
  ).length;

  return {
    joinMonthKey,
    joinMonthLabel,
    academicStartKey,
    months: slots,
    summary: {
      totalSlots: slots.length,
      activeMonths: activeSlots.length,
      preAdmissionMonths,
      paidMonths,
      unpaidMonths,
      totalPaid: Math.round(activeSlots.reduce((s, x) => s + x.paidAmount, 0) * 100) / 100,
      totalUnpaid: Math.round(activeSlots.reduce((s, x) => s + x.unpaidAmount, 0) * 100) / 100,
    },
  };
}
