import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { SchoolSettingsClient } from "@/components/modules/SchoolSettingsClient";

export default async function AdminSettingsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const school = await prisma.school.findUnique({ where: { id: schoolId } });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">School Profile &amp; Branding Settings</h1>
        <p className="text-sm text-slate-500">
          Updates here reflect automatically on Fee Receipts, NEP 2020 Report Cards, and Official Certificates.
        </p>
      </div>
      {school && (
        <SchoolSettingsClient
          initial={{
            name: school.name,
            address: school.address ?? "",
            affiliationNo: school.affiliationNo ?? "",
            logoUrl: school.logoUrl ?? "",
            loginBgUrl: school.loginBgUrl ?? "",
            primaryColor: school.primaryColor ?? "#dc2626",
            principalSignature: school.principalSignature ?? "Dr. Sunita Sharma (Principal)",
            whatsappEnabled: school.whatsappEnabled,
            phone: school.phone,
            email: school.email,
            subscriptionPlan: school.subscriptionPlan,
            enabledModules: school.enabledModules,
            institutionType: school.institutionType,
            hasHostel: school.hasHostel,
            hasTransport: school.hasTransport,
            hasCourseRegistration: school.hasCourseRegistration,
            hasPlacements: school.hasPlacements,
            hasOnlineExam: school.hasOnlineExam,
            hasClubs: school.hasClubs,
            hasLibrary: school.hasLibrary,
            showDriverDetailsToParents: school.showDriverDetailsToParents,
            visitorLogRetentionDays: school.visitorLogRetentionDays,
          }}
        />
      )}
    </div>
  );
}
