"use client";

import React, { useState } from "react";
import { Award, Download } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";
import { NepReportCardModal, ReportCardData } from "@/components/pdf/NepReportCardModal";

export function ResultsViewerClient({ reports }: { reports: ReportCardData[] }) {
  const [selected, setSelected] = useState<ReportCardData | null>(null);

  return (
    <div className="space-y-4">
      {reports.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-slate-500">
            No published exam results available yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {reports.map((rep, idx) => (
            <Card key={idx}>
              <CardHeader>
                <div>
                  <CardTitle>{rep.studentName}</CardTitle>
                  <p className="text-xs text-slate-500">
                    {rep.termName} ({rep.academicYear}) · {rep.className}
                  </p>
                </div>
                <Badge variant="success">
                  <Award className="mr-1 h-3 w-3" /> {rep.overallGrade} ({rep.percentage}%)
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-xs text-slate-600 space-y-1">
                  {rep.subjects.map((s, i) => (
                    <div key={i} className="flex justify-between border-b border-slate-100 pb-1">
                      <span>{s.subjectName}</span>
                      <span className="font-semibold">
                        {s.totalMarks}/{s.maxMarks} ({s.grade})
                      </span>
                    </div>
                  ))}
                </div>
                <Button size="sm" onClick={() => setSelected(rep)}>
                  <Download className="h-4 w-4" /> View / Print NEP 2020 Report Card PDF
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {selected && <NepReportCardModal report={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
