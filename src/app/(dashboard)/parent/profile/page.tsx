import Link from "next/link";
import { Users, User, Settings } from "lucide-react";
import { getParentContext } from "@/lib/parent-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function ParentProfilePage() {
  const { session, school, parent, children } = await getParentContext();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Parent Profile</h1>
          <p className="text-sm text-slate-500">
            Guardian account details, linked wards, and security settings.
          </p>
        </div>
        <Link
          href="/parent/settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Settings className="h-4 w-4 text-red-600" />
          Account Settings &amp; Login History
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-red-600" />
              Guardian Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Name</span><span className="font-semibold">{session.name}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Email</span><span className="font-medium">{session.email}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Phone</span><span className="font-medium">{parent?.user.phone ?? "On Record"}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Occupation</span><span className="font-medium">{parent?.occupation ?? "On Record"}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Institution</span><span className="font-medium">{school.name}</span></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-red-600" />
              Linked Children ({children.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {children.map(({ relationship, student }) => (
              <div key={student.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{student.firstName} {student.lastName}</p>
                  <p className="text-xs text-slate-500">
                    {student.section.classLevel.name} - {student.section.name} · Roll #{student.rollNumber}
                  </p>
                </div>
                <Badge variant="outline">{relationship}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
