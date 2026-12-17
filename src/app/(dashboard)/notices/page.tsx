import { redirect } from "next/navigation";
import { Megaphone } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function NoticesBoardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const notices = await prisma.notice.findMany({
    where: { schoolId },
    include: { publishedBy: { select: { name: true, role: true } } },
    orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
    take: 40,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Campus Notice Board</h1>
        <p className="text-sm text-slate-500">Official announcements, circulars, and role-targeted updates.</p>
      </div>

      <div className="space-y-4">
        {notices.length === 0 ? (
          <Card><CardContent className="p-6 text-sm text-slate-500">No notices published yet.</CardContent></Card>
        ) : (
          notices.map((n) => (
            <Card key={n.id} className={n.isPinned ? "border-red-300 bg-red-50/20" : ""}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Megaphone className="h-4 w-4 text-red-600" />
                    {n.title}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {n.isPinned && <Badge variant="danger">Pinned</Badge>}
                    <Badge variant="outline">{n.audience}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-slate-700 whitespace-pre-line">{n.content}</p>
                <p className="text-xs text-slate-400">
                  Posted by {n.publishedBy.name} · {new Date(n.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
