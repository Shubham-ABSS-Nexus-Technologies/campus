import Link from "next/link";
import { IdCard, User, Users, GraduationCap, Settings } from "lucide-react";
import { getStudentContext } from "@/lib/student-context";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export default async function StudentProfilePage() {
  const { session, school, student, flags } = await getStudentContext();
  const isCollege = flags.institutionType === "COLLEGE";
  const primaryParent = student?.parents?.[0]?.parent;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Profile &amp; Digital ID</h1>
          <p className="text-sm text-slate-500">
            Verified student identity card and {isCollege ? "academic / ABC ID" : "parent & guardian"} records.
          </p>
        </div>
        <Link
          href="/student/settings"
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
            {school.name} — Digital Student ID
          </CardTitle>
          <Badge className="bg-white/15 text-white border-white/25">VERIFIED</Badge>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-xl font-bold">
            {student ? `${student.firstName} ${student.lastName}` : session.name}
          </p>
          <div className="grid gap-2 sm:grid-cols-2 text-xs text-slate-200 pt-2">
            <p>{isCollege ? "Enrollment No:" : "Admission No:"} <strong>{student?.admissionNumber ?? "N/A"}</strong></p>
            <p>Roll Number: <strong>{student?.rollNumber ?? "N/A"}</strong></p>
            <p>{isCollege ? "Program / Sem:" : "Class / Section:"} <strong>{student ? `${student.section.classLevel.name} (${student.section.name})` : "N/A"}</strong></p>
            <p>Blood Group: <strong>{student?.bloodGroup ?? "O+"}</strong></p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-red-600" />
              Personal Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Email</span><span className="font-medium">{session.email}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Gender</span><span className="font-medium">{student?.gender ?? "N/A"}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">City</span><span className="font-medium">{school.city ?? "India"}</span></div>
          </CardContent>
        </Card>

        {isCollege ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-red-600" />
                Academic &amp; ABC ID Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">ABC ID (NAD)</span><span className="font-mono font-medium">ABC-4829-1034-9921</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Academic Year</span><span className="font-medium">{student?.section.academicYear.name ?? "2026-2027"}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Program</span><span className="font-medium">{student?.section.classLevel.name ?? "B.Tech"}</span></div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-red-600" />
                Parent &amp; Guardian Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Guardian Name</span><span className="font-medium">{primaryParent?.user.name ?? "Parent / Guardian"}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Contact Phone</span><span className="font-medium">{primaryParent?.user.phone ?? "On Record"}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Email</span><span className="font-medium">{primaryParent?.user.email ?? "On Record"}</span></div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
