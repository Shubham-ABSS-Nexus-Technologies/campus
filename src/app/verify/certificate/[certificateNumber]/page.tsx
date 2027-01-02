import type { Metadata } from "next";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Certificate Verification | CampusCore ERP",
  description:
    "Verify the authenticity and issuance details of an official school or college certificate on the CampusCore verification portal.",
  robots: { index: false, follow: false },
};

function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts
    .map((p) => (p.length <= 2 ? p : `${p[0]}${"*".repeat(Math.min(4, p.length - 1))}`))
    .join(" ");
}

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ certificateNumber: string }>;
}) {
  const { certificateNumber } = await params;

  const cert = await prisma.studentCertificate.findFirst({
    where: { certificateNo: decodeURIComponent(certificateNumber) },
    include: {
      school: { select: { name: true, city: true, board: true } },
      student: { select: { firstName: true, lastName: true } },
    },
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg text-center space-y-4">
        {cert ? (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                AUTHENTIC CERTIFICATE
              </span>
              <h1 className="mt-3 text-xl font-bold text-slate-900">{cert.certificateNo}</h1>
              <p className="text-xs font-medium text-indigo-600">{cert.school.name}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-left text-xs space-y-1.5">
              <div className="flex justify-between"><span className="text-slate-500">Certificate Type:</span><span className="font-semibold">{cert.type}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Issued To:</span><span className="font-semibold">{maskName(`${cert.student.firstName} ${cert.student.lastName}`)}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Issue Date:</span><span className="font-semibold">{new Date(cert.issuedAt).toLocaleDateString("en-IN")}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Board / City:</span><span className="font-semibold">{cert.school.board} · {cert.school.city ?? "India"}</span></div>
            </div>
          </>
        ) : (
          <>
            <ShieldAlert className="mx-auto h-12 w-12 text-red-600" />
            <h1 className="text-lg font-bold text-slate-900">Certificate Not Found</h1>
            <p className="text-xs text-slate-500">
              No issued certificate matches serial number <span className="font-mono">{certificateNumber}</span>.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
