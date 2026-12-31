import type { Role } from "@prisma/client";
import { getRequiredModuleForRoute, isModuleEnabledForTenant } from "./plan-config";

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  badge?: string;
  group?: string;
}

export type Permission =
  | "schools:manage"
  | "academics:manage"
  | "academics:view"
  | "admissions:manage"
  | "students:view"
  | "attendance:mark"
  | "attendance:view"
  | "fees:manage"
  | "fees:pay"
  | "exams:manage"
  | "exams:view"
  | "communication:manage"
  | "gatepass:verify"
  | "gatepass:request"
  | "infirmary:view"
  | "infirmary:manage"
  | "ai:use";

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ["schools:manage"],
  SCHOOL_ADMIN: [
    "academics:manage",
    "academics:view",
    "admissions:manage",
    "students:view",
    "attendance:mark",
    "attendance:view",
    "fees:manage",
    "exams:manage",
    "exams:view",
    "communication:manage",
    "infirmary:view",
    "infirmary:manage",
    "ai:use",
  ],
  TEACHER: [
    "academics:view",
    "students:view",
    "attendance:mark",
    "attendance:view",
    "exams:manage",
    "exams:view",
    "communication:manage",
    "infirmary:view",
    "infirmary:manage",
    "ai:use",
  ],
  STUDENT: ["academics:view", "attendance:view", "exams:view"],
  PARENT: ["attendance:view", "fees:pay", "exams:view", "gatepass:request"],
  ACCOUNTANT: ["students:view", "fees:manage"],
  GATEKEEPER: ["gatepass:verify"],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  SCHOOL_ADMIN: "Principal / Admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
  PARENT: "Parent",
  ACCOUNTANT: "Accountant",
  GATEKEEPER: "Gatekeeper & Transport",
};

export const ROLE_HOME_ROUTE: Record<Role, string> = {
  SUPER_ADMIN: "/super-admin",
  SCHOOL_ADMIN: "/admin",
  TEACHER: "/teacher",
  STUDENT: "/student",
  PARENT: "/parent",
  ACCOUNTANT: "/accountant",
  GATEKEEPER: "/gatekeeper",
};

export const ROLE_ALLOWED_PREFIXES: Record<Role, string[]> = {
  SUPER_ADMIN: ["/super-admin"],
  SCHOOL_ADMIN: ["/admin", "/accountant"],
  TEACHER: ["/teacher"],
  STUDENT: ["/student"],
  PARENT: ["/parent"],
  ACCOUNTANT: ["/accountant"],
  GATEKEEPER: ["/gatekeeper"],
};

export const ROLE_NAV_ITEMS: Record<Role, NavItem[]> = {
  SUPER_ADMIN: [
    { label: "Platform Overview", href: "/super-admin", icon: "LayoutDashboard" },
    { label: "SaaS Revenue", href: "/super-admin/revenue", icon: "IndianRupee" },
    { label: "Tenant SaaS Controls", href: "/super-admin/schools", icon: "Building2" },
    { label: "Free Demo Leads", href: "/super-admin/leads", icon: "UserPlus" },
    { label: "Live Demo Unlocks", href: "/super-admin/sandbox-unlocks", icon: "Sparkles" },
    { label: "Account & Security", href: "/super-admin/settings", icon: "ShieldCheck" },
  ],
  SCHOOL_ADMIN: [
    { label: "Command Center", href: "/admin", icon: "LayoutDashboard", group: "Overview" },
    { label: "Principal Analytics", href: "/admin/analytics", icon: "BarChart3", group: "Overview" },

    { label: "Academics Setup", href: "/admin/academics", icon: "BookOpen", group: "Academics" },
    { label: "Timetable & Substitutions", href: "/admin/timetable", icon: "Calendar", group: "Academics" },
    { label: "Exams & NEP Report", href: "/admin/exams", icon: "GraduationCap", group: "Academics" },
    { label: "Academic Calendar", href: "/calendar", icon: "Calendar", group: "Academics" },
    { label: "AI Academic Co-Pilot", href: "/admin/ai-assistant", icon: "Sparkles", group: "Academics" },

    { label: "Admissions & Students", href: "/admin/admissions", icon: "UserPlus", group: "People & Admissions" },
    { label: "Parent Directory", href: "/admin/parents", icon: "Users", group: "People & Admissions" },
    { label: "Bulk Excel / CSV Import", href: "/admin/import", icon: "FileText", group: "People & Admissions" },
    { label: "Student Promotion", href: "/admin/promotion", icon: "GraduationCap", group: "People & Admissions" },
    { label: "Alumni Directory", href: "/alumni", icon: "Users", group: "People & Admissions" },
    { label: "Certificates & IDs", href: "/admin/certificates", icon: "FileBadge", group: "People & Admissions" },
    { label: "Staff & HR Directory", href: "/admin/staff", icon: "Briefcase", group: "People & Admissions" },
    { label: "Payroll & Salary Slips", href: "/admin/payroll", icon: "Wallet", group: "People & Admissions" },
    { label: "Smart Attendance", href: "/admin/attendance", icon: "CheckSquare", group: "People & Admissions" },

    { label: "Fee Management", href: "/accountant/fees", icon: "IndianRupee", group: "Finance & Operations" },
    { label: "Expenses & Ledger", href: "/admin/expenses", icon: "Receipt", group: "Finance & Operations" },
    { label: "Transport & Routes", href: "/admin/transport", icon: "Bus", group: "Finance & Operations" },
    { label: "Library Manager", href: "/admin/library", icon: "Library", group: "Finance & Operations" },
    { label: "Asset Inventory", href: "/admin/inventory", icon: "Briefcase", group: "Finance & Operations" },
    { label: "Placements Portal", href: "/placements", icon: "Briefcase", group: "Finance & Operations" },
    { label: "Events, Clubs & CMS", href: "/admin/campus-hub", icon: "Calendar", group: "Finance & Operations" },

    { label: "Communication Hub", href: "/admin/communication", icon: "Megaphone", group: "Communication" },
    { label: "Notice Board", href: "/notices", icon: "Megaphone", group: "Communication" },
    { label: "Leave Approvals", href: "/leaves", icon: "Calendar", group: "Communication" },
    { label: "Direct Messages", href: "/messages", icon: "Megaphone", group: "Communication" },
    { label: "PTM Scheduler", href: "/ptm", icon: "Calendar", group: "Communication" },
    { label: "Campus Helpdesk", href: "/admin/helpdesk", icon: "LifeBuoy", group: "Communication" },

    { label: "School Settings", href: "/admin/settings", icon: "Settings", group: "Governance & Settings" },
    { label: "Billing & Plan", href: "/admin/billing", icon: "CreditCard", group: "Governance & Settings" },
    { label: "Roles & Permissions", href: "/admin/settings/roles", icon: "ShieldCheck", group: "Governance & Settings" },
    { label: "Audit Logs", href: "/admin/audit-logs", icon: "ShieldAlert", group: "Governance & Settings" },
    { label: "Backup & Security", href: "/admin/backup", icon: "Download", group: "Governance & Settings" },
    { label: "Integrations Hub", href: "/admin/integrations", icon: "Sparkles", group: "Governance & Settings" },
    { label: "Security / 2FA", href: "/profile/security", icon: "ShieldCheck", group: "Governance & Settings" },

    { label: "Group Overview", href: "/ops/group-overview", icon: "Building2", group: "Campus Ops Suite" },
    { label: "Front Desk", href: "/ops/front-desk", icon: "UserPlus", group: "Campus Ops Suite" },
    { label: "Hostel Manager", href: "/ops/hostel", icon: "Building2", group: "Campus Ops Suite" },
    { label: "Lab Assets & Slots", href: "/ops/labs", icon: "Sparkles", group: "Campus Ops Suite" },
    { label: "Infirmary / Nurse", href: "/ops/infirmary", icon: "HeartPulse", group: "Campus Ops Suite" },
    { label: "Driver Trip Desk", href: "/ops/driver", icon: "Bus", group: "Campus Ops Suite" },
  ],
  TEACHER: [
    { label: "Teacher Hub", href: "/teacher", icon: "LayoutDashboard" },
    { label: "My Classes & Syllabus", href: "/teacher/classes", icon: "Users" },
    { label: "Attendance & Leaves", href: "/teacher/attendance", icon: "CheckSquare" },
    { label: "Assignments & Drive", href: "/teacher/assignments", icon: "BookOpen" },
    { label: "Study Material Vault", href: "/teacher/materials", icon: "FileText" },
    { label: "Examinations & Marks", href: "/teacher/exams", icon: "GraduationCap" },
    { label: "Online Quizzes", href: "/teacher/quizzes", icon: "ShieldCheck" },
    { label: "AI Co-Pilot & Papers", href: "/teacher/ai-assistant", icon: "Sparkles", badge: "AI" },
    { label: "Academic Calendar", href: "/calendar", icon: "Calendar" },
    { label: "My Leave & HR", href: "/teacher/hr", icon: "Briefcase" },
    { label: "Direct Messages", href: "/messages", icon: "Megaphone" },
    { label: "Announcements", href: "/teacher/messages", icon: "Megaphone" },
    { label: "PTM Scheduler", href: "/ptm", icon: "Calendar" },
    { label: "Helpdesk", href: "/teacher/helpdesk", icon: "LifeBuoy" },
    { label: "Security / 2FA", href: "/profile/security", icon: "ShieldCheck" },
    { label: "Settings", href: "/teacher/settings", icon: "Settings" },
  ],
  STUDENT: [
    { label: "My Dashboard", href: "/student", icon: "LayoutDashboard" },
    { label: "Academics & Syllabus", href: "/student/classroom", icon: "BookOpen" },
    { label: "Timetable", href: "/student/timetable", icon: "Calendar" },
    { label: "Attendance", href: "/student/attendance", icon: "CheckSquare" },
    { label: "Study Materials", href: "/student/academics", icon: "FileSpreadsheet" },
    { label: "Homework & Assignments", href: "/student/homework", icon: "FileText" },
    { label: "Study Material (LMS)", href: "/student/lms", icon: "FileText" },
    { label: "Proctored Exams", href: "/student/online-exams", icon: "ShieldCheck" },
    { label: "Exam Results & NEP", href: "/student/results", icon: "Award" },
    { label: "Helpdesk", href: "/student/helpdesk", icon: "LifeBuoy" },
    { label: "Online Quizzes", href: "/student/quizzes", icon: "ShieldCheck" },
    { label: "Transcript / CGPA", href: "/student/transcript", icon: "GraduationCap" },
    { label: "Placements", href: "/placements", icon: "Briefcase" },
    { label: "My Certificates", href: "/student/certificates", icon: "FileBadge" },
    { label: "Security / 2FA", href: "/profile/security", icon: "ShieldCheck" },
    { label: "Academic Calendar", href: "/calendar", icon: "Calendar" },
    { label: "Leaves", href: "/leaves", icon: "Calendar" },
  ],
  PARENT: [
    { label: "Ward Overview", href: "/parent", icon: "LayoutDashboard" },
    { label: "Academics & Timetable", href: "/parent/academics", icon: "BookOpen" },
    { label: "Exams & Performance", href: "/parent/exams", icon: "GraduationCap" },
    { label: "Pay Fees & Receipts", href: "/parent/fees", icon: "CreditCard" },
    { label: "Notices & Leaves", href: "/parent/notices", icon: "Megaphone" },
    { label: "Messages", href: "/messages", icon: "Megaphone" },
    { label: "PTM Booking", href: "/ptm", icon: "Calendar" },
    { label: "Academic Calendar", href: "/calendar", icon: "Calendar" },
    { label: "Events & Calendar", href: "/parent/events", icon: "Calendar" },
    { label: "Gate Pass (QR)", href: "/parent/gatepass", icon: "QrCode" },
    { label: "Security / 2FA", href: "/profile/security", icon: "ShieldCheck" },
    { label: "Helpdesk", href: "/parent/helpdesk", icon: "LifeBuoy" },
  ],
  ACCOUNTANT: [
    { label: "Accounts Overview", href: "/accountant", icon: "LayoutDashboard" },
    { label: "Fee Management & Desk", href: "/accountant/fees", icon: "IndianRupee" },
    { label: "Counter & Day-Book", href: "/accountant/daybook", icon: "Receipt" },
    { label: "Fee Concessions", href: "/accountant/concessions", icon: "Award" },
    { label: "Staff Payroll", href: "/accountant/payroll", icon: "Wallet" },
    { label: "Expense Ledger", href: "/accountant/expenses", icon: "Receipt" },
    { label: "Asset Inventory", href: "/accountant/inventory", icon: "Briefcase" },
    { label: "Tally & Integrations", href: "/accountant/integrations", icon: "Download" },
    { label: "Notice Board", href: "/notices", icon: "Megaphone" },
    { label: "Security / 2FA", href: "/profile/security", icon: "ShieldCheck" },
  ],
  GATEKEEPER: [
    { label: "Gate Pass Scanner", href: "/gatekeeper", icon: "QrCode" },
  ],
};

export const ROLE_CODE_HOME: Record<string, string> = {
  OWNER_CHAIRMAN: "/ops/group-overview",
  CEO_DIRECTOR: "/ops/group-overview",
  CENTRAL_ADMIN: "/ops/group-overview",
  HR_MANAGER: "/ops/hr",
  HR_EXECUTIVE: "/ops/hr",
  TPO: "/ops/placements",
  RECEPTIONIST: "/ops/front-desk",
  ADMISSION_OFFICER: "/ops/front-desk",
  WARDEN: "/ops/hostel",
  LAB_ASSISTANT: "/ops/labs",
  NURSE: "/ops/infirmary",
  DRIVER: "/ops/driver",
  TRANSPORT_MANAGER: "/admin/transport",
  LIBRARIAN: "/admin/library",
};

export function getHomeRouteForSession(role: Role, activeRoleCode?: string): string {
  if (activeRoleCode && ROLE_CODE_HOME[activeRoleCode]) {
    return ROLE_CODE_HOME[activeRoleCode];
  }
  return ROLE_HOME_ROUTE[role];
}

export const SPECIALIZED_OPS_NAV: Record<string, NavItem[]> = {
  OWNER_CHAIRMAN: [
    { label: "Group Overview", href: "/ops/group-overview", icon: "Building2" },
    { label: "Audit Logs", href: "/admin/audit-logs", icon: "ShieldAlert" },
    { label: "Communication Hub", href: "/admin/communication", icon: "Megaphone" },
    { label: "School Branding & Settings", href: "/admin/settings", icon: "Settings" },
  ],
  CEO_DIRECTOR: [
    { label: "Group Overview", href: "/ops/group-overview", icon: "Building2" },
    { label: "Audit Logs", href: "/admin/audit-logs", icon: "ShieldAlert" },
    { label: "Communication Hub", href: "/admin/communication", icon: "Megaphone" },
    { label: "School Branding & Settings", href: "/admin/settings", icon: "Settings" },
  ],
  CENTRAL_ADMIN: [
    { label: "Group Overview", href: "/ops/group-overview", icon: "Building2" },
    { label: "Audit Logs", href: "/admin/audit-logs", icon: "ShieldAlert" },
    { label: "Communication Hub", href: "/admin/communication", icon: "Megaphone" },
    { label: "School Branding & Settings", href: "/admin/settings", icon: "Settings" },
  ],
  HR_MANAGER: [
    { label: "HR & Payroll Desk", href: "/ops/hr", icon: "Briefcase" },
    { label: "Staff Directory", href: "/admin/staff", icon: "Users" },
    { label: "Payroll & Slips", href: "/admin/payroll", icon: "Wallet" },
  ],
  HR_EXECUTIVE: [
    { label: "HR & Payroll Desk", href: "/ops/hr", icon: "Briefcase" },
    { label: "Staff Directory", href: "/admin/staff", icon: "Users" },
  ],
  TPO: [
    { label: "Placements & Drives", href: "/ops/placements", icon: "GraduationCap" },
    { label: "Communication Hub", href: "/admin/communication", icon: "Megaphone" },
  ],
  RECEPTIONIST: [
    { label: "Front Desk & Visitors", href: "/ops/front-desk", icon: "UserPlus" },
    { label: "Admissions & Enquiries", href: "/admin/admissions", icon: "Users" },
  ],
  ADMISSION_OFFICER: [
    { label: "Front Desk & Visitors", href: "/ops/front-desk", icon: "UserPlus" },
    { label: "Admissions & Enquiries", href: "/admin/admissions", icon: "Users" },
  ],
  WARDEN: [
    { label: "Hostel & Gate Passes", href: "/ops/hostel", icon: "Building2" },
    { label: "Gate Pass Scanner", href: "/gatekeeper", icon: "QrCode" },
  ],
  LIBRARIAN: [
    { label: "Library Manager", href: "/admin/library", icon: "Library" },
  ],
  TRANSPORT_MANAGER: [
    { label: "Transport & Routes", href: "/admin/transport", icon: "Bus" },
    { label: "Driver Trip Desk", href: "/ops/driver", icon: "Bus" },
  ],
};

export function getNavItemsForSession(
  role: Role,
  activePermissions: string[] = [],
  activeRoleCode?: string
): NavItem[] {
  if (activeRoleCode && SPECIALIZED_OPS_NAV[activeRoleCode]) {
    return SPECIALIZED_OPS_NAV[activeRoleCode];
  }

  const base = ROLE_NAV_ITEMS[role] ?? [];
  if (role === "SCHOOL_ADMIN" || role === "SUPER_ADMIN") {
    return base;
  }

  const extra: NavItem[] = [];
  const has = (p: string) => activePermissions.includes(p);

  if (has("org.overview")) extra.push({ label: "Group Overview", href: "/ops/group-overview", icon: "Building2" });
  if (has("hr.manage")) extra.push({ label: "HR & Payroll Desk", href: "/ops/hr", icon: "Briefcase" });
  if (has("placements.manage")) extra.push({ label: "Placements (TPO)", href: "/ops/placements", icon: "GraduationCap" });
  if (has("frontdesk.manage")) extra.push({ label: "Front Desk", href: "/ops/front-desk", icon: "UserPlus" });
  if (has("hostel.manage")) extra.push({ label: "Hostel Manager", href: "/ops/hostel", icon: "Building2" });
  if (has("lab.manage")) extra.push({ label: "Lab Assets", href: "/ops/labs", icon: "Sparkles" });
  if (has("infirmary.view")) extra.push({ label: "Infirmary", href: "/ops/infirmary", icon: "HeartPulse" });
  if (has("transport.drive")) extra.push({ label: "Driver Trip", href: "/ops/driver", icon: "Bus" });
  if (has("library.manage")) extra.push({ label: "Library", href: "/admin/library", icon: "Library" });
  if (has("fees.collect")) extra.push({ label: "Fee Desk", href: "/accountant/fees", icon: "IndianRupee" });

  const seen = new Set(base.map((i) => i.href));
  return [...base, ...extra.filter((e) => !seen.has(e.href))];
}

export function filterNavItemsByPlan(
  items: NavItem[],
  schoolPlan?: {
    subscriptionPlan?: string | null;
    enabledModules?: string[] | null;
    institutionType?: string | null;
  } | null
): NavItem[] {
  if (!schoolPlan) return items;
  return items.filter((item) => {
    const reqMod = getRequiredModuleForRoute(item.href);
    if (!reqMod) return true;
    return isModuleEnabledForTenant(schoolPlan, reqMod);
  });
}
