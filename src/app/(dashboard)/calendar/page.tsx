import { redirect } from "next/navigation";
import { Calendar, MapPin } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function SchoolAlmanacCalendarPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const events = await prisma.campusEvent.findMany({
    where: { schoolId },
    orderBy: { eventDate: "asc" },
    take: 60,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Academic Almanac &amp; Calendar</h1>
        <p className="text-sm text-slate-500">
          Official school/college holidays, exam windows, PTMs, and campus events.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5 text-red-600" /> Scheduled Events ({events.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {events.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">
              No calendar events published yet. Admins can add events via Events, Inventory &amp; CMS.
            </p>
          ) : (
            events.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{ev.title}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    <span>{new Date(ev.eventDate).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {ev.venue}</span>
                  </p>
                </div>
                <Badge variant={ev.category === "HOLIDAY" ? "danger" : ev.category === "PTM" ? "warning" : "outline"}>
                  {ev.category}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
