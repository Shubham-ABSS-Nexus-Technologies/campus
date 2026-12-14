import Link from "next/link";
import { IdCard, Briefcase, BookOpen, Settings } from "lucide-react";
import { getTeacherContext } from "@/lib/teacher-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function TeacherProfilePage() {
  const { session, school, staff } = await getTeacherContext();
  const subjects = Array.from(new Set(staff?.timetableSlots.map((s) => s.subject.name) ?? []));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Faculty Profile &amp; Digital ID</h1>
          <p className="text-sm text-slate-500">
            Verified faculty credentials, subjects taught, and account settings.
          </p>
        </div>
        <Link
          href="/teacher/settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Settings className="h-4 w-4 text-red-600" />
          Account Settings
        </Link>
      </div>

      <Card className="bg-gradient-to-r from-slate-900 via-slate-900 to-red-950 text-white border-0 max-w-2xl">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <IdCard className="h-5 w-5 text-red-400" />
            {school.name} — Digital Faculty ID
          </CardTitle>
          <Badge className="bg-white/15 text-white border-white/25">VERIFIED FACULTY</Badge>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-xl font-bold">{session.name}</p>
          <div className="grid gap-2 sm:grid-cols-2 text-xs text-slate-200 pt-2">
            <p>Employee Code: <strong>{staff?.employeeCode ?? "FAC-101"}</strong></p>
            <p>Designation: <strong>{staff?.designation ?? "Faculty"}</strong></p>
            <p>Department: <strong>{staff?.department ?? "Academics"}</strong></p>
            <p>Qualification: <strong>{staff?.qualification ?? "M.Sc / B.Ed"}</strong></p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-red-600" />
              Contact &amp; Joining Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Email</span><span className="font-medium">{session.email}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Joining Date</span><span className="font-medium">{staff?.joiningDate ? new Date(staff.joiningDate).toLocaleDateString("en-IN") : "On Record"}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Campus</span><span className="font-medium">{school.city ?? "India"}</span></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-red-600" />
              Subjects Taught
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {subjects.length > 0 ? (
              subjects.map((sub) => <Badge key={sub} variant="outline">{sub}</Badge>)
            ) : (
              <p className="text-sm text-slate-500">Subjects will appear once timetable slots are assigned.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
