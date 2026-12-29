"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calendar, Users, CheckSquare, ChevronDown, ChevronUp, Plus, Coffee, ExternalLink } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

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

export interface SyllabusTopicRow {
  id: string;
  sectionId: string;
  subjectName: string;
  title: string;
  isCompleted: boolean;
}

export function TeacherClassesClient({
  isCollege,
  lunchConfig = { lunchAfterPeriod: 4, lunchDurationMinutes: 45 },
  slots,
  batches,
  initialTopics,
}: {
  isCollege: boolean;
  lunchConfig?: { lunchAfterPeriod: number; lunchDurationMinutes: number };
  slots: TeacherSlotRow[];
  batches: AssignedBatch[];
  initialTopics: SyllabusTopicRow[];
}) {
  const [activeTab, setActiveTab] = useState("timetable");
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(batches[0]?.sectionId ?? null);
  const [syllabusTopics, setSyllabusTopics] = useState<SyllabusTopicRow[]>(initialTopics);
  const [topicSectionId, setTopicSectionId] = useState(batches[0]?.sectionId ?? "");
  const [newTopicTitle, setNewTopicTitle] = useState("");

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
          Weekly teaching schedule (with {lunchConfig.lunchDurationMinutes}m lunch break after Period {lunchConfig.lunchAfterPeriod}), student rosters, and syllabus tracker.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "timetable" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {days.map((day) => {
            const daySlots = slots
              .filter((s) => s.dayOfWeek === day)
              .sort((a, b) => a.periodNumber - b.periodNumber);
            const hasBeforeLunch = daySlots.some((s) => s.periodNumber <= lunchConfig.lunchAfterPeriod);
            const hasAfterLunch = daySlots.some((s) => s.periodNumber > lunchConfig.lunchAfterPeriod);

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
                    daySlots.map((s, idx) => {
                      const prev = daySlots[idx - 1];
                      const showLunchBefore =
                        lunchConfig.lunchDurationMinutes > 0 &&
                        hasBeforeLunch &&
                        hasAfterLunch &&
                        s.periodNumber > lunchConfig.lunchAfterPeriod &&
                        (!prev || prev.periodNumber <= lunchConfig.lunchAfterPeriod);

                      return (
                        <React.Fragment key={s.id}>
                          {showLunchBefore && (
                            <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
                              <span className="inline-flex items-center gap-1.5">
                                <Coffee className="h-3.5 w-3.5" /> Lunch Break
                              </span>
                              <span>{lunchConfig.lunchDurationMinutes} mins</span>
                            </div>
                          )}
                          <div className="rounded-lg bg-slate-50 p-2.5 text-xs">
                            <div className="flex justify-between font-semibold text-slate-900">
                              <span>P{s.periodNumber} · {s.subjectName}</span>
                              <span className="text-slate-500">{s.startTime}–{s.endTime}</span>
                            </div>
                            <p className="text-slate-500 mt-0.5">
                              {s.sectionLabel} · {s.room ?? `Period ${s.periodNumber}`}
                            </p>
                          </div>
                        </React.Fragment>
                      );
                    })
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
                                <tr key={st.id} className="hover:bg-slate-50/60">
                                  <td className="py-2 pr-4 font-mono text-xs">{st.rollNumber}</td>
                                  <td className="py-2 pr-4">
                                    <Link
                                      href={`/teacher/students/${st.id}`}
                                      className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-red-700"
                                    >
                                      {st.name}
                                      <ExternalLink className="h-3 w-3 text-slate-400" />
                                    </Link>
                                  </td>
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
          <CardHeader className="flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-red-600" />
              Syllabus Completion Tracker
            </CardTitle>
            <Badge variant="outline">
              {syllabusTopics.filter((t) => t.isCompleted).length} / {syllabusTopics.length} Topics Completed
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const chosenBatch = batches.find((b) => b.sectionId === topicSectionId) ?? batches[0];
                if (!chosenBatch || !newTopicTitle.trim()) return;
                const res = await fetch("/api/teacher/syllabus", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    sectionId: chosenBatch.sectionId,
                    subjectName: chosenBatch.subjectName,
                    title: newTopicTitle,
                  }),
                });
                const data = await res.json();
                if (res.ok && data.topic) {
                  setSyllabusTopics((prev) => [...prev, data.topic]);
                  setNewTopicTitle("");
                }
              }}
              className="flex flex-wrap gap-2"
            >
              {batches.length > 0 && (
                <Select
                  value={topicSectionId}
                  onChange={(e) => setTopicSectionId(e.target.value)}
                  className="w-full sm:w-56"
                >
                  {batches.map((b) => (
                    <option key={b.sectionId} value={b.sectionId}>
                      {b.label} ({b.subjectName})
                    </option>
                  ))}
                </Select>
              )}
              <Input
                required
                className="flex-1 min-w-[200px]"
                placeholder="Add new syllabus topic / unit..."
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
              />
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" /> Add Topic
              </Button>
            </form>

            {syllabusTopics.length > 0 ? (
              <div className="space-y-2.5">
                {syllabusTopics.map((topic) => (
                  <label
                    key={topic.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-red-600"
                        checked={topic.isCompleted}
                        onChange={async () => {
                          const next = !topic.isCompleted;
                          setSyllabusTopics((prev) =>
                            prev.map((item) =>
                              item.id === topic.id ? { ...item, isCompleted: next } : item
                            )
                          );
                          await fetch("/api/teacher/syllabus", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: topic.id, isCompleted: next }),
                          });
                        }}
                      />
                      <div>
                        <p className={`text-sm font-semibold ${topic.isCompleted ? "line-through text-slate-400" : "text-slate-900"}`}>
                          {topic.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {topic.subjectName} · {batches.find((b) => b.sectionId === topic.sectionId)?.label ?? "Class"}
                        </p>
                      </div>
                    </div>
                    <Badge variant={topic.isCompleted ? "success" : "warning"}>
                      {topic.isCompleted ? "Completed" : "In Progress"}
                    </Badge>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No syllabus topics added yet. Add your first unit above.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
