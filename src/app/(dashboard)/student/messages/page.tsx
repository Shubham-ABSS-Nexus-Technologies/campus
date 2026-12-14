import { Megaphone } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export default async function StudentMessagesPage() {
  const { schoolId, flags } = await getStudentContext();
  const isCollege = flags.institutionType === "COLLEGE";

  const notices = await prisma.notice.findMany({
    where: { schoolId },
    orderBy: { publishedAt: "desc" },
    take: 25,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Messages &amp; Circulars</h1>
        <p className="text-sm text-slate-500">
          {isCollege
            ? "Official university circulars, placement alerts, and department announcements."
            : "Official school circulars, event notices, and teacher announcements."}
        </p>
      </div>

      <div className="space-y-3">
        {notices.length > 0 ? (
          notices.map((n) => (
            <Card key={n.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Megaphone className="h-4 w-4 text-red-600" />
                  {n.title}
                </CardTitle>
                <Badge variant="outline">
                  {new Date(n.publishedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                </Badge>
              </CardHeader>
              <CardContent className="pt-0 text-sm text-slate-600">
                {n.content}
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardContent className="p-6 text-sm text-slate-500">
              No announcements or messages posted yet.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
