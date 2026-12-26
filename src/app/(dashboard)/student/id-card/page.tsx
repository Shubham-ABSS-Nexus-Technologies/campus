import { headers } from "next/headers";
import { getStudentContext } from "@/lib/student-context";
import { getRequestOrigin } from "@/lib/host";
import { PrintButton } from "@/components/student/PrintButton";

export default async function StudentIdCardPage() {
  const { session, school, student } = await getStudentContext();
  const hdrs = await headers();
  const origin = getRequestOrigin(hdrs);
  const verifyUrl = `${origin}/verify/id/${session.userId}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(verifyUrl)}`;

  const fullName = student ? `${student.firstName} ${student.lastName}` : session.name;
  const initials = fullName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Digital Student ID Card</h1>
          <p className="text-sm text-slate-500">Printable front &amp; back smart ID with live QR verification.</p>
        </div>
        <PrintButton label="Print ID Card" />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Front Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
          <div
            className="bg-slate-950 px-5 py-4 text-white flex items-center justify-between gap-3"
            style={school.primaryColor ? { backgroundColor: school.primaryColor } : undefined}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {school.logoUrl && (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-0.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={school.logoUrl} alt={school.name} className="h-full w-full rounded-full object-contain" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{school.name}</p>
                <p className="truncate text-[11px] text-white/80">{school.city ?? "CampusCore Verified"}</p>
              </div>
            </div>
            <span className="rounded bg-black/25 px-2 py-0.5 text-[10px] font-bold uppercase shrink-0">Student</span>
          </div>
          <div className="p-6 flex flex-col items-center text-center space-y-3">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-red-100 text-2xl font-bold text-red-700 border-2 border-red-200">
              {student?.photoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={student.photoUrl} alt={fullName} className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{fullName}</h2>
              <p className="text-xs font-medium text-indigo-700">
                {student ? `${student.section.classLevel.name} - ${student.section.name}` : "Student"}
              </p>
            </div>
            <div className="w-full rounded-xl bg-slate-50 p-3 text-xs space-y-1 text-left">
              <div className="flex justify-between"><span className="text-slate-500">Admission ID:</span><span className="font-mono font-semibold">{student?.admissionNumber ?? "N/A"}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Roll No:</span><span className="font-semibold">{student?.rollNumber ?? "N/A"}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Blood Group:</span><span className="font-semibold text-red-600">{student?.bloodGroup ?? "N/A"}</span></div>
            </div>
          </div>
        </div>

        {/* Back Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md flex flex-col justify-between p-6 text-center">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Scan to Verify Identity</p>
            <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-xl border border-slate-200 bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrImgUrl} alt="Student Verification QR" className="h-36 w-36" />
            </div>
            <p className="text-[11px] font-mono text-slate-400 break-all">{verifyUrl}</p>
          </div>
          <div className="border-t border-slate-200 pt-3 text-xs text-slate-500">
            <p className="font-semibold text-slate-700">Emergency Contact</p>
            <p>{student?.parents?.[0]?.parent?.user?.phone ?? school.name}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
