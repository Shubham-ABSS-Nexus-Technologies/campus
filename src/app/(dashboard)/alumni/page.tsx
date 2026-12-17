import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AlumniDirectoryClient } from "@/components/modules/AlumniDirectoryClient";

export default async function AlumniPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [profiles, users, currentUser] = await Promise.all([
    prisma.alumniProfile.findMany({ where: { schoolId }, orderBy: { graduationYear: "desc" }, take: 100 }),
    prisma.user.findMany({ where: { schoolId, isAlumni: true }, select: { id: true, name: true } }),
    prisma.user.findUnique({ where: { id: session.userId }, select: { isAlumni: true } }),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u.name]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Alumni Network Directory</h1>
        <p className="text-sm text-slate-500">Connect with graduated batches and track career milestones.</p>
      </div>
      <AlumniDirectoryClient
        isOwnAlumni={Boolean(currentUser?.isAlumni)}
        initialAlumni={profiles.map((p) => ({
          id: p.id,
          name: userMap.get(p.userId) ?? "Alumni Member",
          graduationYear: p.graduationYear,
          lastClassOrProgram: p.lastClassOrProgram,
          currentOrganization: p.currentOrganization ?? "",
          designation: p.designation ?? "",
          city: p.city ?? "",
        }))}
      />
    </div>
  );
}
