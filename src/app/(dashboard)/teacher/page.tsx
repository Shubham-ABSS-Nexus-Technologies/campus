import Link from "next/link";
import { DayOfWeek } from "@prisma/client";
import {
  CheckSquare,
  Calendar,
  ArrowRight,
  Users,
  FileCheck,
  Clock,
  Megaphone,
  Sparkles,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

const DAY_MAP = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

export default async function TeacherDashboard() {
  const { session, schoolId, school, staff, flags } = await getTeacherContext();
  const isCollege = flags.institutionType === "COLLEGE";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayDow = DAY_MAP[today.getDay()];

  const assignedSectionIds = Array.from(
    new Set([
      ...(staff?.classTeacherOf.map((s) => s.id) ?? []),
      ...(staff?.timetableSlots.map((s) => s.sectionId) ?? []),
    ])
  );

  const [
    markedTodayCount,
    pendingLeavesCount,
    pendingSubmissionsCount,
    assignedStudentsCount,
    myUsedLeaves,
    notices,
    substitutions,
  ] = await Promise.all([
    assignedSectionIds.length > 0
      ? prisma.attendanceRecord.groupBy({
          by: ["sectionId"],
          where: { schoolId, sectionId: { in: assignedSectionIds }, date: today },
        }).then((r) => r.length)
      : 0,
    prisma.leaveApplication.count({
      where: { schoolId, status: "PENDING", studentId: { not: null } },
    }),
    staff
      ? prisma.homeworkSubmission.count({
          where: {
            schoolId,
            status: "SUBMITTED",
            homework: { teacherId: staff.id },
          },
        })
      : 0,
    assignedSectionIds.length > 0
      ? prisma.studentProfile.count({
          where: { schoolId, sectionId: { in: assignedSectionIds }, status: "ACTIVE" },
        })
      : 0,
    prisma.leaveApplication.count({
      where: { schoolId, applicantUserId: session.userId, status: "APPROVED" },
    }),
    prisma.notice.findMany({
      where: { schoolId },
      orderBy: { publishedAt: "desc" },
      take: 4,
    }),
    staff
      ? prisma.teacherSubstitution.findMany({
          where: { schoolId, substituteTeacherId: staff.id, date: today },
          include: {
            timetableSlot: { include: { section: { include: { classLevel: true } }, subject: true } },
            originalTeacher: { include: { user: { select: { name: true } } } },
          },
        })
      : [],
  ]);

  const todaySlots =
    todayDow !== "SUNDAY"
      ? (staff?.timetableSlots ?? []).filter((s) => s.dayOfWeek === (todayDow as DayOfWeek))
      : [];

  const unmarkedSessions = Math.max(0, assignedSectionIds.length - markedTodayCount);
  const remainingLeaveBalance = Math.max(0, 12 - myUsedLeaves);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Welcome, {session.name}</h1>
            <Badge variant="outline">{isCollege ? "Faculty Mode" : "Teacher Mode"}</Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            {school.name} · {staff?.designation ?? "Faculty"} {staff?.department ? `(${staff.department})` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/teacher/attendance"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            <CheckSquare className="h-3.5 w-3.5" /> Mark Attendance
          </Link>
          <Link
            href="/teacher/ai-assistant"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-red-600" /> AI Co-Pilot
          </Link>
        </div>
      </div>

      {substitutions.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/70">
          <CardHeader>
            <CardTitle className="text-amber-900 text-base">Today&apos;s Substitution Duties</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {substitutions.map((sub) => (
              <div key={sub.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>
                    {sub.timetableSlot.section.classLevel.name} - {sub.timetableSlot.section.name}
                  </strong>{" "}
                  · Period {sub.timetableSlot.periodNumber} ({sub.timetableSlot.subject.name})
                </span>
                <Badge variant="warning">Covering for {sub.originalTeacher.user.name}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Pending Action & Quick Stat Widgets */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Unmarked Attendance</p>
            <p className="text-2xl font-bold text-red-600 mt-1">{unmarkedSessions}</p>
            <Link href="/teacher/attendance" className="text-xs font-semibold text-red-600 hover:underline">
              Mark Today →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">To Grade</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{pendingSubmissionsCount}</p>
            <Link href="/teacher/assignments?tab=grading" className="text-xs font-semibold text-red-600 hover:underline">
              Review Work →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              {isCollege ? "Leave / OD Requests" : "Student Leave Requests"}
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{pendingLeavesCount}</p>
            <Link href="/teacher/attendance?tab=leaves" className="text-xs font-semibold text-red-600 hover:underline">
              Approve / Reject →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Assigned Students</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{assignedStudentsCount}</p>
            </div>
            <Users className="h-7 w-7 text-slate-400" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Leave Balance</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{remainingLeaveBalance} days</p>
            </div>
            <Clock className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Today's Schedule + Circulars */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-red-600" />
              {isCollege ? "Today's Lectures & Labs" : "Today's Class Schedule"}
            </CardTitle>
            <Link href="/teacher/classes" className="text-xs font-semibold text-red-600 hover:underline">
              Full Weekly Grid →
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {todaySlots.length > 0 ? (
              todaySlots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3.5"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {slot.subject.name} — {slot.section.classLevel.name} ({slot.section.name})
                    </p>
                    <p className="text-xs text-slate-500">
                      {slot.startTime} – {slot.endTime} · {slot.room ?? `Period ${slot.periodNumber}`}
                    </p>
                  </div>
                  <Link
                    href={`/teacher/attendance?sectionId=${slot.sectionId}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Mark Attendance <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm text-slate-500">
                No {isCollege ? "lectures" : "periods"} scheduled for today ({todayDow}).{" "}
                <Link href="/teacher/classes" className="text-red-600 font-semibold hover:underline">
                  View My Classes
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-red-600" />
              Campus Circulars
            </CardTitle>
            <Link href="/teacher/messages" className="text-xs font-semibold text-red-600 hover:underline">
              All →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {notices.length > 0 ? (
              notices.map((n) => (
                <div key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <p className="text-xs font-bold text-slate-900">{n.title}</p>
                  <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{n.content}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No recent circulars.</p>
            )}
            <Link
              href="/teacher/exams"
              className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline pt-1"
            >
              <FileCheck className="h-3.5 w-3.5" /> Go to Marks Entry &amp; Exams →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
