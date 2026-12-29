import type { InstitutionTypeValue, TenantModuleFlags } from "./institution";

export type SaasModuleKey =
  | "ACADEMICS"
  | "ADMISSIONS"
  | "ATTENDANCE"
  | "FEES"
  | "EXAMS"
  | "COMMUNICATION"
  | "ONLINE_PAYMENTS"
  | "TRANSPORT"
  | "LIBRARY"
  | "PAYROLL"
  | "HOSTEL"
  | "ONLINE_EXAMS"
  | "PLACEMENTS"
  | "AI_ASSISTANT"
  | "BIOMETRIC"
  | "MULTI_BRANCH";

export interface SaasModuleMeta {
  key: SaasModuleKey;
  label: string;
  tier: "CORE" | "GROWTH" | "ENTERPRISE";
  desc: string;
}

export const SAAS_MODULE_CATALOG: SaasModuleMeta[] = [
  { key: "ACADEMICS", label: "Academics & Timetable", tier: "CORE", desc: "Classes, subjects, timetable & calendar" },
  { key: "ADMISSIONS", label: "Admissions & Bulk Import", tier: "CORE", desc: "Student directory, bulk CSV & certificates" },
  { key: "ATTENDANCE", label: "Smart Attendance", tier: "CORE", desc: "30-sec daily / subject-wise attendance & leaves" },
  { key: "FEES", label: "Offline Fee Desk", tier: "CORE", desc: "Fee structures, cash/UPI UTR/cheque, receipts & due reports" },
  { key: "EXAMS", label: "Exams & Report Cards", tier: "CORE", desc: "Marks entry, NEP 2020 report cards & CGPA transcripts" },
  { key: "COMMUNICATION", label: "Communication & Homework", tier: "CORE", desc: "Notices, homework, messages, PTM & helpdesk" },
  { key: "ONLINE_PAYMENTS", label: "Razorpay & Reminders", tier: "GROWTH", desc: "Online parent fee checkout & automated due reminders" },
  { key: "TRANSPORT", label: "Transport & Gatekeeper", tier: "GROWTH", desc: "Bus routes, driver trip desk & QR gate passes" },
  { key: "LIBRARY", label: "Library Manager", tier: "GROWTH", desc: "ISBN catalog, issue/return & student library view" },
  { key: "PAYROLL", label: "Payroll, Expenses & Tally", tier: "GROWTH", desc: "Staff salary slips, expense ledger, inventory & Tally XML" },
  { key: "HOSTEL", label: "Hostel & Mess", tier: "GROWTH", desc: "Room allocation, warden gate pass & resident fee rules" },
  { key: "ONLINE_EXAMS", label: "Online CBT & Quizzes", tier: "GROWTH", desc: "Proctored CBT online exams & auto-graded quizzes" },
  { key: "PLACEMENTS", label: "Placements & Labs", tier: "GROWTH", desc: "TPO campus drives, alumni & college lab slots" },
  { key: "AI_ASSISTANT", label: "AI Co-Pilot", tier: "ENTERPRISE", desc: "Gemini AI lesson plans, papers & remarks generator" },
  { key: "BIOMETRIC", label: "Biometric / RFID API", tier: "ENTERPRISE", desc: "Hardware punch sync & developer API keys" },
  { key: "MULTI_BRANCH", label: "Multi-Branch & Backups", tier: "ENTERPRISE", desc: "Chairman multi-campus overview & custom domain" },
];

export const ALL_SAAS_MODULE_KEYS: SaasModuleKey[] = SAAS_MODULE_CATALOG.map((m) => m.key);

export interface PlanSpec {
  code: "STARTER" | "PRO" | "ENTERPRISE";
  dbPlanCode: "STARTER" | "GROWTH" | "ENTERPRISE";
  name: string;
  annualPerStudent: number;
  monthlyPerStudent: number;
  minAnnualInr: number;
  priceMonthlyInr: number;
  maxStudents: number;
  features: string[];
  enabledModules: SaasModuleKey[];
  moduleFlags: Omit<TenantModuleFlags, "institutionType">;
}

export const SCHOOL_PLAN_MATRIX: Record<"STARTER" | "GROWTH" | "ENTERPRISE", PlanSpec> = {
  STARTER: {
    code: "STARTER",
    dbPlanCode: "STARTER",
    name: "School Starter",
    annualPerStudent: 150,
    monthlyPerStudent: 16,
    minAnnualInr: 15000,
    priceMonthlyInr: 1500,
    maxStudents: 500,
    features: [
      "Up to 500 Students (₹150/student/yr)",
      "Academics, Timetable & 30-Sec Attendance",
      "Offline Fee Desk, Concessions & Printed Bills",
      "NEP Report Cards, Admissions & Bulk Excel Import",
    ],
    enabledModules: ["ACADEMICS", "ADMISSIONS", "ATTENDANCE", "FEES", "EXAMS", "COMMUNICATION"],
    moduleFlags: {
      hasHostel: false,
      hasTransport: false,
      hasCourseRegistration: false,
      hasPlacements: false,
      hasOnlineExam: false,
      hasClubs: true,
      hasLibrary: false,
    },
  },
  GROWTH: {
    code: "PRO",
    dbPlanCode: "GROWTH",
    name: "School Growth",
    annualPerStudent: 240,
    monthlyPerStudent: 25,
    minAnnualInr: 24000,
    priceMonthlyInr: 3500,
    maxStudents: 1500,
    features: [
      "Up to 1,500 Students (₹240/student/yr)",
      "Everything in Starter + Razorpay Online Fees & Reminders",
      "Bus Transport, Gatekeeper QR, Library & Inventory",
      "Staff HR Payroll, Expense Ledger, Hostel & CBT Quizzes",
    ],
    enabledModules: [
      "ACADEMICS",
      "ADMISSIONS",
      "ATTENDANCE",
      "FEES",
      "EXAMS",
      "COMMUNICATION",
      "ONLINE_PAYMENTS",
      "TRANSPORT",
      "LIBRARY",
      "PAYROLL",
      "HOSTEL",
      "ONLINE_EXAMS",
    ],
    moduleFlags: {
      hasHostel: true,
      hasTransport: true,
      hasCourseRegistration: false,
      hasPlacements: false,
      hasOnlineExam: true,
      hasClubs: true,
      hasLibrary: true,
    },
  },
  ENTERPRISE: {
    code: "ENTERPRISE",
    dbPlanCode: "ENTERPRISE",
    name: "School Enterprise",
    annualPerStudent: 340,
    monthlyPerStudent: 35,
    minAnnualInr: 40000,
    priceMonthlyInr: 7500,
    maxStudents: 100000,
    features: [
      "Unlimited / 1,500+ Students (₹340/student/yr)",
      "Everything in Growth + AI Teacher Co-Pilot",
      "Biometric / RFID Webhook API & Custom Domain",
      "Multi-Branch Chairman Overview & Priority SLA",
    ],
    enabledModules: ALL_SAAS_MODULE_KEYS,
    moduleFlags: {
      hasHostel: true,
      hasTransport: true,
      hasCourseRegistration: false,
      hasPlacements: false,
      hasOnlineExam: true,
      hasClubs: true,
      hasLibrary: true,
    },
  },
};

export const COLLEGE_PLAN_MATRIX: Record<"STARTER" | "GROWTH" | "ENTERPRISE", PlanSpec> = {
  STARTER: {
    code: "STARTER",
    dbPlanCode: "STARTER",
    name: "College Core",
    annualPerStudent: 250,
    monthlyPerStudent: 26,
    minAnnualInr: 25000,
    priceMonthlyInr: 2500,
    maxStudents: 500,
    features: [
      "Up to 500 Students (₹250/student/yr)",
      "Subject-Wise Attendance & 6M/12M Semester Fees",
      "SGPA / CGPA Transcripts & Elective Courses",
      "Library Manager, Admissions & Certificates",
    ],
    enabledModules: ["ACADEMICS", "ADMISSIONS", "ATTENDANCE", "FEES", "EXAMS", "COMMUNICATION", "LIBRARY"],
    moduleFlags: {
      hasHostel: false,
      hasTransport: false,
      hasCourseRegistration: true,
      hasPlacements: false,
      hasOnlineExam: false,
      hasClubs: true,
      hasLibrary: true,
    },
  },
  GROWTH: {
    code: "PRO",
    dbPlanCode: "GROWTH",
    name: "College Pro",
    annualPerStudent: 360,
    monthlyPerStudent: 38,
    minAnnualInr: 40000,
    priceMonthlyInr: 5500,
    maxStudents: 2000,
    features: [
      "Up to 2,000 Students (₹360/student/yr)",
      "Everything in Core + Online CBT Exams & Hostel/Mess",
      "Placements (TPO) Cell, Alumni & Science/IT Labs",
      "Staff Payroll, Tally XML & Razorpay Online Checkout",
    ],
    enabledModules: [
      "ACADEMICS",
      "ADMISSIONS",
      "ATTENDANCE",
      "FEES",
      "EXAMS",
      "COMMUNICATION",
      "ONLINE_PAYMENTS",
      "LIBRARY",
      "PAYROLL",
      "HOSTEL",
      "ONLINE_EXAMS",
      "PLACEMENTS",
    ],
    moduleFlags: {
      hasHostel: true,
      hasTransport: false,
      hasCourseRegistration: true,
      hasPlacements: true,
      hasOnlineExam: true,
      hasClubs: true,
      hasLibrary: true,
    },
  },
  ENTERPRISE: {
    code: "ENTERPRISE",
    dbPlanCode: "ENTERPRISE",
    name: "University / Multi-Campus",
    annualPerStudent: 480,
    monthlyPerStudent: 49,
    minAnnualInr: 75000,
    priceMonthlyInr: 12000,
    maxStudents: 100000,
    features: [
      "Unlimited Students & Campuses (₹480/student/yr)",
      "Everything in College Pro + AI Academic Co-Pilot",
      "Biometric / RFID API Keys, Transport & Gatekeeper",
      "Multi-Campus Director Command & Custom Domain",
    ],
    enabledModules: ALL_SAAS_MODULE_KEYS,
    moduleFlags: {
      hasHostel: true,
      hasTransport: true,
      hasCourseRegistration: true,
      hasPlacements: true,
      hasOnlineExam: true,
      hasClubs: true,
      hasLibrary: true,
    },
  },
};

export const SAAS_PLANS: Record<string, PlanSpec> = {
  STARTER: SCHOOL_PLAN_MATRIX.STARTER,
  PRO: SCHOOL_PLAN_MATRIX.GROWTH,
  GROWTH: SCHOOL_PLAN_MATRIX.GROWTH,
  ENTERPRISE: SCHOOL_PLAN_MATRIX.ENTERPRISE,
};

export function normalizeTierKey(planCode?: string | null): "STARTER" | "GROWTH" | "ENTERPRISE" {
  const key = String(planCode ?? "STARTER").toUpperCase();
  if (key === "ENTERPRISE") return "ENTERPRISE";
  if (key === "PRO" || key === "GROWTH") return "GROWTH";
  return "STARTER";
}

export function getPlanSpec(
  planCode?: string | null,
  institutionType: InstitutionTypeValue = "SCHOOL"
): PlanSpec {
  const tier = normalizeTierKey(planCode);
  return institutionType === "COLLEGE"
    ? COLLEGE_PLAN_MATRIX[tier]
    : SCHOOL_PLAN_MATRIX[tier];
}

export function getPlanPreset(
  planCode?: string | null,
  institutionType: InstitutionTypeValue = "SCHOOL"
) {
  const spec = getPlanSpec(planCode, institutionType);
  return {
    subscriptionPlan: spec.dbPlanCode,
    studentCap: spec.maxStudents,
    enabledModules: [...spec.enabledModules],
    institutionType,
    ...spec.moduleFlags,
    spec,
  };
}

export function calculateSubscriptionAmount(params: {
  planCode?: string | null;
  institutionType?: InstitutionTypeValue;
  activeStudents: number;
  billingCycle: "MONTHLY" | "ANNUAL";
}) {
  const spec = getPlanSpec(params.planCode, params.institutionType ?? "SCHOOL");
  const billableStudents = Math.max(1, params.activeStudents);
  const annualBase = Math.max(spec.minAnnualInr, billableStudents * spec.annualPerStudent);
  const baseAmount =
    params.billingCycle === "ANNUAL"
      ? annualBase
      : Math.max(Math.round(spec.minAnnualInr / 12), billableStudents * spec.monthlyPerStudent);
  const gstAmount = Math.round(baseAmount * 0.18);
  return {
    spec,
    billableStudents,
    baseAmount,
    gstAmount,
    totalPayable: baseAmount + gstAmount,
  };
}

export function isModuleEnabledForTenant(
  school: {
    subscriptionPlan?: string | null;
    enabledModules?: string[] | null;
    institutionType?: string | null;
  } | null,
  moduleKey: SaasModuleKey
): boolean {
  if (!school) return true;
  if (Array.isArray(school.enabledModules)) {
    return school.enabledModules.includes(moduleKey);
  }
  const preset = getPlanSpec(
    school.subscriptionPlan,
    school.institutionType === "COLLEGE" ? "COLLEGE" : "SCHOOL"
  );
  return preset.enabledModules.includes(moduleKey);
}

export function getRequiredModuleForRoute(pathname: string): SaasModuleKey | null {
  const path = pathname.split("?")[0];
  // Always accessible on every plan: home hubs, billing/upgrade, security, audit, settings, staff directory
  if (
    path === "/admin" ||
    path === "/teacher" ||
    path === "/student" ||
    path === "/parent" ||
    path === "/accountant" ||
    path.startsWith("/admin/billing") ||
    path.startsWith("/admin/settings") ||
    path.startsWith("/admin/audit-logs") ||
    path.startsWith("/admin/analytics") ||
    path.startsWith("/admin/staff") ||
    path.startsWith("/profile") ||
    path.startsWith("/student/profile") ||
    path.startsWith("/student/settings") ||
    path.startsWith("/teacher/profile") ||
    path.startsWith("/teacher/settings") ||
    path.startsWith("/parent/profile") ||
    path.startsWith("/parent/settings")
  ) {
    return null;
  }

  // Enterprise (₹340+)
  if (
    path.startsWith("/admin/ai-assistant") ||
    path.startsWith("/teacher/ai-assistant") ||
    path.startsWith("/teacher/ai-tools")
  ) {
    return "AI_ASSISTANT";
  }
  if (path.startsWith("/ops/group-overview") || path.startsWith("/admin/backup")) {
    return "MULTI_BRANCH";
  }

  // Growth (₹240+)
  if (
    path.startsWith("/admin/transport") ||
    path.startsWith("/ops/driver") ||
    path.startsWith("/gatekeeper") ||
    path.startsWith("/student/transport") ||
    path.startsWith("/parent/gatepass")
  ) {
    return "TRANSPORT";
  }
  if (path.startsWith("/admin/library") || path.startsWith("/teacher/library") || path.startsWith("/student/library")) {
    return "LIBRARY";
  }
  if (
    path.startsWith("/admin/payroll") ||
    path.startsWith("/accountant/payroll") ||
    path.startsWith("/accountant/expenses") ||
    path.startsWith("/admin/expenses") ||
    path.startsWith("/accountant/inventory") ||
    path.startsWith("/admin/inventory") ||
    path.startsWith("/ops/hr") ||
    path.startsWith("/staff/payslips") ||
    path.startsWith("/accountant/integrations") ||
    path.startsWith("/admin/integrations")
  ) {
    return "PAYROLL";
  }
  if (path.startsWith("/ops/hostel") || path.startsWith("/student/hostel")) {
    return "HOSTEL";
  }
  if (
    path.startsWith("/student/online-exams") ||
    path.startsWith("/student/quizzes") ||
    path.startsWith("/teacher/quizzes")
  ) {
    return "ONLINE_EXAMS";
  }
  if (
    path.startsWith("/placements") ||
    path.startsWith("/ops/placements") ||
    path.startsWith("/alumni") ||
    path.startsWith("/student/career") ||
    path.startsWith("/ops/labs")
  ) {
    return "PLACEMENTS";
  }

  // Core (₹150+ Starter — still enforceable if Super Admin turns off)
  if (
    path.startsWith("/admin/academics") ||
    path.startsWith("/admin/timetable") ||
    path.startsWith("/calendar") ||
    path.startsWith("/teacher/classes") ||
    path.startsWith("/teacher/materials") ||
    path.startsWith("/student/classroom") ||
    path.startsWith("/student/timetable") ||
    path.startsWith("/student/academics") ||
    path.startsWith("/student/lms") ||
    path.startsWith("/student/calendar") ||
    path.startsWith("/parent/academics")
  ) {
    return "ACADEMICS";
  }
  if (
    path.startsWith("/admin/admissions") ||
    path.startsWith("/admin/students") ||
    path.startsWith("/admin/parents") ||
    path.startsWith("/admin/import") ||
    path.startsWith("/admin/promotion") ||
    path.startsWith("/admin/certificates") ||
    path.startsWith("/certificates") ||
    path.startsWith("/ops/front-desk") ||
    path.startsWith("/teacher/students") ||
    path.startsWith("/student/id-card") ||
    path.startsWith("/student/certificates")
  ) {
    return "ADMISSIONS";
  }
  if (
    path.startsWith("/admin/attendance") ||
    path.startsWith("/teacher/attendance") ||
    path.startsWith("/teacher/hr") ||
    path.startsWith("/student/attendance") ||
    path.startsWith("/leaves")
  ) {
    return "ATTENDANCE";
  }
  if (
    path.startsWith("/accountant/fees") ||
    path.startsWith("/accountant/daybook") ||
    path.startsWith("/accountant/concessions") ||
    path.startsWith("/student/fees") ||
    path.startsWith("/parent/fees")
  ) {
    return "FEES";
  }
  if (
    path.startsWith("/admin/exams") ||
    path.startsWith("/teacher/exams") ||
    path.startsWith("/teacher/marks") ||
    path.startsWith("/student/exams") ||
    path.startsWith("/student/results") ||
    path.startsWith("/student/transcript") ||
    path.startsWith("/student/report-card") ||
    path.startsWith("/parent/exams") ||
    path.startsWith("/parent/results")
  ) {
    return "EXAMS";
  }
  if (
    path.startsWith("/admin/communication") ||
    path.startsWith("/admin/helpdesk") ||
    path.startsWith("/admin/campus-hub") ||
    path.startsWith("/notices") ||
    path.startsWith("/messages") ||
    path.startsWith("/ptm") ||
    path.startsWith("/ops/infirmary") ||
    path.startsWith("/teacher/assignments") ||
    path.startsWith("/teacher/homework") ||
    path.startsWith("/teacher/messages") ||
    path.startsWith("/teacher/helpdesk") ||
    path.startsWith("/student/homework") ||
    path.startsWith("/student/messages") ||
    path.startsWith("/student/helpdesk") ||
    path.startsWith("/student/support") ||
    path.startsWith("/parent/notices") ||
    path.startsWith("/parent/events") ||
    path.startsWith("/parent/helpdesk")
  ) {
    return "COMMUNICATION";
  }

  return null;
}
