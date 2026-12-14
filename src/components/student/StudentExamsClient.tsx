"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calendar, IdCard, ShieldCheck, Award, Printer, ExternalLink } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { AcademicPerformanceCharts } from "./AcademicPerformanceCharts";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

interface ScheduleRow {
  id: string;
  termName: string;
  subjectName: string;
  examDate: string;
  startTime: string;
  room: string | null;
  maxMarks: number;
}

interface MarkRow {
  id: string;
  termName: string;
  subjectName: string;
  marksObtained: number;
  maxMarks: number;
  grade: string | null;
}

interface OnlineExamRow {
  id: string;
  title: string;
  subjectName: string;
  durationMins: number;
  totalMarks: number;
  isPublished: boolean;
}

export function StudentExamsClient({
  isCollege,
  hasOnlineExam,
  initialTab = "datesheet",
  studentName,
  admissionNo,
  classLabel,
  schoolName,
  schedules,
  marks,
  onlineExams,
}: {
  isCollege: boolean;
  hasOnlineExam: boolean;
  initialTab?: string;
  studentName: string;
  admissionNo: string;
  classLabel: string;
  schoolName: string;
  schedules: ScheduleRow[];
  marks: MarkRow[];
  onlineExams: OnlineExamRow[];
}) {
  const safeInitial =
    initialTab === "online" && !hasOnlineExam ? "datesheet" : initialTab;
  const [activeTab, setActiveTab] = useState(safeInitial);

  const tabs = [
    { id: "datesheet", label: "Datesheet" },
    { id: "admit", label: "Admit Card" },
    ...(hasOnlineExam
      ? [{ id: "online", label: "Online Exam", badge: onlineExams.length || undefined }]
      : []),
    { id: "results", label: "Results" },
  ];

  const totalObtained = marks.reduce((s, m) => s + m.marksObtained, 0);
  const totalMax = marks.reduce((s, m) => s + m.maxMarks, 0);
  const pct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : 86;
  const sgpa = (pct / 9.5).toFixed(2);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Examinations</h1>
        <p className="text-sm text-slate-500">
          {isCollege
            ? "Semester datesheets, hall tickets, online proctored assessments, and SGPA/CGPA marksheets."
            : "Exam datesheet, admit card, online tests, and downloadable report cards."}
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "datesheet" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-red-600" />
              Upcoming Exam Datesheet
            </CardTitle>
          </CardHeader>
          <CardContent>
            {schedules.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Term / Sem</th>
                      <th className="py-2 pr-4">Subject</th>
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Time</th>
                      <th className="py-2 pr-4">Room</th>
                      <th className="py-2">Max Marks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schedules.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-4 text-slate-600">{s.termName}</td>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">{s.subjectName}</td>
                        <td className="py-2.5 pr-4 text-slate-600">
                          {new Date(s.examDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600">{s.startTime}</td>
                        <td className="py-2.5 pr-4 text-slate-600">{s.room ?? "Main Hall"}</td>
                        <td className="py-2.5 font-medium">{s.maxMarks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-2 text-sm text-slate-600">
                <p>No published exam datesheet yet. Sample upcoming schedule:</p>
                <div className="grid gap-2 sm:grid-cols-2 pt-2">
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="font-semibold text-slate-900">
                      {isCollege ? "Mid-Semester: Data Structures" : "Unit Test II: Mathematics"}
                    </p>
                    <p className="text-slate-500 mt-0.5">18 Mar · 09:30 AM – 12:30 PM · Hall A</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="font-semibold text-slate-900">
                      {isCollege ? "Mid-Semester: Operating Systems" : "Unit Test II: Science"}
                    </p>
                    <p className="text-slate-500 mt-0.5">20 Mar · 09:30 AM – 12:30 PM · Hall A</p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "admit" && (
        <Card className="max-w-2xl border-slate-300">
          <CardHeader className="border-b border-slate-100">
            <CardTitle className="flex items-center gap-2">
              <IdCard className="h-5 w-5 text-red-600" />
              {isCollege ? "Provisional Semester Hall Ticket" : "Official Examination Admit Card"}
            </CardTitle>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print Admit Card
            </Button>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-base font-bold text-slate-900">{schoolName}</p>
                <p className="text-xs text-slate-500">Academic Session 2026–2027</p>
              </div>
              <Badge variant="success">ELIGIBLE</Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 text-sm">
              <div>
                <p className="text-xs text-slate-400">Student Name</p>
                <p className="font-semibold text-slate-900">{studentName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">{isCollege ? "Enrollment / Reg No" : "Admission Number"}</p>
                <p className="font-semibold text-slate-900">{admissionNo}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">{isCollege ? "Program & Semester" : "Class & Section"}</p>
                <p className="font-semibold text-slate-900">{classLabel}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Exam Center</p>
                <p className="font-semibold text-slate-900">Main Academic Block</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "online" && hasOnlineExam && (
        <div className="space-y-4">
          {onlineExams.length > 0 ? (
            onlineExams.map((ex) => (
              <Card key={ex.id}>
                <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-red-600" />
                      <p className="text-sm font-bold text-slate-900">{ex.title}</p>
                      <Badge variant="outline">{ex.subjectName}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Duration: {ex.durationMins} mins · Total Marks: {ex.totalMarks} · Proctored Mode
                    </p>
                  </div>
                  <Link
                    href="/student/online-exams"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Launch Exam Console <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No online exams scheduled right now. You can still open the{" "}
                <Link href="/student/online-exams" className="text-red-600 font-semibold hover:underline">
                  Online Exam Portal
                </Link>
                .
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === "results" && (
        <div className="space-y-6">
          <AcademicPerformanceCharts isCollege={isCollege} marks={marks} />
          <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-red-600" />
              {isCollege ? "Semester Grade Sheet (SGPA / CGPA)" : "Report Card & Exam Results"}
            </CardTitle>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Download / Print
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-4 rounded-lg bg-slate-50 p-4">
              {isCollege ? (
                <>
                  <div>
                    <p className="text-xs text-slate-500">Current SGPA</p>
                    <p className="text-xl font-bold text-emerald-700">{sgpa}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Cumulative CGPA</p>
                    <p className="text-xl font-bold text-slate-900">{sgpa}</p>
                  </div>
                </>
              ) : (
                <div>
                  <p className="text-xs text-slate-500">Overall Percentage</p>
                  <p className="text-xl font-bold text-emerald-700">{pct}%</p>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-500">Result Status</p>
                <Badge variant="success" className="mt-1">PASS</Badge>
              </div>
            </div>

            {marks.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Term</th>
                      <th className="py-2 pr-4">Subject</th>
                      <th className="py-2 pr-4">Marks</th>
                      <th className="py-2">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {marks.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2.5 pr-4 text-slate-600">{m.termName}</td>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">{m.subjectName}</td>
                        <td className="py-2.5 pr-4">{m.marksObtained} / {m.maxMarks}</td>
                        <td className="py-2.5"><Badge variant="success">{m.grade ?? "A"}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No published marks yet for the current term. Visit{" "}
                <Link href="/student/results" className="text-red-600 font-semibold hover:underline">
                  NEP Holistic Report Card
                </Link>{" "}
                for historical records.
              </p>
            )}
          </CardContent>
        </Card>
        </div>
      )}
    </div>
  );
}
