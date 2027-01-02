"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  UserPlus,
  Upload,
  Search,
  CheckCircle,
  Pencil,
  Eye,
  KeyRound,
  GraduationCap,
  X,
  MailWarning,
  MessageSquareWarning,
  Download,
  RefreshCw,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { StudentExcelImportBox } from "./StudentExcelImportBox";
import { showTopToast } from "@/lib/toast";
import { useDebounce } from "@/hooks/useDebounce";
import { ModalPortal } from "@/components/ui/ScreenModal";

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

interface DeliveryLogRow {
  id: string;
  recipientName: string;
  email: string | null;
  phone: string | null;
  errorReason: string | null;
  trigger: string;
  createdAt: string;
}

interface DeliveryOutcome {
  channel: "EMAIL" | "WHATSAPP";
  status: "SENT" | "FAILED";
  errorReason: string | null;
}

interface DeliveryReportPayload {
  mode: "EMAIL" | "WHATSAPP" | "BOTH";
  email: DeliveryOutcome | null;
  whatsapp: DeliveryOutcome | null;
}

function escapeCsvCell(val: string | null | undefined): string {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdmissionsDirectoryClient({
  initialEnquiries,
  initialStudents,
  sections,
  credentialDeliveryMode = "EMAIL",
  initialFailedEmails = [],
  initialFailedWhatsapps = [],
}: {
  initialEnquiries: EnquiryRow[];
  initialStudents: StudentRow[];
  sections: { id: string; label: string }[];
  credentialDeliveryMode?: "EMAIL" | "WHATSAPP" | "BOTH";
  initialFailedEmails?: DeliveryLogRow[];
  initialFailedWhatsapps?: DeliveryLogRow[];
}) {
  const [tab, setTab] = useState<"directory" | "enquiries" | "import" | "reports">("directory");
  const [students, setStudents] = useState(initialStudents);
  const [enquiries, setEnquiries] = useState(initialEnquiries);
  const [failedEmails, setFailedEmails] = useState<DeliveryLogRow[]>(initialFailedEmails);
  const [failedWhatsapps, setFailedWhatsapps] = useState<DeliveryLogRow[]>(initialFailedWhatsapps);
  const [refreshingReports, setRefreshingReports] = useState(false);
  const [deliveryBanner, setDeliveryBanner] = useState<{
    title: string;
    report: DeliveryReportPayload;
  } | null>(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 200);
  const [sectionFilter, setSectionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [msg, setMsg] = useState("");
  const [editingStudent, setEditingStudent] = useState<StudentRow | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: "",
    lastName: "",
    sectionId: "",
    rollNumber: 1,
    gender: "MALE",
    status: "ACTIVE",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Direct enroll form
  const [enrollForm, setEnrollForm] = useState({
    sectionId: sections[0]?.id ?? "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    dob: "2014-06-15",
    admissionDate: new Date().toISOString().slice(0, 10),
    gender: "MALE",
    bloodGroup: "B+",
    aadhaar: "",
  });

  // Bulk CSV
  const [csvSectionId, setCsvSectionId] = useState(sections[0]?.id ?? "");
  const [csvText, setCsvText] = useState(
    "firstName,lastName,email,dob,gender,bloodGroup\nAarav,Sharma,aarav.s@greenwood.edu.in,2012-03-10,MALE,A+\nMeera,Nair,meera.n@greenwood.edu.in,2012-07-21,FEMALE,O+"
  );

  const filteredStudents = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSection = !sectionFilter || s.sectionId === sectionFilter;
      const matchesStatus = statusFilter === "ALL" || s.status === statusFilter;
      const matchesSearch =
        !q ||
        `${s.firstName} ${s.lastName} ${s.admissionNumber} ${s.email}`.toLowerCase().includes(q);
      return matchesSection && matchesStatus && matchesSearch;
    });
  }, [students, sectionFilter, statusFilter, debouncedSearch]);

  function openEditStudent(s: StudentRow) {
    setEditingStudent(s);
    setEditForm({
      firstName: s.firstName,
      lastName: s.lastName,
      sectionId: s.sectionId,
      rollNumber: s.rollNumber,
      gender: s.gender,
      status: s.status,
    });
  }

  async function saveStudentEdit(resetPassword = false) {
    if (!editingStudent) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/students/${editingStudent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...editForm, resetPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showTopToast("error", data.error ?? "Failed to update student.");
        return;
      }
      if (data.deliveryReport) {
        setDeliveryBanner({
          title: `Temporary password dispatched for ${data.student.firstName} ${data.student.lastName}`,
          report: data.deliveryReport,
        });
        void refreshDeliveryReports();
      }
      showTopToast("success", data.message ?? "Student profile updated.");
      setEditingStudent(null);
      await refreshStudents();
    } finally {
      setSavingEdit(false);
    }
  }

  async function refreshDeliveryReports() {
    setRefreshingReports(true);
    try {
      const res = await fetch("/api/admissions/delivery-reports");
      if (res.ok) {
        const data = await res.json();
        setFailedEmails(data.failedEmails ?? []);
        setFailedWhatsapps(data.failedWhatsapps ?? []);
      }
    } finally {
      setRefreshingReports(false);
    }
  }

  function downloadFailedCsv(channel: "EMAIL" | "WHATSAPP", rows: DeliveryLogRow[]) {
    const header =
      channel === "EMAIL"
        ? "Recipient,Email,Reason,Trigger,Date"
        : "Recipient,Phone,Reason,Trigger,Date";
    const lines = [
      header,
      ...rows.map((r) =>
        [
          escapeCsvCell(r.recipientName),
          escapeCsvCell(channel === "EMAIL" ? r.email : r.phone),
          escapeCsvCell(r.errorReason ?? "Failed"),
          escapeCsvCell(r.trigger),
          escapeCsvCell(new Date(r.createdAt).toLocaleString("en-IN")),
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = channel === "EMAIL" ? "failed-email-report.csv" : "failed-whatsapp-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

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
      if (data.deliveryReport) {
        setDeliveryBanner({
          title: `Credentials dispatch status for ${enrollForm.firstName} ${enrollForm.lastName}`,
          report: data.deliveryReport,
        });
      }
      setEnrollForm({ ...enrollForm, firstName: "", lastName: "", email: "", phone: "", aadhaar: "" });
      await Promise.all([refreshStudents(), refreshDeliveryReports()]);
    } else {
      setMsg(typeof data.error === "string" ? data.error : "Enrollment failed");
    }
  }

  async function enrollFromEnquiry(enq: EnquiryRow) {
    if (!sections[0]) return;
    const [firstName, ...rest] = enq.studentName.split(" ");
    const lastName = rest.join(" ") || "Student";
    const email =
      enq.parentEmail?.trim() ||
      `${firstName.toLowerCase().replace(/[^a-z0-9]/g, "")}.${Date.now().toString().slice(-4)}@student.local`;

    const res = await fetch("/api/admissions/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enquiryId: enq.id,
        sectionId: sections[0].id,
        firstName,
        lastName,
        email,
        phone: enq.parentPhone,
        dob: enq.dob,
        gender: enq.gender,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEnquiries((prev) => prev.map((x) => (x.id === enq.id ? { ...x, status: "ENROLLED" } : x)));
      if (data.deliveryReport) {
        setDeliveryBanner({
          title: `Credentials dispatch status for ${enq.studentName}`,
          report: data.deliveryReport,
        });
      }
      await Promise.all([refreshStudents(), refreshDeliveryReports()]);
      setMsg(`${enq.studentName} enrolled into ${sections[0].label}!`);
    } else {
      setMsg(typeof data.error === "string" ? data.error : "Failed to enroll enquiry.");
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
          <Upload className="h-3.5 w-3.5" /> Bulk Excel / CSV Import
        </Button>
        <Button
          variant={tab === "reports" ? "default" : "outline"}
          size="sm"
          onClick={() => {
            setTab("reports");
            void refreshDeliveryReports();
          }}
        >
          <MailWarning className="h-3.5 w-3.5" /> Failed Reports ({failedEmails.length + failedWhatsapps.length})
        </Button>
        <Link
          href="/admin/promotion"
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <GraduationCap className="h-3.5 w-3.5 text-red-600" /> Batch Promotion / Alumni →
        </Link>
      </div>

      {deliveryBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs text-blue-950">
          <div className="space-y-0.5">
            <p className="font-semibold">{deliveryBanner.title}</p>
            <div className="flex flex-wrap gap-3">
              {deliveryBanner.report.email && (
                <span>
                  Email:{" "}
                  <strong className={deliveryBanner.report.email.status === "SENT" ? "text-emerald-700" : "text-red-700"}>
                    {deliveryBanner.report.email.status}
                  </strong>
                  {deliveryBanner.report.email.errorReason ? ` (${deliveryBanner.report.email.errorReason})` : ""}
                </span>
              )}
              {deliveryBanner.report.whatsapp && (
                <span>
                  WhatsApp:{" "}
                  <strong className={deliveryBanner.report.whatsapp.status === "SENT" ? "text-emerald-700" : "text-red-700"}>
                    {deliveryBanner.report.whatsapp.status}
                  </strong>
                  {deliveryBanner.report.whatsapp.errorReason ? ` (${deliveryBanner.report.whatsapp.errorReason})` : ""}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDeliveryBanner(null)}
            className="text-blue-800 hover:text-blue-950 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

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
                  type="tel"
                  placeholder="WhatsApp / Mobile Phone"
                  value={enrollForm.phone}
                  onChange={(e) => setEnrollForm({ ...enrollForm, phone: e.target.value })}
                />
                <div>
                  <label className="text-[11px] font-medium text-slate-500 block mb-0.5">Date of Birth</label>
                  <Input
                    type="date"
                    required
                    value={enrollForm.dob}
                    onChange={(e) => setEnrollForm({ ...enrollForm, dob: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-500 block mb-0.5">
                    Joining / Admission Date (Fee Starts From Month)
                  </label>
                  <Input
                    type="date"
                    required
                    value={enrollForm.admissionDate}
                    onChange={(e) => setEnrollForm({ ...enrollForm, admissionDate: e.target.value })}
                  />
                </div>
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
                <div className="relative w-full sm:w-auto">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search name or adm #..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 w-full sm:w-52"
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
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-36"
                >
                  <option value="ALL">All Status</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="TRANSFERRED">TC / Transferred</option>
                  <option value="ALUMNI">Alumni</option>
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
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 pr-4 font-bold text-slate-700">#{s.rollNumber}</td>
                        <td className="py-2.5 pr-4">
                          <Link href={`/admin/students/${s.id}`} className="font-semibold text-slate-900 hover:text-red-700">
                            {s.firstName} {s.lastName}
                          </Link>
                          <div className="text-xs text-slate-500">{s.email}</div>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs">{s.admissionNumber}</td>
                        <td className="py-2.5 pr-4">{s.className}</td>
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">{s.maskedAadhaar}</td>
                        <td className="py-2.5 pr-4">
                          <Badge variant={s.status === "ACTIVE" ? "success" : s.status === "INACTIVE" ? "danger" : "warning"}>
                            {s.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/admin/students/${s.id}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              title="Open Student 360 Profile"
                            >
                              <Eye className="h-3.5 w-3.5" /> 360°
                            </Link>
                            <button
                              type="button"
                              onClick={() => openEditStudent(s)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {editingStudent && (
            <ModalPortal>
            <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
              <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Quick Edit Student</h3>
                    <p className="text-xs text-slate-500">{editingStudent.admissionNumber} · {editingStudent.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingStudent(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">First Name</label>
                    <Input
                      value={editForm.firstName}
                      onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Last Name</label>
                    <Input
                      value={editForm.lastName}
                      onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Class / Section</label>
                    <Select
                      value={editForm.sectionId}
                      onChange={(e) => setEditForm({ ...editForm, sectionId: e.target.value })}
                    >
                      {sections.map((sec) => (
                        <option key={sec.id} value={sec.id}>{sec.label}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Roll Number</label>
                    <Input
                      type="number"
                      min={1}
                      value={editForm.rollNumber}
                      onChange={(e) => setEditForm({ ...editForm, rollNumber: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Gender</label>
                    <Select
                      value={editForm.gender}
                      onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Status</label>
                    <Select
                      value={editForm.status}
                      onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                      <option value="TRANSFERRED">TC / Transferred</option>
                      <option value="ALUMNI">Alumni</option>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={savingEdit}
                    onClick={() => saveStudentEdit(true)}
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Save &amp; Reset Password
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setEditingStudent(null)}>
                      Cancel
                    </Button>
                    <Button type="button" size="sm" disabled={savingEdit} onClick={() => saveStudentEdit(false)}>
                      {savingEdit ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
            </ModalPortal>
          )}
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
            <CardTitle>Bulk Excel / CSV Student Import</CardTitle>
          </CardHeader>
          <CardContent>
            <StudentExcelImportBox
              sections={sections}
              onSuccess={async (count) => {
                setMsg(`Imported ${count} student(s) from Excel/CSV.`);
                await Promise.all([refreshStudents(), refreshDeliveryReports()]);
              }}
            />
          </CardContent>
        </Card>
      )}

      {tab === "reports" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">Active School Credential Channel (Super Admin):</span>
              <Badge variant="outline">
                {credentialDeliveryMode === "BOTH"
                  ? "Email + WhatsApp"
                  : credentialDeliveryMode === "WHATSAPP"
                  ? "WhatsApp Only"
                  : "Email Only"}
              </Badge>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void refreshDeliveryReports()}
              disabled={refreshingReports}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingReports ? "animate-spin" : ""}`} /> Refresh Reports
            </Button>
          </div>

          <Card>
            <CardHeader className="flex-wrap">
              <CardTitle className="flex items-center gap-2 text-red-700">
                <MailWarning className="h-4 w-4" /> Report 1: Failed Email Deliveries ({failedEmails.length})
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                disabled={failedEmails.length === 0}
                onClick={() => downloadFailedCsv("EMAIL", failedEmails)}
              >
                <Download className="h-3.5 w-3.5" /> Export Email Failures CSV
              </Button>
            </CardHeader>
            <CardContent>
              {failedEmails.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">No failed email deliveries recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-4">Student</th>
                        <th className="py-2 pr-4">Email</th>
                        <th className="py-2 pr-4">Reason</th>
                        <th className="py-2 pr-4">Source</th>
                        <th className="py-2">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {failedEmails.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2 pr-4 font-semibold text-slate-900">{row.recipientName}</td>
                          <td className="py-2 pr-4 font-mono">{row.email ?? "—"}</td>
                          <td className="py-2 pr-4 text-red-700">{row.errorReason ?? "Delivery failed"}</td>
                          <td className="py-2 pr-4 text-slate-500">{row.trigger}</td>
                          <td className="py-2 text-slate-500">{new Date(row.createdAt).toLocaleString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-wrap">
              <CardTitle className="flex items-center gap-2 text-amber-700">
                <MessageSquareWarning className="h-4 w-4" /> Report 2: Failed WhatsApp Deliveries ({failedWhatsapps.length})
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                disabled={failedWhatsapps.length === 0}
                onClick={() => downloadFailedCsv("WHATSAPP", failedWhatsapps)}
              >
                <Download className="h-3.5 w-3.5" /> Export WhatsApp Failures CSV
              </Button>
            </CardHeader>
            <CardContent>
              {failedWhatsapps.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">No failed WhatsApp deliveries recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-4">Student</th>
                        <th className="py-2 pr-4">Phone / WhatsApp</th>
                        <th className="py-2 pr-4">Reason</th>
                        <th className="py-2 pr-4">Source</th>
                        <th className="py-2">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {failedWhatsapps.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2 pr-4 font-semibold text-slate-900">{row.recipientName}</td>
                          <td className="py-2 pr-4 font-mono">{row.phone ?? "—"}</td>
                          <td className="py-2 pr-4 text-amber-800">{row.errorReason ?? "Delivery failed"}</td>
                          <td className="py-2 pr-4 text-slate-500">{row.trigger}</td>
                          <td className="py-2 text-slate-500">{new Date(row.createdAt).toLocaleString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
