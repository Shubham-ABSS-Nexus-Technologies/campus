"use client";

import React from "react";
import { Printer, X, Award } from "lucide-react";
import { Button, Badge } from "@/components/ui/primitives";
import { ModalPortal } from "@/components/ui/ScreenModal";

export interface ReportCardData {
  schoolName: string;
  termName: string;
  academicYear: string;
  studentName: string;
  admissionNumber: string;
  rollNumber: number;
  className: string;
  attendancePct: number;
  subjects: Array<{
    subjectName: string;
    theoryMarks: number;
    practicalMarks: number;
    totalMarks: number;
    maxMarks: number;
    grade: string;
  }>;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  overallGrade: string;
  rank?: number;
  remarks: string;
  coScholastic: {
    art: string;
    sports: string;
    discipline: string;
  };
}

export function NepReportCardModal({
  report,
  onClose,
}: {
  report: ReportCardData;
  onClose: () => void;
}) {
  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 overflow-y-auto print:bg-white print:p-0">
      <div className="my-auto w-full max-w-2xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-0">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 print:hidden">
          <h3 className="font-bold text-slate-900">NEP 2020 Holistic Progress Card</h3>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print / Save PDF
            </Button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 text-sm">
          {/* Header */}
          <div className="text-center border-b-2 border-slate-800 pb-4">
            <h2 className="text-xl font-bold uppercase tracking-wide text-slate-900">
              {report.schoolName}
            </h2>
            <p className="text-xs font-semibold text-blue-700 mt-0.5">
              NEP 2020 HOLISTIC PROGRESS CARD · {report.termName} ({report.academicYear})
            </p>
          </div>

          {/* Student Info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs border border-slate-200">
            <div><span className="text-slate-500">Student:</span> <strong>{report.studentName}</strong></div>
            <div><span className="text-slate-500">Class:</span> <strong>{report.className}</strong></div>
            <div><span className="text-slate-500">Roll No:</span> <strong>#{report.rollNumber}</strong></div>
            <div><span className="text-slate-500">Adm No:</span> <strong>{report.admissionNumber}</strong></div>
            <div><span className="text-slate-500">Attendance:</span> <strong>{report.attendancePct}%</strong></div>
            {report.rank && (
              <div><span className="text-slate-500">Class Rank:</span> <strong>#{report.rank}</strong></div>
            )}
          </div>

          {/* Scholastic Marks Table */}
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Part A: Scholastic Assessment
            </h4>
            <table className="w-full border border-slate-200 text-xs">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="border border-slate-200 p-2 text-left">Subject</th>
                  <th className="border border-slate-200 p-2 text-center">Theory</th>
                  <th className="border border-slate-200 p-2 text-center">Practical / IA</th>
                  <th className="border border-slate-200 p-2 text-center">Total</th>
                  <th className="border border-slate-200 p-2 text-center">Max</th>
                  <th className="border border-slate-200 p-2 text-center">Grade</th>
                </tr>
              </thead>
              <tbody>
                {report.subjects.map((sub, i) => (
                  <tr key={i}>
                    <td className="border border-slate-200 p-2 font-medium text-slate-900">{sub.subjectName}</td>
                    <td className="border border-slate-200 p-2 text-center">{sub.theoryMarks}</td>
                    <td className="border border-slate-200 p-2 text-center">{sub.practicalMarks}</td>
                    <td className="border border-slate-200 p-2 text-center font-bold">{sub.totalMarks}</td>
                    <td className="border border-slate-200 p-2 text-center">{sub.maxMarks}</td>
                    <td className="border border-slate-200 p-2 text-center font-bold text-blue-700">{sub.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary & Co-Scholastic */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 p-3 space-y-1.5 text-xs">
              <p className="font-bold uppercase text-slate-600">Part B: Co-Scholastic (360°)</p>
              <div className="flex justify-between"><span>Art &amp; Creativity</span><strong>{report.coScholastic.art}</strong></div>
              <div className="flex justify-between"><span>Sports &amp; Yoga</span><strong>{report.coScholastic.sports}</strong></div>
              <div className="flex justify-between"><span>Discipline &amp; Values</span><strong>{report.coScholastic.discipline}</strong></div>
            </div>

            <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 space-y-1.5 text-xs">
              <p className="font-bold uppercase text-blue-800 flex items-center gap-1">
                <Award className="h-3.5 w-3.5" /> Overall Result
              </p>
              <div className="flex justify-between">
                <span>Aggregate Score</span>
                <strong>{report.totalObtained} / {report.totalMax} ({report.percentage}%)</strong>
              </div>
              <div className="flex justify-between items-center">
                <span>CBSE Grade</span>
                <Badge variant="success">{report.overallGrade}</Badge>
              </div>
              <p className="text-slate-700 pt-1"><strong>Teacher Remark:</strong> {report.remarks}</p>
            </div>
          </div>

          <div className="flex justify-between pt-6 text-xs text-slate-500 border-t border-slate-200">
            <span>Class Teacher Signature</span>
            <span>Principal Signature</span>
            <span>Parent Signature</span>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
