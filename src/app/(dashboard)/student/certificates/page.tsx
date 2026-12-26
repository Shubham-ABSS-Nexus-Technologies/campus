import Link from "next/link";
import { FileBadge, Printer } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function StudentCertificatesPage() {
  const { schoolId, student } = await getStudentContext();

  const certs = student
    ? await prisma.studentCertificate.findMany({
        where: { schoolId, studentId: student.id },
        orderBy: { issuedAt: "desc" },
      })
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Official Certificates</h1>
        <p className="text-sm text-slate-500">
          View and print your issued Bonafide, Transfer (TC), and Character certificates.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><FileBadge className="h-5 w-5 text-red-600" /> Issued Certificates ({certs.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {certs.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">
              No certificates issued yet.{" "}
              <Link href="/student/support?tab=forms" className="text-red-600 font-semibold hover:underline">
                Request a Bonafide, TC, or ID Reissue →
              </Link>
            </p>
          ) : (
            certs.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{c.type.replace(/_/g, " ")}</p>
                  <p className="text-xs font-mono text-slate-500">
                    {c.certificateNo} · Issued {new Date(c.issuedAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="success">ISSUED</Badge>
                  <Link
                    href={`/certificates/${c.id}/print`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print / PDF
                  </Link>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
