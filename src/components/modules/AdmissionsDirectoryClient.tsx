"use client";

import React, { useState } from "react";
import { UserPlus, Upload, Search, CheckCircle } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

interface EnquiryRow {
  id: string;
  studentName: string;
  dob: string;
  gender: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string | null;
  status: string;
  className: string;
}

interface StudentRow {
  id: string;
  admissionNumber: string;
  rollNumber: number;
  firstName: string;
  lastName: string;
  gender: string;
  bloodGroup: string | null;
  status: string;
  email: string;
  className: string;
  sectionId: string;
  maskedAadhaar: string;
}

export function AdmissionsDirectoryClient({
  initialEnquiries,
  initialStudents,
  sections,
}: {
  initialEnquiries: EnquiryRow[];
  initialStudents: StudentRow[];
  sections: { id: string; label: string }[];
}) {
  const [tab, setTab] = useState<"directory" | "enquiries" | "import">("directory");
  const [students, setStudents] = useState(initialStudents);
  const [enquiries, setEnquiries] = useState(initialEnquiries);
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [msg, setMsg] = useState("");

  // Direct enroll form
  const [enrollForm, setEnrollForm] = useState({
    sectionId: sections[0]?.id ?? "",
    firstName: "",
    lastName: "",
    email: "",
    dob: "2014-06-15",
    gender: "MALE",
    bloodGroup: "B+",
    aadhaar: "",
  });

  // Bulk CSV
  const [csvSectionId, setCsvSectionId] = useState(sections[0]?.id ?? "");
  const [csvText, setCsvText] = useState(
    "firstName,lastName,email,dob,gender,bloodGroup\nAarav,Sharma,aarav.s@greenwood.edu.in,2012-03-10,MALE,A+\nMeera,Nair,meera.n@greenwood.edu.in,2012-07-21,FEMALE,O+"
  );

  const filteredStudents = students.filter((s) => {
    const matchesSection = !sectionFilter || s.sectionId === sectionFilter;
    const matchesSearch =
      !search ||
      `${s.firstName} ${s.lastName} ${s.admissionNumber}`.toLowerCase().includes(search.toLowerCase());
    return matchesSection && matchesSearch;
  });

  async function refreshStudents() {
    const res = await fetch("/api/students");
    if (res.ok) {
      const data = await res.json();
      setStudents(
        data.students.map((s: StudentRow & { user?: { email: string }; section?: { classLevel: { name: string }; name: string } }) => ({
          ...s,
          email: s.user?.email ?? s.email,
          className: s.section ? `${s.section.classLevel.name} - ${s.section.name}` : s.className,
        }))
      );
    }
  }

  async function handleDirectEnroll(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admissions/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(enrollForm),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`Enrolled! Admission #${data.student.admissionNumber}, Roll #${data.student.rollNumber}`);
      setEnrollForm({ ...enrollForm, firstName: "", lastName: "", email: "", aadhaar: "" });
      await refreshStudents();
    } else {
      setMsg(data.error ?? "Enrollment failed");
    }
  }

  async function enrollFromEnquiry(enq: EnquiryRow) {
    if (!sections[0]) return;
    const [firstName, ...rest] = enq.studentName.split(" ");
    const lastName = rest.join(" ") || "Student";
    const email = `${firstName.toLowerCase()}.${Date.now().toString().slice(-4)}@greenwood.edu.in`;

    const res = await fetch("/api/admissions/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enquiryId: enq.id,
        sectionId: sections[0].id,
        firstName,
        lastName,
        email,
        dob: enq.dob,
        gender: enq.gender,
      }),
    });
    if (res.ok) {
      setEnquiries((prev) => prev.map((x) => (x.id === enq.id ? { ...x, status: "ENROLLED" } : x)));
      await refreshStudents();
      setMsg(`${enq.studentName} enrolled into ${sections[0].label}!`);
    }
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/students/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionId: csvSectionId, csvText }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`Imported ${data.importedCount} students. ${data.errors?.length ? `Errors: ${data.errors.join("; ")}` : ""}`);
      await refreshStudents();
    } else {
      setMsg(data.error ?? "CSV import failed");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button variant={tab === "directory" ? "default" : "outline"} size="sm" onClick={() => setTab("directory")}>
          Student Directory ({students.length})
        </Button>
        <Button variant={tab === "enquiries" ? "default" : "outline"} size="sm" onClick={() => setTab("enquiries")}>
          Admission Enquiries ({enquiries.length})
        </Button>
        <Button variant={tab === "import" ? "default" : "outline"} size="sm" onClick={() => setTab("import")}>
          <Upload className="h-3.5 w-3.5" /> Bulk CSV Import
        </Button>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {tab === "directory" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-blue-600" />
                Quick Student Enrollment (Auto Roll #)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDirectEnroll} className="grid gap-3 sm:grid-cols-4">
                <Select
                  value={enrollForm.sectionId}
                  onChange={(e) => setEnrollForm({ ...enrollForm, sectionId: e.target.value })}
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
                <Input
                  placeholder="First Name"
                  required
                  value={enrollForm.firstName}
                  onChange={(e) => setEnrollForm({ ...enrollForm, firstName: e.target.value })}
                />
                <Input
                  placeholder="Last Name"
                  required
                  value={enrollForm.lastName}
                  onChange={(e) => setEnrollForm({ ...enrollForm, lastName: e.target.value })}
                />
                <Input
                  type="email"
                  placeholder="Student Email"
                  required
                  value={enrollForm.email}
                  onChange={(e) => setEnrollForm({ ...enrollForm, email: e.target.value })}
                />
                <Input
                  type="date"
                  required
                  value={enrollForm.dob}
                  onChange={(e) => setEnrollForm({ ...enrollForm, dob: e.target.value })}
                />
                <Select
                  value={enrollForm.gender}
                  onChange={(e) => setEnrollForm({ ...enrollForm, gender: e.target.value })}
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </Select>
                <Input
                  placeholder="Aadhaar (AES-256 Encrypted)"
                  value={enrollForm.aadhaar}
                  onChange={(e) => setEnrollForm({ ...enrollForm, aadhaar: e.target.value })}
                />
                <Button type="submit">Enroll Student</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Enrolled Students</CardTitle>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search name or adm #..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 w-52"
                  />
                </div>
                <Select
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  className="w-44"
                >
                  <option value="">All Sections</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Roll #</th>
                      <th className="py-2 pr-4">Student</th>
                      <th className="py-2 pr-4">Admission #</th>
                      <th className="py-2 pr-4">Class</th>
                      <th className="py-2 pr-4">Aadhaar (Masked)</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-4 font-bold text-slate-700">#{s.rollNumber}</td>
                        <td className="py-2.5 pr-4">
                          <div className="font-semibold text-slate-900">
                            {s.firstName} {s.lastName}
                          </div>
                          <div className="text-xs text-slate-500">{s.email}</div>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs">{s.admissionNumber}</td>
                        <td className="py-2.5 pr-4">{s.className}</td>
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">{s.maskedAadhaar}</td>
                        <td className="py-2.5">
                          <Badge variant="success">{s.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "enquiries" && (
        <Card>
          <CardHeader>
            <CardTitle>Admission Enquiries</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Applicant</th>
                    <th className="py-2 pr-4">Class</th>
                    <th className="py-2 pr-4">Parent Contact</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enquiries.map((enq) => (
                    <tr key={enq.id}>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">{enq.studentName}</td>
                      <td className="py-2.5 pr-4">{enq.className}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">
                        {enq.parentName} · {enq.parentPhone}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge variant={enq.status === "ENROLLED" ? "success" : "warning"}>
                          {enq.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right">
                        {enq.status !== "ENROLLED" && (
                          <Button size="sm" onClick={() => enrollFromEnquiry(enq)}>
                            <CheckCircle className="h-3.5 w-3.5" /> Approve & Enroll
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "import" && (
        <Card>
          <CardHeader>
            <CardTitle>Bulk CSV Student Import</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCsvImport} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700">Target Section</label>
                <Select
                  value={csvSectionId}
                  onChange={(e) => setCsvSectionId(e.target.value)}
                  className="mt-1 max-w-xs"
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  CSV Data (Header: firstName,lastName,email,dob,gender,bloodGroup)
                </label>
                <textarea
                  rows={6}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 p-3 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <Button type="submit">
                <Upload className="h-4 w-4" /> Run Bulk Import
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
