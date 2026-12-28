import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AlumniDirectoryClient } from "@/components/modules/AlumniDirectoryClient";

export default async function AlumniPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [profiles, users, currentUser] = await Promise.all([
    prisma.alumniProfile.findMany({ where: { schoolId }, orderBy: { graduationYear: "desc" }, take: 200 }),
    prisma.user.findMany({ where: { schoolId, isAlumni: true }, select: { id: true, name: true } }),
    prisma.user.findUnique({ where: { id: session.userId }, select: { isAlumni: true } }),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u.name]));
  const ownProfile = profiles.find((p) => p.userId === session.userId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Alumni Network Directory</h1>
        <p className="text-sm text-slate-500">
          Connect with graduated batches, track alumni placements, and export verified batch records.
        </p>
      </div>
      <AlumniDirectoryClient
        isAdmin={session.role === Role.SCHOOL_ADMIN}
        isOwnAlumni={Boolean(currentUser?.isAlumni)}
        ownProfile={
          ownProfile
            ? {
                currentOrganization: ownProfile.currentOrganization ?? "",
                designation: ownProfile.designation ?? "",
                city: ownProfile.city ?? "",
                linkedinUrl: ownProfile.linkedinUrl ?? "",
              }
            : null
        }
        initialAlumni={profiles.map((p) => ({
          id: p.id,
          name: userMap.get(p.userId) ?? "Alumni Member",
          graduationYear: p.graduationYear,
          lastClassOrProgram: p.lastClassOrProgram,
          currentOrganization: p.currentOrganization ?? "",
          designation: p.designation ?? "",
          city: p.city ?? "",
          linkedinUrl: p.linkedinUrl ?? "",
        }))}
      />
    </div>
  );
}
