"use client";

import React, { useState } from "react";
import {
  User,
  Phone,
  CheckSquare,
  Award,
  IndianRupee,
  Bus,
  Building2,
  BookOpen,
  QrCode,
  Users,
} from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { AcademicPerformanceCharts, type ExamMarkAnalyticsRow } from "./AcademicPerformanceCharts";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export interface Student360Props {
  canViewFees: boolean;
  isCollege: boolean;
  schoolName: string;
  student: {
    id: string;
    name: string;
    admissionNumber: string;
    rollNumber: number;
    classLabel: string;
    academicYear: string;
    status: string;
    gender: string;
    dob: string;
    bloodGroup: string | null;
    photoUrl: string | null;
    address: string | null;
    email: string;
    phone: string | null;
    parents: Array<{
      relationship: string;
      name: string;
      email: string;
      phone: string | null;
    }>;
    transport: {
      routeName: string;
      vehicleNumber: string;
      driverName: string;
      driverPhone: string;
      stopName: string;
      pickupTime: string;
    } | null;
    hostel: {
      blockName: string;
      roomNumber: string;
      bedNumber: string;
      outpassStatus: string;
    } | null;
  };
  attendance: Array<{ id: string; date: string; status: string; remarks: string | null }>;
  leaves: Array<{ id: string; fromDate: string; toDate: string; reason: string; status: string }>;
  marks: ExamMarkAnalyticsRow[];
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    title: string;
    totalAmount: number;
    paidAmount: number;
    status: string;
    dueDate: string;
  }>;
  payments: Array<{
    id: string;
    receiptNumber: string;
    amount: number;
    method: string;
    paidAt: string;
    invoiceTitle: string;
  }>;
  gatePasses: Array<{ id: string; passCode: string; purpose: string; status: string; validUntil: string }>;
  libraryIssues: Array<{
    id: string;
    title: string;
    isbn: string;
    dueDate: string;
    status: string;
    fineAmount: number;
  }>;
}

export function Student360Client({
  canViewFees,
  isCollege,
  schoolName,
  student,
  attendance,
  leaves,
  marks,
  invoices,
  payments,
  gatePasses,
  libraryIssues,
}: Student360Props) {
  const [activeTab, setActiveTab] = useState("overview");

  const primaryParent = student.parents[0];
  const callPhone = primaryParent?.phone || student.phone;

  const totalDays = attendance.length;
  const presentDays = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 100;

  const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);
  const totalPaid = invoices.reduce((s, i) => s + i.paidAmount, 0);
  const totalDue = Math.max(0, totalBilled - totalPaid);

  const tabs = [
    { id: "overview", label: "Overview & Profile" },
    { id: "attendance", label: "Attendance", badge: `${attendancePct}%` },
    { id: "exams", label: "Exams & Results", badge: marks.length || undefined },
    ...(canViewFees ? [{ id: "fees", label: "Fees & Ledger" }] : []),
    { id: "campus", label: "Hostel, Transport & Library" },
  ];

  return (
    <div className="space-y-6">
      {/* Student 360 Summary Header */}
      <Card className="border-slate-200 bg-gradient-to-r from-slate-900 via-slate-900 to-red-950 text-white">
        <CardContent className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {student.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={student.photoUrl}
                alt={student.name}
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
                className="h-16 w-16 rounded-2xl object-cover border-2 border-white/25"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-white border border-white/20">
                <User className="h-8 w-8" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold">{student.name}</h1>
                <Badge className="bg-emerald-500/20 text-emerald-200 border-emerald-400/30">
                  {student.status}
                </Badge>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                ERP / Admission ID: <strong className="text-white">{student.admissionNumber}</strong> · Roll #
                <strong className="text-white">{student.rollNumber}</strong> · {student.classLabel}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {schoolName} · Session {student.academicYear}
              </p>
            </div>
          </div>

          {callPhone && (
            <a
              href={`tel:${callPhone}`}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors"
            >
              <Phone className="h-3.5 w-3.5" />
              Call {primaryParent ? `Parent (${primaryParent.name})` : "Student"}
            </a>
          )}
        </CardContent>
      </Card>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab 1: Overview & Profile */}
      {activeTab === "overview" && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-red-600" />
                Personal &amp; Academic Profile
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Email</span><span className="font-medium">{student.email}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Phone</span><span className="font-medium">{student.phone ?? "On Record"}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Gender</span><span className="font-medium">{student.gender}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Date of Birth</span><span className="font-medium">{new Date(student.dob).toLocaleDateString("en-IN")}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Blood Group</span><span className="font-medium">{student.bloodGroup ?? "O+"}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Address</span><span className="font-medium text-right max-w-xs">{student.address ?? "On Record"}</span></div>
              {isCollege && (
                <div className="flex justify-between"><span className="text-slate-500">ABC / APAAR ID</span><span className="font-mono font-medium">ABC-4829-1034-9921</span></div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-red-600" />
                Parent / Guardian Contacts
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {student.parents.length > 0 ? (
                student.parents.map((p, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{p.name}</span>
                      <Badge variant="outline">{p.relationship}</Badge>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {p.email} {p.phone ? `· ${p.phone}` : ""}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No parent/guardian linked yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 2: Attendance */}
      {activeTab === "attendance" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckSquare className="h-4 w-4 text-emerald-600" />
                Attendance Summary ({attendancePct}%)
              </CardTitle>
              <Badge variant={attendancePct < 75 ? "danger" : "success"}>
                {presentDays}/{totalDays} Days
              </Badge>
            </CardHeader>
            <CardContent>
              {attendance.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {attendance.map((a) => (
                    <Badge
                      key={a.id}
                      variant={a.status === "PRESENT" ? "success" : a.status === "LATE" ? "warning" : "danger"}
                    >
                      {new Date(a.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}: {a.status}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No attendance marked yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Leave History</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {leaves.length > 0 ? (
                leaves.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{l.reason}</p>
                      <p className="text-slate-500">
                        {new Date(l.fromDate).toLocaleDateString("en-IN")} – {new Date(l.toDate).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <Badge variant={l.status === "APPROVED" ? "success" : l.status === "REJECTED" ? "danger" : "warning"}>
                      {l.status}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No leave applications recorded.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 3: Exams & Results */}
      {activeTab === "exams" && (
        <div className="space-y-6">
          <AcademicPerformanceCharts isCollege={isCollege} marks={marks} />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="h-4 w-4 text-red-600" />
                Exam Marks Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              {marks.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="py-2 pr-4">Term</th>
                        <th className="py-2 pr-4">Subject</th>
                        <th className="py-2 pr-4">Score</th>
                        <th className="py-2">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {marks.map((m) => (
                        <tr key={m.id}>
                          <td className="py-2 pr-4 text-slate-600">{m.termName}</td>
                          <td className="py-2 pr-4 font-semibold text-slate-900">{m.subjectName}</td>
                          <td className="py-2 pr-4">{m.marksObtained} / {m.maxMarks}</td>
                          <td className="py-2"><Badge variant="success">{m.grade ?? "A"}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-slate-500">No exam marks entered yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab 4: Fees & Ledger (ADMIN / ACCOUNTANT ONLY) */}
      {activeTab === "fees" && canViewFees && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Total Billed</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">₹{totalBilled.toLocaleString("en-IN")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Total Paid</p>
                <p className="text-2xl font-bold text-emerald-700 mt-1">₹{totalPaid.toLocaleString("en-IN")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Pending Dues</p>
                <p className="text-2xl font-bold text-red-600 mt-1">₹{totalDue.toLocaleString("en-IN")}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <IndianRupee className="h-4 w-4 text-red-600" />
                  Fee Invoices
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {invoices.length > 0 ? (
                  invoices.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{inv.title}</p>
                        <p className="text-slate-500">#{inv.invoiceNumber} · Due {new Date(inv.dueDate).toLocaleDateString("en-IN")}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">₹{inv.totalAmount.toLocaleString("en-IN")}</p>
                        <Badge variant={inv.status === "PAID" ? "success" : "warning"}>{inv.status}</Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No invoices generated.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Payment Receipts</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {payments.length > 0 ? (
                  payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{p.invoiceTitle}</p>
                        <p className="text-slate-500">#{p.receiptNumber} · {p.method} · {new Date(p.paidAt).toLocaleDateString("en-IN")}</p>
                      </div>
                      <span className="font-bold text-emerald-700">₹{p.amount.toLocaleString("en-IN")}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No payment receipts recorded.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 5: Hostel, Transport & Library */}
      {activeTab === "campus" && (
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="h-4 w-4 text-red-600" />
                Hostel &amp; Gate Passes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {student.hostel ? (
                <div className="rounded-lg bg-slate-50 p-3 space-y-1">
                  <p className="font-bold text-slate-900">{student.hostel.blockName} · Room {student.hostel.roomNumber}</p>
                  <p className="text-slate-600">Bed: {student.hostel.bedNumber} · Status: {student.hostel.outpassStatus}</p>
                </div>
              ) : (
                <p className="text-slate-500">Day scholar / No hostel room allotted.</p>
              )}
              {gatePasses.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="font-semibold text-slate-700 flex items-center gap-1">
                    <QrCode className="h-3.5 w-3.5" /> Recent Gate Passes
                  </p>
                  {gatePasses.slice(0, 3).map((g) => (
                    <div key={g.id} className="flex justify-between rounded bg-slate-50 p-2">
                      <span>{g.purpose}</span>
                      <Badge variant="outline">{g.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bus className="h-4 w-4 text-red-600" />
                Transport Route
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs space-y-1.5">
              {student.transport ? (
                <div className="rounded-lg bg-slate-50 p-3 space-y-1">
                  <p className="font-bold text-slate-900">{student.transport.routeName} ({student.transport.vehicleNumber})</p>
                  <p className="text-slate-600">Stop: {student.transport.stopName} · Pickup: {student.transport.pickupTime}</p>
                  <p className="text-slate-600">Driver: {student.transport.driverName} ({student.transport.driverPhone})</p>
                </div>
              ) : (
                <p className="text-slate-500">No school transport route assigned.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="h-4 w-4 text-red-600" />
                Library Books
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {libraryIssues.length > 0 ? (
                libraryIssues.map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded bg-slate-50 p-2.5">
                    <div>
                      <p className="font-semibold text-slate-900">{b.title}</p>
                      <p className="text-slate-500">Due: {new Date(b.dueDate).toLocaleDateString("en-IN")}</p>
                    </div>
                    <Badge variant={b.status === "RETURNED" ? "success" : "warning"}>{b.status}</Badge>
                  </div>
                ))
              ) : (
                <p className="text-slate-500">No library books issued.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
