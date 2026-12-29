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
    { label: "Dashboard", href: "/student", icon: "LayoutDashboard", group: "Overview" },
    { label: "My Profile", href: "/student/profile", icon: "IdCard", group: "Overview" },
    { label: "Digital ID Card", href: "/student/id-card", icon: "QrCode", group: "Overview" },

    { label: "Academics & Syllabus", href: "/student/classroom", icon: "BookOpen", group: "Academics" },
    { label: "Timetable", href: "/student/timetable", icon: "Calendar", group: "Academics" },
    { label: "Attendance", href: "/student/attendance", icon: "CheckSquare", group: "Academics" },
    { label: "Study Materials", href: "/student/academics", icon: "FileSpreadsheet", group: "Academics" },
    { label: "Homework & Assignments", href: "/student/homework", icon: "FileText", group: "Academics" },
    { label: "Examinations", href: "/student/exams?tab=datesheet", icon: "GraduationCap", group: "Exams & Results" },
    ...(flags.hasOnlineExam
      ? [{ label: "Online Quizzes", href: "/student/quizzes", icon: "ShieldCheck", group: "Exams & Results" }]
      : []),
    { label: "Results & NEP Report", href: "/student/results", icon: "Award", group: "Exams & Results" },
  ];

  if (flags.institutionType === "COLLEGE") {
    items.push({ label: "Transcript / CGPA", href: "/student/transcript", icon: "GraduationCap", group: "Exams & Results" });
  }

  items.push({ label: "Fees & Receipts", href: "/student/fees", icon: "CreditCard", group: "Campus Life" });

  if (flags.hasLibrary) {
    items.push({ label: "Library", href: "/student/library", icon: "Library", group: "Campus Life" });
  }

  if (flags.hasTransport) {
    items.push({ label: "Transport", href: "/student/transport", icon: "Bus", group: "Campus Life" });
  }

  if (flags.hasHostel) {
    items.push({ label: "Hostel & Gate Pass", href: "/student/hostel", icon: "Building2", group: "Campus Life" });
  }

  if (flags.hasCourseRegistration || flags.hasPlacements) {
    items.push({ label: "Electives & Career", href: "/student/career", icon: "Briefcase", group: "Campus Life" });
  }

  if (flags.hasPlacements) {
    items.push({ label: "Placements Portal", href: "/placements", icon: "Briefcase", group: "Campus Life" });
  }

  items.push(
    { label: "Academic Calendar", href: "/calendar", icon: "Calendar", group: "Services" },
    { label: "Events & Clubs", href: "/student/calendar?tab=events", icon: "Sparkles", group: "Services" },
    { label: "My Certificates", href: "/student/certificates", icon: "FileBadge", group: "Services" },
    { label: "Leave Requests", href: "/leaves", icon: "Calendar", group: "Services" },
    { label: "Direct Messages", href: "/messages", icon: "Megaphone", group: "Communication" },
    { label: "Alerts & Circulars", href: "/student/messages?tab=alerts", icon: "Megaphone", group: "Communication" },
    { label: "Help & Support", href: "/student/support?tab=tickets", icon: "LifeBuoy", group: "Communication" },
    { label: "Security / 2FA", href: "/profile/security", icon: "ShieldCheck", group: "Account" },
    { label: "Settings", href: "/student/settings", icon: "Settings", group: "Account" }
  );

  return items;
}

export function getTeacherNavItems(flags: TenantModuleFlags): NavItem[] {
  const items: NavItem[] = [
    { label: "Teacher Hub", href: "/teacher", icon: "LayoutDashboard", group: "Overview" },
    { label: "My Classes & Syllabus", href: "/teacher/classes", icon: "Users", group: "Academics" },
    { label: "Attendance & Leaves", href: "/teacher/attendance", icon: "CheckSquare", group: "Academics" },
    { label: "Assignments & Drive", href: "/teacher/assignments", icon: "BookOpen", group: "Academics" },
    { label: "Study Material Vault", href: "/teacher/materials", icon: "FileText", group: "Academics" },
    { label: "Examinations & Marks", href: "/teacher/exams", icon: "GraduationCap", group: "Academics" },
  ];

  if (flags.hasOnlineExam) {
    items.push({ label: "Online Quizzes", href: "/teacher/quizzes", icon: "ShieldCheck", group: "Academics" });
  }

  items.push({
    label: "AI Co-Pilot & Papers",
    href: "/teacher/ai-assistant",
    icon: "Sparkles",
    badge: "AI",
    group: "Academics",
  });

  if (flags.hasLibrary) {
    items.push({ label: "Library", href: "/teacher/library", icon: "Library", group: "Campus" });
  }

  items.push(
    { label: "Academic Calendar", href: "/calendar", icon: "Calendar", group: "Campus" },
    { label: "My Leave & HR", href: "/teacher/hr", icon: "Briefcase", group: "Campus" },
    { label: "Direct Messages", href: "/messages", icon: "Megaphone", group: "Communication" },
    { label: "Announcements", href: "/teacher/messages", icon: "Megaphone", group: "Communication" },
    { label: "PTM Scheduler", href: "/ptm", icon: "Calendar", group: "Communication" },
    { label: "Security / 2FA", href: "/profile/security", icon: "ShieldCheck", group: "Account" },
    { label: "Settings", href: "/teacher/settings", icon: "Settings", group: "Account" }
  );

  return items;
}
