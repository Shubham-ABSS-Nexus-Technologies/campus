import Link from "next/link";
import { redirect } from "next/navigation";
import { Briefcase, ArrowRight } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function PlacementsHubPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const drives = await prisma.placementDrive.findMany({
    where: { schoolId },
    include: { _count: { select: { applications: true } } },
    orderBy: { deadline: "asc" },
  });

  const manageHref = session.role === "STUDENT" ? "/student/career" : "/ops/placements";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Campus Placements &amp; Internships</h1>
          <p className="text-sm text-slate-500">Active company recruitment drives and eligibility criteria.</p>
        </div>
        <Link
          href={manageHref}
          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500"
        >
          {session.role === "STUDENT" ? "Apply in Career Portal" : "Manage Drives (TPO)"} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Briefcase className="h-5 w-5 text-indigo-600" /> Placement Drives ({drives.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {drives.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No placement drives posted yet.</p>
          ) : (
            drives.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{d.companyName} — {d.roleTitle}</p>
                  <p className="text-xs text-slate-500">{d.packageText} · {d.eligibility} · Deadline {new Date(d.deadline).toLocaleDateString("en-IN")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{d._count.applications} applicants</Badge>
                  <Badge variant={d.isActive ? "success" : "warning"}>{d.isActive ? "OPEN" : "CLOSED"}</Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
