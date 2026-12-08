import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { IdCard, CheckSquare, Calendar } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export default async function StudentDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.STUDENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const student = await prisma.studentProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: {
      section: { include: { classLevel: true } },
      attendanceRecords: { orderBy: { date: "desc" }, take: 30 },
    },
  });

  const totalDays = student?.attendanceRecords.length ?? 0;
  const presentDays =
    student?.attendanceRecords.filter((a) => a.status === "PRESENT" || a.status === "LATE").length ?? 0;
  const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 100;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Student Portal</h1>
        <p className="text-sm text-slate-500">
          {student ? `${student.section.classLevel.name} - ${student.section.name} · Roll #${student.rollNumber}` : "Student Profile"}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Attendance Rate</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{attendancePct}%</p>
              <p className="text-xs text-slate-400">{presentDays}/{totalDays} recorded days</p>
            </div>
            <CheckSquare className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>

        <Card className="md:col-span-2 bg-gradient-to-r from-slate-900 to-blue-900 text-white border-0">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <IdCard className="h-5 w-5 text-blue-300" />
              Digital Student ID Card
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-lg font-bold">{student ? `${student.firstName} ${student.lastName}` : session.name}</p>
              <p className="text-xs text-blue-200">Admission No: {student?.admissionNumber ?? "N/A"}</p>
              <p className="text-xs text-blue-200">
                Class: {student?.section.classLevel.name} ({student?.section.name}) · Blood Group: {student?.bloodGroup ?? "O+"}
              </p>
            </div>
            <Badge className="bg-white/15 text-white border-white/25">VERIFIED STUDENT</Badge>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-600" />
            Recent Attendance Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          {student && student.attendanceRecords.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {student.attendanceRecords.slice(0, 14).map((rec) => (
                <Badge
                  key={rec.id}
                  variant={rec.status === "PRESENT" ? "success" : rec.status === "LATE" ? "warning" : "danger"}
                >
                  {new Date(rec.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}: {rec.status}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No attendance marked yet for this session.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
