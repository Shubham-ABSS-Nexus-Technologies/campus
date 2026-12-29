import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getRequestOrigin } from "@/lib/host";
import { PrintButton } from "@/components/student/PrintButton";

export default async function PrintCertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);
  const { id } = await params;

  const cert = await prisma.studentCertificate.findFirst({
    where: { id, schoolId },
    include: {
      school: { select: { name: true, address: true, city: true, board: true, logoUrl: true } },
      student: {
        include: {
          parents: { include: { parent: { select: { userId: true } } } },
          section: { include: { classLevel: true, academicYear: true } },
        },
      },
    },
  });

  if (!cert) notFound();

  const isPrivileged = session.role === Role.SCHOOL_ADMIN || session.role === Role.TEACHER;
  const isOwnerStudent = session.role === Role.STUDENT && cert.student.userId === session.userId;
  const isLinkedParent =
    session.role === Role.PARENT &&
    cert.student.parents.some((p) => p.parent.userId === session.userId);
  if (!isPrivileged && !isOwnerStudent && !isLinkedParent) {
    notFound();
  }

  const hdrs = await headers();
  const verifyUrl = `${getRequestOrigin(hdrs)}/verify/certificate/${encodeURIComponent(cert.certificateNo)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(verifyUrl)}`;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="text-xl font-bold text-slate-900">Official Certificate — {cert.certificateNo}</h1>
        <PrintButton label="Print / Save PDF" />
      </div>

      <div className="rounded-2xl border-4 border-double border-slate-800 bg-white p-10 shadow-sm space-y-8 print:shadow-none">
        <div className="flex items-center justify-between border-b-2 border-slate-200 pb-6">
          <div className="flex items-center gap-4">
            {cert.school.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cert.school.logoUrl} alt={cert.school.name} className="h-16 w-16 rounded-full border border-slate-200 bg-white p-1 object-contain" />
            )}
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">{cert.school.name}</h2>
              <p className="text-xs text-slate-600">{cert.school.address ?? cert.school.city ?? "India"} · {cert.school.board}</p>
            </div>
          </div>
          <div className="text-right text-xs">
            <p className="font-mono font-bold text-slate-900">Serial: {cert.certificateNo}</p>
            <p className="text-slate-500">Issued: {new Date(cert.issuedAt).toLocaleDateString("en-IN")}</p>
          </div>
        </div>

        <div className="text-center">
          <h3 className="inline-block border-b-2 border-red-600 pb-1 text-lg font-bold uppercase tracking-widest text-slate-900">
            {cert.type.replace(/_/g, " ")}
          </h3>
        </div>

        <p className="text-sm leading-7 text-slate-800">
          This is to certify that <strong>{cert.student.firstName} {cert.student.lastName}</strong> (Admission No.{" "}
          <strong className="font-mono">{cert.student.admissionNumber}</strong>, Roll No.{" "}
          <strong>{cert.student.rollNumber}</strong>) is/was a bonafide student of{" "}
          <strong>{cert.student.section.classLevel.name} - {cert.student.section.name}</strong> during the academic session{" "}
          <strong>{cert.student.section.academicYear.name}</strong>.
          {cert.remarks ? ` Conduct & Remarks: ${cert.remarks}.` : " Their character and conduct have been satisfactory."}
        </p>

        <div className="flex items-end justify-between pt-8">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrUrl} alt="Verify Certificate QR" className="h-20 w-20 border border-slate-200 p-1" />
            <div className="text-[11px] text-slate-500 max-w-[180px]">
              <p className="font-semibold text-slate-700">Scan to Verify</p>
              <p className="break-all font-mono">{cert.certificateNo}</p>
            </div>
          </div>
          <div className="w-56 border-t border-slate-500 pt-2 text-center text-xs font-semibold text-slate-700">
            Principal Signature &amp; Seal
          </div>
        </div>
      </div>
    </div>
  );
}
