import type { NavItem } from "./rbac";

export type InstitutionTypeValue = "SCHOOL" | "COLLEGE";

export interface TenantModuleFlags {
  institutionType: InstitutionTypeValue;
  hasHostel: boolean;
  hasTransport: boolean;
  hasCourseRegistration: boolean;
  hasPlacements: boolean;
  hasOnlineExam: boolean;
  hasClubs: boolean;
  hasLibrary: boolean;
}

export const SCHOOL_MODULE_DEFAULTS: TenantModuleFlags = {
  institutionType: "SCHOOL",
  hasHostel: false,
  hasTransport: true,
  hasCourseRegistration: false,
  hasPlacements: false,
  hasOnlineExam: false,
  hasClubs: true,
  hasLibrary: true,
};

export const COLLEGE_MODULE_DEFAULTS: TenantModuleFlags = {
  institutionType: "COLLEGE",
  hasHostel: true,
  hasTransport: false,
  hasCourseRegistration: true,
  hasPlacements: true,
  hasOnlineExam: true,
  hasClubs: true,
  hasLibrary: true,
};

export function getDefaultModulesForType(type: InstitutionTypeValue): TenantModuleFlags {
  return type === "COLLEGE" ? { ...COLLEGE_MODULE_DEFAULTS } : { ...SCHOOL_MODULE_DEFAULTS };
}

export function getStudentNavItems(flags: TenantModuleFlags): NavItem[] {
  const items: NavItem[] = [
    { label: "Dashboard", href: "/student", icon: "LayoutDashboard" },
    { label: "My Profile", href: "/student/profile", icon: "IdCard" },
    { label: "My Academics", href: "/student/classroom", icon: "BookOpen" },
    { label: "Attendance", href: "/student/classroom?tab=attendance", icon: "CheckSquare" },
    { label: "Timetable", href: "/student/classroom?tab=timetable", icon: "Calendar" },
    { label: "Homework", href: "/student/classroom?tab=homework", icon: "FileText" },
    { label: "Assignments", href: "/student/classroom?tab=assignments", icon: "FileSpreadsheet" },
    { label: "Study Materials", href: "/student/classroom?tab=resources", icon: "BookOpen" },
    { label: "Examinations", href: "/student/exams?tab=datesheet", icon: "GraduationCap" },
    { label: "Results", href: "/student/exams?tab=results", icon: "Award" },
    { label: "Fees", href: "/student/fees", icon: "CreditCard" },
  ];

  if (flags.hasLibrary) {
    items.push({ label: "Library", href: "/student/library", icon: "Library" });
  }

  if (flags.hasTransport) {
    items.push({ label: "Transport", href: "/student/transport", icon: "Bus" });
  }

  if (flags.hasHostel) {
    items.push({ label: "Hostel & Gate Pass", href: "/student/hostel", icon: "Building2" });
  }

  if (flags.hasCourseRegistration || flags.hasPlacements) {
    items.push({ label: "Courses & Placements", href: "/student/career", icon: "Briefcase" });
  }

  items.push(
    { label: "Events", href: "/student/calendar?tab=events", icon: "Sparkles" },
    { label: "Certificates", href: "/student/support?tab=forms", icon: "FileBadge" },
    { label: "Messages", href: "/student/messages", icon: "Megaphone" },
    { label: "Notifications", href: "/student/messages?tab=alerts", icon: "Megaphone" },
    { label: "Help & Support", href: "/student/support?tab=tickets", icon: "LifeBuoy" },
    { label: "Settings", href: "/student/settings", icon: "Settings" }
  );

  return items;
}

export function getTeacherNavItems(flags: TenantModuleFlags): NavItem[] {
  const items: NavItem[] = [
    { label: "Home", href: "/teacher", icon: "LayoutDashboard" },
    { label: "My Classes", href: "/teacher/classes", icon: "Users" },
    { label: "Attendance & Leaves", href: "/teacher/attendance", icon: "CheckSquare" },
    { label: "Assignments & Drive", href: "/teacher/assignments", icon: "BookOpen" },
    { label: "Examinations", href: "/teacher/exams", icon: "GraduationCap" },
  ];

  if (flags.hasLibrary) {
    items.push({ label: "Library", href: "/teacher/library", icon: "Library" });
  }

  items.push(
    { label: "My Leave & HR", href: "/teacher/hr", icon: "Briefcase" },
    { label: "Messages", href: "/teacher/messages", icon: "Megaphone" }
  );

  return items;
}
