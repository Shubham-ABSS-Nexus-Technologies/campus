"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Select } from "@/components/ui/primitives";

export interface ExamMarkAnalyticsRow {
  id: string;
  termName: string;
  subjectName: string;
  marksObtained: number;
  maxMarks: number;
  grade: string | null;
}

export function AcademicPerformanceCharts({
  isCollege,
  marks,
}: {
  isCollege: boolean;
  marks: ExamMarkAnalyticsRow[];
}) {
  const terms = useMemo(
    () => Array.from(new Set(marks.map((m) => m.termName))),
    [marks]
  );
  const [selectedTerm, setSelectedTerm] = useState<string>(terms[0] ?? "");
  const [hoveredSubject, setHoveredSubject] = useState<string | null>(null);
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);

  const activeTerm = selectedTerm || terms[0] || "";
  const termMarks = useMemo(
    () => marks.filter((m) => m.termName === activeTerm),
    [marks, activeTerm]
  );

  // Term-by-term progression for line chart
  const trendPoints = useMemo(() => {
    return terms.map((term) => {
      const rows = marks.filter((m) => m.termName === term);
      const obtained = rows.reduce((s, r) => s + r.marksObtained, 0);
      const max = rows.reduce((s, r) => s + r.maxMarks, 0);
      const pct = max > 0 ? Math.round((obtained / max) * 100) : 0;
      const sgpa = Number((pct / 9.5).toFixed(2));
      return {
        term,
        pct,
        sgpa,
        value: isCollege ? sgpa : pct,
        label: isCollege ? `${sgpa} SGPA` : `${pct}%`,
      };
    });
  }, [terms, marks, isCollege]);

  if (marks.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-red-600" />
            Academic Performance Analytics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            No graded exams yet. Subject-wise bar charts and term progression trends will appear once your marks are published.
          </p>
        </CardContent>
      </Card>
    );
  }

  // SVG line chart coordinates
  const svgW = 460;
  const svgH = 180;
  const padX = 40;
  const padY = 24;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;
  const maxVal = isCollege ? 10 : 100;

  const coords = trendPoints.map((pt, idx) => {
    const x =
      trendPoints.length === 1
        ? padX + plotW / 2
        : padX + (idx / (trendPoints.length - 1)) * plotW;
    const y = padY + plotH - (Math.min(maxVal, pt.value) / maxVal) * plotH;
    return { ...pt, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* 1. Subject-wise Marks Bar Chart */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-5 w-5 text-red-600" />
            Subject-wise Marks
          </CardTitle>
          {terms.length > 1 && (
            <Select
              value={activeTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              className="w-44 h-8 text-xs"
            >
              {terms.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {termMarks.map((m) => {
            const pct = m.maxMarks > 0 ? Math.round((m.marksObtained / m.maxMarks) * 100) : 0;
            const barColor =
              pct >= 75 ? "bg-emerald-500" : pct >= 50 ? "bg-amber-500" : "bg-red-500";
            const isHovered = hoveredSubject === m.id;
            return (
              <div
                key={m.id}
                onMouseEnter={() => setHoveredSubject(m.id)}
                onMouseLeave={() => setHoveredSubject(null)}
                className="relative space-y-1 rounded-md p-1.5 transition-colors hover:bg-slate-50"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{m.subjectName}</span>
                  <span className="font-medium text-slate-600">
                    {m.marksObtained} / {m.maxMarks} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
                {isHovered && (
                  <div className="text-[11px] font-medium text-slate-600">
                    Score: {m.marksObtained}/{m.maxMarks} · Grade: {m.grade ?? "N/A"}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* 2. Term / Semester Trend Line Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-5 w-5 text-red-600" />
            {isCollege ? "Semester SGPA Progression" : "Term-by-Term Percentage Trend"}
          </CardTitle>
          <Badge variant="outline">{trendPoints.length} Term(s)</Badge>
        </CardHeader>
        <CardContent>
          <div className="relative w-full overflow-x-auto">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-48 overflow-visible">
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padY + plotH - ratio * plotH;
                const tickLabel = isCollege
                  ? (ratio * 10).toFixed(1)
                  : `${Math.round(ratio * 100)}%`;
                return (
                  <g key={ratio}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={svgW - padX}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padX - 6}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px]"
                    >
                      {tickLabel}
                    </text>
                  </g>
                );
              })}

              {/* Trend polyline */}
              {coords.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polylinePoints}
                />
              )}

              {/* Data points */}
              {coords.map((c, idx) => {
                const active = hoveredTrendIdx === idx;
                return (
                  <g
                    key={c.term}
                    onMouseEnter={() => setHoveredTrendIdx(idx)}
                    onMouseLeave={() => setHoveredTrendIdx(null)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={active ? 6 : 4.5}
                      fill="#dc2626"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={c.x}
                      y={svgH - 4}
                      textAnchor="middle"
                      className="fill-slate-500 text-[10px] font-medium"
                    >
                      {c.term.length > 12 ? `${c.term.slice(0, 12)}…` : c.term}
                    </text>
                    {active && (
                      <g>
                        <rect
                          x={c.x - 36}
                          y={c.y - 30}
                          width="72"
                          height="22"
                          rx="4"
                          fill="#0f172a"
                        />
                        <text
                          x={c.x}
                          y={c.y - 16}
                          textAnchor="middle"
                          className="fill-white text-[10px] font-semibold"
                        >
                          {c.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
