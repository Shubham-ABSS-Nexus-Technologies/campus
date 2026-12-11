import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth, type SessionPayload } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { ROLE_NAV_ITEMS } from "@/lib/rbac";

interface QuickModule {
  label: string;
  webPath: string;
  nativeScreen: string;
  icon: string;
}

function buildQuickModules(session: SessionPayload): QuickModule[] {
  const role = session.role;
  const activeRole = session.activeRoleCode ?? role;

  if (activeRole === "DRIVER") {
    return [
      { label: "Driver Trip & GPS", webPath: "/ops/driver", nativeScreen: "DriverTrip", icon: "Bus" },
      { label: "Helpdesk", webPath: "/teacher/helpdesk", nativeScreen: "WebView", icon: "LifeBuoy" },
    ];
  }

  if (role === Role.STUDENT) {
    return [
      { label: "Study Material (LMS)", webPath: "/student/lms", nativeScreen: "WebView", icon: "BookOpen" },
      { label: "Proctored Exams", webPath: "/student/online-exams", nativeScreen: "WebView", icon: "ShieldCheck" },
      { label: "Homework & Leaves", webPath: "/student/homework", nativeScreen: "WebView", icon: "FileText" },
      { label: "Exam Results & NEP", webPath: "/student/results", nativeScreen: "WebView", icon: "Award" },
      { label: "Timetable", webPath: "/student/timetable", nativeScreen: "WebView", icon: "Calendar" },
    ];
  }

  if (role === Role.PARENT) {
    return [
      { label: "Pay School Fees", webPath: "/parent/fees", nativeScreen: "WebView", icon: "Wallet" },
      { label: "Report Cards (NEP)", webPath: "/parent/results", nativeScreen: "WebView", icon: "Award" },
      { label: "Gate Pass & Bus", webPath: "/parent/gatepass", nativeScreen: "WebView", icon: "QrCode" },
      { label: "Notices & Leaves", webPath: "/parent/notices", nativeScreen: "WebView", icon: "Bell" },
      { label: "Helpdesk", webPath: "/parent/helpdesk", nativeScreen: "WebView", icon: "LifeBuoy" },
    ];
  }

  if (role === Role.TEACHER) {
    return [
      { label: "30s Class Attendance", webPath: "/teacher/attendance", nativeScreen: "TeacherAttendance", icon: "CheckSquare" },
      { label: "LMS & Online Exams", webPath: "/teacher/lms", nativeScreen: "WebView", icon: "BookOpen" },
      { label: "Homework & Notices", webPath: "/teacher/homework", nativeScreen: "WebView", icon: "FileText" },
      { label: "Marks Entry", webPath: "/teacher/marks", nativeScreen: "WebView", icon: "Award" },
      { label: "AI Teaching Tools", webPath: "/teacher/ai-tools", nativeScreen: "WebView", icon: "Sparkles" },
    ];
  }

  if (role === Role.GATEKEEPER) {
    return [
      { label: "QR Gate Pass Verify", webPath: "/gatekeeper", nativeScreen: "GatekeeperScan", icon: "QrCode" },
      { label: "Driver Trip Desk", webPath: "/ops/driver", nativeScreen: "DriverTrip", icon: "Bus" },
    ];
  }

  // SCHOOL_ADMIN / ACCOUNTANT — return top role nav modules
  const navItems = ROLE_NAV_ITEMS[role] ?? [];
  return navItems.slice(0, 8).map((item) => ({
    label: item.label,
    webPath: item.href,
    nativeScreen: "WebView",
    icon: item.icon,
  }));
}

export async function GET() {
  try {
    const session = await requireAuth();
    if (session.role === Role.SUPER_ADMIN) {
      return NextResponse.json({ error: "Forbidden on school portal" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);

    const [school, notices] = await Promise.all([
      prisma.school.findUnique({
        where: { id: schoolId },
        select: {
          id: true,
          name: true,
          slug: true,
          logoUrl: true,
          board: true,
          city: true,
        },
      }),
      prisma.notice.findMany({
        where: {
          schoolId,
          OR: [
            { audience: { has: session.role } },
            ...(session.role === Role.SCHOOL_ADMIN ? [{}] : []),
          ],
        },
        select: {
          id: true,
          title: true,
          content: true,
          isPinned: true,
          publishedAt: true,
        },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        take: 5,
      }),
    ]);

    let digitalIdCard: Record<string, unknown> = {
      type: session.role,
      name: session.name,
      email: session.email,
      schoolName: school?.name ?? session.schoolName,
    };

    let kpis: Array<{ label: string; value: string; sublabel: string }> = [];

    if (session.role === Role.STUDENT) {
      const student = await prisma.studentProfile.findFirst({
        where: { userId: session.userId, schoolId },
        include: {
          section: { include: { classLevel: true } },
        },
      });
      if (student) {
        const [totalAtt, presentAtt, pendingInvoices, homeworkCount, examCount] =
          await Promise.all([
            prisma.attendanceRecord.count({ where: { schoolId, studentId: student.id } }),
            prisma.attendanceRecord.count({
              where: { schoolId, studentId: student.id, status: "PRESENT" },
            }),
            prisma.feeInvoice.count({
              where: { schoolId, studentId: student.id, status: { in: ["PENDING", "OVERDUE"] } },
            }),
            prisma.homework.count({ where: { schoolId, sectionId: student.sectionId } }),
            prisma.onlineExam.count({
              where: { schoolId, classLevelId: student.section.classLevelId },
            }),
          ]);
        const pct = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;
        digitalIdCard = {
          type: "STUDENT",
          name: `${student.firstName} ${student.lastName}`,
          admissionNumber: student.admissionNumber,
          rollNumber: student.rollNumber,
          className: `${student.section.classLevel.name} - ${student.section.name}`,
          bloodGroup: student.bloodGroup,
          schoolName: school?.name,
        };
        kpis = [
          { label: "Attendance", value: `${pct}%`, sublabel: `${presentAtt}/${totalAtt} days` },
          { label: "Homework", value: String(homeworkCount), sublabel: "Assigned tasks" },
          { label: "Online Exams", value: String(examCount), sublabel: "Available quizzes" },
          { label: "Pending Fees", value: String(pendingInvoices), sublabel: "Due invoices" },
        ];
      }
    } else if (session.role === Role.PARENT) {
      const parent = await prisma.parentProfile.findFirst({
        where: { userId: session.userId, schoolId },
        include: {
          children: {
            include: {
              student: {
                include: { section: { include: { classLevel: true } } },
              },
            },
          },
        },
      });
      const ward = parent?.children[0]?.student;
      if (ward) {
        const [totalAtt, presentAtt, dueInvoices, activePasses] = await Promise.all([
          prisma.attendanceRecord.count({ where: { schoolId, studentId: ward.id } }),
          prisma.attendanceRecord.count({
            where: { schoolId, studentId: ward.id, status: "PRESENT" },
          }),
          prisma.feeInvoice.count({
            where: { schoolId, studentId: ward.id, status: { in: ["PENDING", "OVERDUE"] } },
          }),
          prisma.gatePass.count({
            where: { schoolId, studentId: ward.id, status: { in: ["PENDING", "APPROVED"] } },
          }),
        ]);
        const pct = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;
        digitalIdCard = {
          type: "PARENT",
          name: session.name,
          wardName: `${ward.firstName} ${ward.lastName}`,
          wardAdmissionNo: ward.admissionNumber,
          wardClass: `${ward.section.classLevel.name} - ${ward.section.name}`,
          schoolName: school?.name,
        };
        kpis = [
          { label: "Ward Attendance", value: `${pct}%`, sublabel: ward.firstName },
          { label: "Due Fee Invoices", value: String(dueInvoices), sublabel: "Pay online" },
          { label: "Active Gate Passes", value: String(activePasses), sublabel: "QR passes" },
          { label: "School Notices", value: String(notices.length), sublabel: "Latest updates" },
        ];
      }
    } else if (session.role === Role.TEACHER) {
      const staff = await prisma.staffProfile.findFirst({
        where: { userId: session.userId, schoolId },
      });
      const [sectionCount, homeworkCount, pendingLeaves, lmsCount] = await Promise.all([
        prisma.section.count({ where: { schoolId } }),
        staff
          ? prisma.homework.count({ where: { schoolId, teacherId: staff.id } })
          : prisma.homework.count({ where: { schoolId } }),
        prisma.leaveApplication.count({ where: { schoolId, status: "PENDING" } }),
        prisma.lmsCourse.count({ where: { schoolId, teacherId: session.userId } }),
      ]);
      digitalIdCard = {
        type: "STAFF",
        name: session.name,
        employeeCode: staff?.employeeCode ?? "STAFF",
        designation: staff?.designation ?? "Teacher",
        schoolName: school?.name,
      };
      kpis = [
        { label: "Active Sections", value: String(sectionCount), sublabel: "30s attendance" },
        { label: "Homework Posted", value: String(homeworkCount), sublabel: "Class tasks" },
        { label: "Pending Leaves", value: String(pendingLeaves), sublabel: "To review" },
        { label: "LMS Courses", value: String(lmsCount), sublabel: "Chapters & quizzes" },
      ];
    } else if (session.role === Role.GATEKEEPER) {
      const [activePasses, routeCount, visitorCount] = await Promise.all([
        prisma.gatePass.count({ where: { schoolId, status: { in: ["PENDING", "APPROVED"] } } }),
        prisma.busRoute.count({ where: { schoolId } }),
        prisma.visitorLog.count({ where: { schoolId, checkOutAt: null } }),
      ]);
      kpis = [
        { label: "Active Gate Passes", value: String(activePasses), sublabel: "Ready to scan" },
        { label: "Bus Routes", value: String(routeCount), sublabel: "Transport fleet" },
        { label: "Visitors Inside", value: String(visitorCount), sublabel: "Active check-ins" },
        { label: "Notices", value: String(notices.length), sublabel: "School alerts" },
      ];
    } else {
      const [studentCount, staffCount, pendingInvoices, openTickets] = await Promise.all([
        prisma.studentProfile.count({ where: { schoolId } }),
        prisma.staffProfile.count({ where: { schoolId } }),
        prisma.feeInvoice.count({
          where: { schoolId, status: { in: ["PENDING", "OVERDUE"] } },
        }),
        prisma.helpdeskTicket.count({ where: { schoolId, status: "OPEN" } }),
      ]);
      kpis = [
        { label: "Students", value: String(studentCount), sublabel: "Active enrolled" },
        { label: "Staff", value: String(staffCount), sublabel: "Teaching & ops" },
        { label: "Pending Fees", value: String(pendingInvoices), sublabel: "Open invoices" },
        { label: "Helpdesk Open", value: String(openTickets), sublabel: "Tickets" },
      ];
    }

    return NextResponse.json({
      school: school ? { ...school, primaryColor: "#dc2626" } : null,
      user: {
        id: session.userId,
        name: session.name,
        email: session.email,
        role: session.role,
        activeRole: session.activeRoleCode ?? session.role,
      },
      digitalIdCard,
      kpis,
      notices,
      quickModules: buildQuickModules(session),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : 403 }
    );
  }
}
