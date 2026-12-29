"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calendar, ShieldCheck, ExternalLink } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { TeacherMarksClient } from "@/components/modules/TeacherMarksClient";
import {
  TeacherPerformanceReports,
  type TeacherMarkAnalyticsRow,
  type StudentAttendanceSummaryRow,
} from "./TeacherPerformanceReports";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

interface ScheduleSummary {
  id: string;
  label: string;
  theoryMax: number;
  practicalMax: number;
  examDate: string;
  termName: string;
  className: string;
  subjectName: string;
}

export function TeacherExamsClient({
  isCollege,
  hasOnlineExam,
  schedules,
  onlineExamCount,
  marks,
  attendanceSummaries,
}: {
  isCollege: boolean;
  hasOnlineExam: boolean;
  schedules: ScheduleSummary[];
  onlineExamCount: number;
  marks: TeacherMarkAnalyticsRow[];
  attendanceSummaries: StudentAttendanceSummaryRow[];
}) {
  const [activeTab, setActiveTab] = useState("marks");

  const tabs = [
    { id: "marks", label: "Bulk Marks Entry" },
    { id: "performance", label: "Performance & Reports" },
    { id: "schedule", label: "Exam & Invigilation Schedule", badge: schedules.length || undefined },
    ...(hasOnlineExam
      ? [{ id: "online", label: "Online Exam Builder", badge: onlineExamCount || undefined }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Examinations &amp; Marks Entry</h1>
        <p className="text-sm text-slate-500">
          {isCollege
            ? "Enter internal/semester marks, view invigilation duties, and build online assessments."
            : "Enter theory/practical marks, view exam datesheets, and manage online tests."}
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "marks" && (
        <TeacherMarksClient
          schedules={schedules.map((s) => ({
            id: s.id,
            label: s.label,
            theoryMax: s.theoryMax,
            practicalMax: s.practicalMax,
          }))}
        />
      )}

      {activeTab === "performance" && (
        <TeacherPerformanceReports
          marks={marks}
          attendanceSummaries={attendanceSummaries}
        />
      )}

      {activeTab === "schedule" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-red-600" />
              Exam Datesheet &amp; Invigilation Duties
            </CardTitle>
          </CardHeader>
          <CardContent>
            {schedules.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Term</th>
                      <th className="py-2 pr-4">Class / Batch</th>
                      <th className="py-2 pr-4">Subject</th>
                      <th className="py-2 pr-4">Exam Date</th>
                      <th className="py-2">Duty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schedules.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-4 text-slate-600">{s.termName}</td>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">{s.className}</td>
                        <td className="py-2.5 pr-4">{s.subjectName}</td>
                        <td className="py-2.5 pr-4 text-slate-600">
                          {new Date(s.examDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                        </td>
                        <td className="py-2.5"><Badge variant="outline">Invigilator</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No upcoming exam schedules published yet.</p>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "online" && hasOnlineExam && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-red-600" />
              Online Exam Builder
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-600">
              Create timed MCQ &amp; subjective online exams with browser proctoring and automatic grading.
            </p>
            <Link
              href="/teacher/quizzes"
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              Open Online Quiz Studio <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
