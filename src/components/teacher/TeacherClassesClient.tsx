"use client";

import React, { useState } from "react";
import { Calendar, Users, CheckSquare, ChevronDown, ChevronUp } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

interface TeacherSlotRow {
  id: string;
  dayOfWeek: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  sectionLabel: string;
  room: string | null;
}

interface BatchStudent {
  id: string;
  name: string;
  rollNumber: number;
  admissionNumber: string;
  attendancePct: number;
  contact: string;
}

interface AssignedBatch {
  sectionId: string;
  label: string;
  subjectName: string;
  students: BatchStudent[];
}

export function TeacherClassesClient({
  isCollege,
  slots,
  batches,
}: {
  isCollege: boolean;
  slots: TeacherSlotRow[];
  batches: AssignedBatch[];
}) {
  const [activeTab, setActiveTab] = useState("timetable");
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(batches[0]?.sectionId ?? null);
  const [syllabusTopics, setSyllabusTopics] = useState([
    { id: "t1", subject: batches[0]?.subjectName || "Mathematics", topic: "Unit 1: Core Foundations & Theory", done: true },
    { id: "t2", subject: batches[0]?.subjectName || "Mathematics", topic: "Unit 2: Problem Solving & Applications", done: true },
    { id: "t3", subject: batches[0]?.subjectName || "Mathematics", topic: "Unit 3: Lab / Case Study Practice", done: false },
    { id: "t4", subject: batches[0]?.subjectName || "Mathematics", topic: "Unit 4: Revision & Assessment Prep", done: false },
  ]);

  const tabs = [
    { id: "timetable", label: "Timetable" },
    { id: "batches", label: isCollege ? "Assigned Batches" : "Assigned Classes", badge: batches.length || undefined },
    { id: "syllabus", label: "Syllabus Tracker" },
  ];

  const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isCollege ? "My Courses & Timetable" : "My Classes & Timetable"}
        </h1>
        <p className="text-sm text-slate-500">
          Weekly teaching schedule, student rosters, and syllabus completion tracker.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "timetable" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {days.map((day) => {
            const daySlots = slots.filter((s) => s.dayOfWeek === day);
            return (
              <Card key={day}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-red-600" />
                    {day}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {daySlots.length > 0 ? (
                    daySlots.map((s) => (
                      <div key={s.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                        <div className="flex justify-between font-semibold text-slate-900">
                          <span>{s.subjectName}</span>
                          <span className="text-slate-500">{s.startTime}–{s.endTime}</span>
                        </div>
                        <p className="text-slate-500 mt-0.5">
                          {s.sectionLabel} · {s.room ?? `Period ${s.periodNumber}`}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">Free day / no slots.</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === "batches" && (
        <div className="space-y-4">
          {batches.length > 0 ? (
            batches.map((b) => {
              const isOpen = expandedBatchId === b.sectionId;
              return (
                <Card key={b.sectionId}>
                  <CardHeader
                    className="cursor-pointer hover:bg-slate-50/70"
                    onClick={() => setExpandedBatchId(isOpen ? null : b.sectionId)}
                  >
                    <div>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Users className="h-4 w-4 text-red-600" />
                        {b.label} — {b.subjectName}
                      </CardTitle>
                      <p className="text-xs text-slate-500 mt-0.5">{b.students.length} students enrolled</p>
                    </div>
                    {isOpen ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
                  </CardHeader>
                  {isOpen && (
                    <CardContent className="pt-0">
                      {b.students.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                              <tr>
                                <th className="py-2 pr-4">Roll #</th>
                                <th className="py-2 pr-4">Student Name</th>
                                <th className="py-2 pr-4">Admission / Reg</th>
                                <th className="py-2 pr-4">Attendance</th>
                                <th className="py-2">Contact</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {b.students.map((st) => (
                                <tr key={st.id}>
                                  <td className="py-2 pr-4 font-mono text-xs">{st.rollNumber}</td>
                                  <td className="py-2 pr-4 font-semibold text-slate-900">{st.name}</td>
                                  <td className="py-2 pr-4 text-xs text-slate-500">{st.admissionNumber}</td>
                                  <td className="py-2 pr-4">
                                    <Badge variant={st.attendancePct < 75 ? "danger" : "success"}>
                                      {st.attendancePct}%
                                    </Badge>
                                  </td>
                                  <td className="py-2 text-xs text-slate-600">{st.contact}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-500">No students enrolled in this batch yet.</p>
                      )}
                    </CardContent>
                  )}
                </Card>
              );
            })
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No classes or timetable batches assigned yet. Ask your Admin to assign sections or timetable slots.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === "syllabus" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-red-600" />
              Syllabus Completion Tracker
            </CardTitle>
            <Badge variant="outline">
              {syllabusTopics.filter((t) => t.done).length} / {syllabusTopics.length} Topics Completed
            </Badge>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {syllabusTopics.map((topic) => (
              <label
                key={topic.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-red-600"
                    checked={topic.done}
                    onChange={() =>
                      setSyllabusTopics((prev) =>
                        prev.map((item) => (item.id === topic.id ? { ...item, done: !item.done } : item))
                      )
                    }
                  />
                  <div>
                    <p className={`text-sm font-semibold ${topic.done ? "line-through text-slate-400" : "text-slate-900"}`}>
                      {topic.topic}
                    </p>
                    <p className="text-xs text-slate-500">{topic.subject}</p>
                  </div>
                </div>
                <Badge variant={topic.done ? "success" : "warning"}>{topic.done ? "Completed" : "In Progress"}</Badge>
              </label>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
