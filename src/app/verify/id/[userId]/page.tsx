import type { Metadata } from "next";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Digital ID Verification | CampusCore ERP",
  description:
    "Verify the active status of a CampusCore digital student or staff identity card securely on the official verification portal.",
  robots: { index: false, follow: false },
};

export default async function VerifyIdPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      role: true,
      isActive: true,
      school: { select: { name: true, city: true, isActive: true } },
      studentProfile: {
        select: {
          admissionNumber: true,
          rollNumber: true,
          section: { select: { name: true, classLevel: { select: { name: true } } } },
        },
      },
      staffProfile: {
        select: { employeeCode: true, designation: true, department: true },
      },
    },
  });

  const valid = Boolean(user && user.isActive && user.school?.isActive);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg text-center space-y-4">
        {valid && user ? (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                VERIFIED ACTIVE ID
              </span>
              <h1 className="mt-3 text-xl font-bold text-slate-900">{user.name}</h1>
              <p className="text-xs font-medium text-indigo-600">{user.school?.name}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-left text-xs space-y-1.5">
              <div className="flex justify-between"><span className="text-slate-500">Role:</span><span className="font-semibold">{user.role}</span></div>
              {user.studentProfile && (
                <>
                  <div className="flex justify-between"><span className="text-slate-500">Admission No:</span><span className="font-mono font-semibold">{user.studentProfile.admissionNumber}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Class:</span><span className="font-semibold">{user.studentProfile.section.classLevel.name} - {user.studentProfile.section.name}</span></div>
                </>
              )}
              {user.staffProfile && (
                <>
                  <div className="flex justify-between"><span className="text-slate-500">Employee Code:</span><span className="font-mono font-semibold">{user.staffProfile.employeeCode}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Designation:</span><span className="font-semibold">{user.staffProfile.designation}</span></div>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <ShieldAlert className="mx-auto h-12 w-12 text-red-600" />
            <h1 className="text-lg font-bold text-slate-900">Invalid or Inactive ID Card</h1>
            <p className="text-xs text-slate-500">
              This CampusCore digital ID could not be verified or has been deactivated.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
