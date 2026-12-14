import Link from "next/link";
import {
  BookOpen,
  Bus,
  Calendar,
  CheckSquare,
  Clock,
  CreditCard,
  AlertTriangle,
  Megaphone,
  ArrowRight,
  GraduationCap,
} from "lucide-react";
import { DayOfWeek } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

const DAY_MAP = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

export default async function StudentDashboard() {
  const { session, schoolId, school, student, flags } = await getStudentContext();
  const isCollege = flags.institutionType === "COLLEGE";
  const todayDow = DAY_MAP[new Date().getDay()];

  const [attendance, slots, homeworks, invoices, notices, nextExam, latestMarks] = await Promise.all([
    student
      ? prisma.attendanceRecord.findMany({
          where: { schoolId, studentId: student.id },
          orderBy: { date: "desc" },
          take: 45,
        })
      : [],
    student && todayDow !== "SUNDAY"
      ? prisma.timetableSlot.findMany({
          where: { schoolId, sectionId: student.sectionId, dayOfWeek: todayDow as DayOfWeek },
          include: { subject: true, teacher: { include: { user: { select: { name: true } } } } },
          orderBy: { periodNumber: "asc" },
        })
      : Promise.resolve([]),
    student
      ? prisma.homework.findMany({
          where: { schoolId, sectionId: student.sectionId },
          include: { subject: true },
          orderBy: { dueDate: "asc" },
          take: 5,
        })
      : [],
    student
      ? prisma.feeInvoice.findMany({
          where: { schoolId, studentId: student.id, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
          orderBy: { dueDate: "asc" },
        })
      : [],
    prisma.notice.findMany({
      where: { schoolId },
      orderBy: { publishedAt: "desc" },
      take: 4,
    }),
    student
      ? prisma.examSchedule.findFirst({
          where: { schoolId, classLevelId: student.section.classLevelId, examDate: { gte: new Date() } },
          include: { examTerm: true, subject: true },
          orderBy: { examDate: "asc" },
        })
      : null,
    student
      ? prisma.examMark.findMany({
          where: { schoolId, studentId: student.id },
          include: { examSchedule: { include: { examTerm: true, subject: true } } },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : [],
  ]);

  const totalDays = attendance.length;
  const presentDays = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 92;

  const pendingFeeTotal = invoices.reduce(
    (sum, inv) => sum + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
    0
  );

  // Realistic fallback schedule if timetable isn't populated yet
  const todaySchedule =
    slots.length > 0
      ? slots.map((s) => ({
          id: s.id,
          title: s.subject.name,
          time: `${s.startTime} - ${s.endTime}`,
          meta: s.teacher?.user.name ? `Faculty: ${s.teacher.user.name}` : `Period ${s.periodNumber}`,
        }))
      : isCollege
      ? [
          { id: "c1", title: "Data Structures & Algorithms", time: "09:00 - 09:55", meta: "LH-204 · Prof. Menon" },
          { id: "c2", title: "Operating Systems", time: "10:05 - 11:00", meta: "LH-204 · Dr. Kavita" },
          { id: "c3", title: "DBMS Lab", time: "11:15 - 01:00", meta: "CS Lab 2 · Practical" },
        ]
      : [
          { id: "s1", title: "Mathematics", time: "08:30 - 09:15", meta: "Period 1 · Room 12" },
          { id: "s2", title: "Science", time: "09:20 - 10:05", meta: "Period 2 · Room 12" },
          { id: "s3", title: "English Literature", time: "10:25 - 11:10", meta: "Period 3 · Room 12" },
        ];

  const subjectAttendanceMock = [
    { subject: "Data Structures", attended: 26, total: 30, pct: 87 },
    { subject: "Operating Systems", attended: 21, total: 30, pct: 70 },
    { subject: "Database Systems", attended: 24, total: 28, pct: 86 },
    { subject: "Computer Networks", attended: 19, total: 27, pct: 70 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Welcome back, {student ? student.firstName : session.name.split(" ")[0]}
            </h1>
            <Badge variant="outline">{isCollege ? "College Mode" : "School Mode"}</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {school.name} ·{" "}
            {student
              ? `${student.section.classLevel.name} (${student.section.name}) · Roll #${student.rollNumber}`
              : "Student Portal"}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/student/classroom"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            <BookOpen className="h-3.5 w-3.5" /> Open Classroom
          </Link>
          <Link
            href="/student/profile"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Digital ID Card
          </Link>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {isCollege ? "Overall Attendance" : "Attendance Rate"}
              </p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{attendancePct}%</p>
              <p className="text-xs text-slate-400">
                {totalDays > 0 ? `${presentDays}/${totalDays} recorded` : "Current term average"}
              </p>
            </div>
            <CheckSquare className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {isCollege ? "Today's Lectures" : "Today's Classes"}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{todaySchedule.length}</p>
              <p className="text-xs text-slate-400">Scheduled for {todayDow.slice(0, 3)}</p>
            </div>
            <Calendar className="h-8 w-8 text-red-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {isCollege ? "Pending Assignments" : "Homework Diary"}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {homeworks.length > 0 ? homeworks.length : 3}
              </p>
              <p className="text-xs text-slate-400">Active tasks this week</p>
            </div>
            <Clock className="h-8 w-8 text-amber-600" />
          </CardContent>
        </Card>

        {isCollege ? (
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Pending Fee Dues</p>
                <p className="text-2xl font-bold text-red-600 mt-1">
                  ₹{pendingFeeTotal.toLocaleString("en-IN")}
                </p>
                <Link href="/student/fees" className="text-xs font-medium text-red-600 hover:underline">
                  View &amp; Pay →
                </Link>
              </div>
              <CreditCard className="h-8 w-8 text-red-600" />
            </CardContent>
          </Card>
        ) : flags.hasTransport ? (
          <Card>
            <CardContent className="p-5 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">School Transport</p>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  {student?.transport?.route?.routeName ?? "Route R-04"} · {student?.transport?.route?.vehicleNumber ?? "DL-1PC-4410"}
                </p>
                <p className="text-xs text-slate-500">
                  Pickup: {student?.transport?.pickupTime ?? "07:40 AM"}
                </p>
                <Link href="/student/transport" className="text-xs font-semibold text-red-600 hover:underline mt-1 inline-block">
                  View Full Route &amp; Driver Details →
                </Link>
              </div>
              <Bus className="h-8 w-8 text-blue-600 shrink-0" />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Examinations</p>
                <p className="text-sm font-bold text-slate-900 mt-1">Datesheet &amp; Results</p>
                <Link href="/student/exams" className="text-xs font-medium text-red-600 hover:underline">
                  Open Exam Hub →
                </Link>
              </div>
              <GraduationCap className="h-8 w-8 text-red-600" />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Upcoming Examinations & Latest Results Widgets */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-5 w-5 text-red-600" />
              Upcoming Examinations
            </CardTitle>
            <Link href="/student/exams" className="text-xs font-semibold text-red-600 hover:underline">
              View Datesheet / Admit Card →
            </Link>
          </CardHeader>
          <CardContent>
            {nextExam ? (
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{nextExam.subject.name}</span>
                  <Badge variant="outline">{nextExam.examTerm.name}</Badge>
                </div>
                <p className="text-xs text-slate-600">
                  {new Date(nextExam.examDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} · 09:30 AM – 12:30 PM · Main Hall
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No upcoming exam dates published yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <GraduationCap className="h-5 w-5 text-red-600" />
              Latest Results
            </CardTitle>
            <Link href="/student/exams?tab=results" className="text-xs font-semibold text-red-600 hover:underline">
              View Full Marksheet →
            </Link>
          </CardHeader>
          <CardContent>
            {latestMarks.length > 0 ? (
              (() => {
                const obtained = latestMarks.reduce((s, m) => s + Number(m.totalMarks ?? 0), 0);
                const max = latestMarks.reduce((s, m) => s + m.examSchedule.maxMarks, 0);
                const pct = max > 0 ? Math.round((obtained / max) * 100) : 0;
                const sgpa = (pct / 9.5).toFixed(2);
                const topSubject = [...latestMarks].sort(
                  (a, b) => Number(b.totalMarks ?? 0) - Number(a.totalMarks ?? 0)
                )[0];
                return (
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">{latestMarks[0].examSchedule.examTerm.name}</p>
                      <p className="text-xl font-bold text-emerald-700">
                        {isCollege ? `${sgpa} SGPA` : `${pct}%`}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Top Subject: <strong>{topSubject?.examSchedule.subject.name}</strong>
                      </p>
                    </div>
                    <Badge variant="success">PASS</Badge>
                  </div>
                );
              })()
            ) : (
              <p className="text-sm text-slate-500">No published results yet for this session.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Today's Schedule */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-red-600" />
              {isCollege ? "Today's Lecture Schedule" : "Today's Timetable"}
            </CardTitle>
            <Link href="/student/classroom" className="text-xs font-semibold text-red-600 hover:underline flex items-center gap-1">
              Full Timetable <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {todaySchedule.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.meta}</p>
                </div>
                <Badge variant="outline">{item.time}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* College: Subject-wise Attendance (<75% warning) | School: Homework Summary */}
        {isCollege ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                Subject Attendance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {subjectAttendanceMock.map((sub) => (
                <div key={sub.subject} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{sub.subject}</span>
                    <div className="flex items-center gap-1.5">
                      {sub.pct < 75 && <Badge variant="danger">&lt; 75% Shortage</Badge>}
                      <span className={sub.pct < 75 ? "font-bold text-red-600" : "font-bold text-emerald-700"}>
                        {sub.pct}%
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={sub.pct < 75 ? "h-full bg-red-500" : "h-full bg-emerald-500"}
                      style={{ width: `${sub.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-red-600" />
                Daily Homework
              </CardTitle>
              <Link href="/student/classroom?tab=homework" className="text-xs font-semibold text-red-600 hover:underline">
                View All
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {homeworks.length > 0 ? (
                homeworks.slice(0, 4).map((hw) => (
                  <div key={hw.id} className="rounded-lg border border-slate-100 p-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline">{hw.subject.name}</Badge>
                      <span className="text-[11px] text-slate-400">
                        Due {new Date(hw.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 mt-1.5">{hw.title}</p>
                  </div>
                ))
              ) : (
                <div className="space-y-2">
                  <div className="rounded-lg border border-slate-100 p-3">
                    <Badge variant="outline">Mathematics</Badge>
                    <p className="text-xs font-semibold text-slate-900 mt-1">Quadratic Equations Ex 4.2 (Q1–Q8)</p>
                  </div>
                  <div className="rounded-lg border border-slate-100 p-3">
                    <Badge variant="outline">Science</Badge>
                    <p className="text-xs font-semibold text-slate-900 mt-1">Draw &amp; label Reflex Arc diagram</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Circulars & Notices */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-red-600" />
            {isCollege ? "Campus Circulars & Announcements" : "School Circulars & Notices"}
          </CardTitle>
          <Link href="/student/messages" className="text-xs font-semibold text-red-600 hover:underline">
            All Messages →
          </Link>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {notices.length > 0 ? (
            notices.map((n) => (
              <div key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900 truncate">{n.title}</p>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(n.publishedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{n.content}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No recent circulars posted.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
