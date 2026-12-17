import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { Calendar, CheckCircle2, Clock, XCircle } from "lucide-react";

export default async function StudentAttendancePage() {
  const { schoolId, student } = await getStudentContext();

  const records = student
    ? await prisma.attendanceRecord.findMany({
        where: { schoolId, studentId: student.id },
        orderBy: { date: "desc" },
        take: 90,
      })
    : [];

  const total = records.length;
  const present = records.filter((r) => r.status === "PRESENT").length;
  const late = records.filter((r) => r.status === "LATE").length;
  const absent = records.filter((r) => r.status === "ABSENT").length;
  const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 100;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Attendance Summary</h1>
        <p className="text-sm text-slate-500">Your daily attendance percentage and recent log.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Overall Attendance</p>
              <p className={`text-2xl font-bold mt-1 ${pct < 75 ? "text-red-600" : "text-emerald-700"}`}>{pct}%</p>
            </div>
            <Calendar className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Present Days</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{present}</p>
            </div>
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Late Arrivals</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{late}</p>
            </div>
            <Clock className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Absent Days</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{absent}</p>
            </div>
            <XCircle className="h-7 w-7 text-red-600" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Attendance Log ({total} records)</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {records.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No attendance records marked yet.</p>
          ) : (
            records.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-medium text-slate-900">
                    {new Date(r.date).toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                  {r.remarks && <p className="text-xs text-slate-500">{r.remarks}</p>}
                </div>
                <Badge
                  variant={
                    r.status === "PRESENT" ? "success" : r.status === "ABSENT" ? "danger" : "warning"
                  }
                >
                  {r.status}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
