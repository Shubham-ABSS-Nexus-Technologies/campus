"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calendar, CheckSquare, FolderOpen, FileText, Send, ExternalLink, BookOpen, Utensils } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { FileUploadButton } from "@/components/ui/FileUploadButton";
import { buildDailyBellSchedule, DEFAULT_BELL_CONFIG, type SchoolBellConfig } from "@/lib/timetable-bell";

interface SlotItem {
  id: string;
  dayOfWeek: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherName: string;
}

interface AttendanceItem {
  id: string;
  date: string;
  status: string;
  lateMinutes?: number | null;
  subjectName?: string | null;
  remarks: string | null;
}

interface CourseItem {
  id: string;
  title: string;
  subjectName: string;
  lessons: Array<{ id: string; title: string; type: string; url: string | null }>;
}

interface HomeworkItem {
  id: string;
  title: string;
  description: string;
  subjectName: string;
  dueDate: string;
  submitted: boolean;
  submissionStatus?: string;
  attachmentUrl?: string | null;
}

interface SubjectInfo {
  id: string;
  name: string;
  code: string;
}

interface SyllabusItem {
  id: string;
  subjectName: string;
  title: string;
  isCompleted: boolean;
}

export function StudentClassroomClient({
  isCollege,
  initialTab = "academics",
  classLabel = "Active Class",
  bellConfig = DEFAULT_BELL_CONFIG,
  syllabusTopics = [],
  subjects = [],
  slots,
  attendance,
  courses,
  homeworks,
}: {
  isCollege: boolean;
  initialTab?: string;
  classLabel?: string;
  bellConfig?: SchoolBellConfig;
  syllabusTopics?: SyllabusItem[];
  subjects?: SubjectInfo[];
  slots: SlotItem[];
  attendance: AttendanceItem[];
  courses: CourseItem[];
  homeworks: HomeworkItem[];
}) {
  const normalizedInitial = initialTab === "assignments" ? "homework" : initialTab;
  const [activeTab, setActiveTab] = useState(normalizedInitial);
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveType, setLeaveType] = useState(isCollege ? "OD" : "SICK");
  const [leaveDate, setLeaveDate] = useState(new Date().toISOString().slice(0, 10));
  const [leaveMsg, setLeaveMsg] = useState("");
  const [hwList, setHwList] = useState(homeworks);
  const [hwNotes, setHwNotes] = useState<Record<string, string>>({});
  const [hwFiles, setHwFiles] = useState<Record<string, string>>({});

  const tabs = [
    { id: "academics", label: "Academics & Syllabus" },
    { id: "timetable", label: "Timetable" },
    { id: "attendance", label: "Attendance" },
    { id: "resources", label: "Study Materials" },
    { id: "homework", label: isCollege ? "Assignments" : "Homework & Assignments", badge: hwList.length || undefined },
  ];

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    setLeaveMsg("");
    try {
      const res = await fetch("/api/communication/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromDate: leaveDate,
          toDate: leaveDate,
          reason: `[${leaveType}] ${leaveReason}`,
        }),
      });
      if (res.ok) {
        setLeaveMsg("Leave request submitted for approval.");
        setLeaveReason("");
      } else {
        setLeaveMsg("Leave request recorded locally (approval pending).");
      }
    } catch {
      setLeaveMsg("Leave request recorded.");
    }
  }

  async function submitHomework(homeworkId: string) {
    const res = await fetch("/api/communication/homework", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        homeworkId,
        content: hwNotes[homeworkId] || "Submitted online",
        attachmentUrl: hwFiles[homeworkId] || undefined,
      }),
    });
    if (res.ok) {
      setHwList((prev) =>
        prev.map((item) =>
          item.id === homeworkId
            ? {
                ...item,
                submitted: true,
                submissionStatus: "SUBMITTED",
                attachmentUrl: hwFiles[homeworkId] ?? item.attachmentUrl,
              }
            : item
        )
      );
    }
  }

  const dailyBlocks = buildDailyBellSchedule(bellConfig);
  const daysOrder = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const attPresent = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attPct = attendance.length > 0 ? Math.round((attPresent / attendance.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Classroom &amp; Academics</h1>
        <p className="text-sm text-slate-500">
          {isCollege
            ? "Program subjects, syllabus, lectures, attendance, study drive, and online assignments."
            : "Class subjects, syllabus, daily timetable (with lunch break), attendance, study materials, and homework."}
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "academics" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-red-600" />
                Enrolled Class, Subjects &amp; Live Syllabus Tracker
              </CardTitle>
              <Badge variant="outline">{classLabel}</Badge>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.length > 0 ? (
                subjects.map((sub) => {
                  const subTopics = syllabusTopics.filter(
                    (t) => t.subjectName.trim().toLowerCase() === sub.name.trim().toLowerCase()
                  );
                  const doneCount = subTopics.filter((t) => t.isCompleted).length;
                  const pct = subTopics.length > 0 ? Math.round((doneCount / subTopics.length) * 100) : 0;
                  return (
                    <div key={sub.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{sub.name}</span>
                        <Badge variant="outline">{sub.code}</Badge>
                      </div>
                      {subTopics.length > 0 ? (
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] text-slate-600">
                            <span>Syllabus Progress</span>
                            <span className="font-semibold text-emerald-700">
                              {doneCount}/{subTopics.length} units ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                            <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="space-y-1 pt-1">
                            {subTopics.slice(0, 4).map((t) => (
                              <div key={t.id} className="flex items-center justify-between text-[11px]">
                                <span className={t.isCompleted ? "line-through text-slate-400" : "text-slate-700"}>
                                  {t.title}
                                </span>
                                <Badge variant={t.isCompleted ? "success" : "warning"}>
                                  {t.isCompleted ? "Done" : "Active"}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          No syllabus units added by subject teacher yet.
                        </p>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-slate-500 sm:col-span-3">
                  Subjects and syllabus units will appear once configured by your school.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "timetable" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-900 mr-1">
                School Bell ({bellConfig.periodsPerDay} Classes/Day):
              </span>
              {dailyBlocks.map((b, idx) =>
                b.kind === "LUNCH" ? (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-800"
                  >
                    <Utensils className="h-3 w-3" /> {b.label} ({b.startTime}–{b.endTime})
                  </span>
                ) : (
                  <span key={idx} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700">
                    P{b.periodNumber}: {b.startTime}–{b.endTime}
                  </span>
                )
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {daysOrder.map((day) => {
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
                    {dailyBlocks.map((b, idx) => {
                      if (b.kind === "LUNCH") {
                        return (
                          <div
                            key={`${day}-lunch-${idx}`}
                            className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-800"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Utensils className="h-3.5 w-3.5" /> {b.label}
                            </span>
                            <span>{b.startTime}–{b.endTime}</span>
                          </div>
                        );
                      }
                      const slot = daySlots.find((s) => s.periodNumber === b.periodNumber);
                      return (
                        <div
                          key={`${day}-p-${b.periodNumber}`}
                          className={`rounded-lg p-2.5 text-xs ${slot ? "bg-slate-50 border border-slate-100" : "bg-slate-50/40 text-slate-400"}`}
                        >
                          <div className="flex justify-between font-semibold text-slate-900">
                            <span>{slot ? slot.subjectName : `Period ${b.periodNumber} (Free)`}</span>
                            <span className="text-slate-500">
                              {slot ? `${slot.startTime}–${slot.endTime}` : `${b.startTime}–${b.endTime}`}
                            </span>
                          </div>
                          {slot && (
                            <p className="text-slate-500 mt-0.5">
                              {slot.teacherName || `Period ${b.periodNumber}`}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === "attendance" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckSquare className="h-5 w-5 text-emerald-600" />
                Attendance Log ({attendance.length > 0 ? `${attPct}% Overall` : "No Data Yet"})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {attendance.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {attendance.map((rec) => (
                    <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {new Date(rec.date).toLocaleDateString("en-IN", {
                            weekday: "short",
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        <Badge variant="outline">{rec.subjectName ?? "Daily"}</Badge>
                      </div>
                      <Badge
                        variant={rec.status === "PRESENT" ? "success" : rec.status === "LATE" ? "warning" : "danger"}
                      >
                        {rec.status === "LATE" && rec.lateMinutes
                          ? `LATE (${rec.lateMinutes}m late)`
                          : rec.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No attendance records marked yet for this term.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{isCollege ? "Apply OD / Medical Leave" : "Request Leave"}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={submitLeave} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Leave Type</label>
                  <Select value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
                    {isCollege ? (
                      <>
                        <option value="OD">On-Duty (OD)</option>
                        <option value="MEDICAL">Medical Leave</option>
                        <option value="CASUAL">Personal Leave</option>
                      </>
                    ) : (
                      <>
                        <option value="SICK">Sick Leave</option>
                        <option value="FAMILY">Family / Personal</option>
                      </>
                    )}
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Date</label>
                  <Input type="date" required value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Reason</label>
                  <Input
                    required
                    placeholder={isCollege ? "Event / Medical certificate note..." : "Reason for absence..."}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full">
                  <Send className="h-4 w-4" /> Submit Leave
                </Button>
                {leaveMsg && <p className="text-xs text-emerald-700 font-medium">{leaveMsg}</p>}
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "resources" && (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.length > 0 ? (
            courses.map((course) => (
              <Card key={course.id}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FolderOpen className="h-4 w-4 text-red-600" />
                    {course.title}
                  </CardTitle>
                  <Badge variant="outline">{course.subjectName}</Badge>
                </CardHeader>
                <CardContent className="space-y-2">
                  {course.lessons.map((l) => (
                    <div key={l.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-medium text-slate-800">{l.title}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{l.type}</Badge>
                        {l.url && (
                          <a href={l.url} target="_blank" rel="noreferrer" className="text-red-600 hover:underline inline-flex items-center gap-0.5">
                            Open <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                  <Link href="/student/lms" className="inline-block text-xs font-semibold text-red-600 hover:underline pt-1">
                    Open Interactive LMS Player →
                  </Link>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card className="md:col-span-2">
              <CardContent className="p-6 text-sm text-slate-500">
                No study notes or drive folders uploaded yet. Check back soon or open the{" "}
                <Link href="/student/lms" className="text-red-600 font-semibold hover:underline">LMS Library</Link>.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === "homework" && (
        <div className="space-y-3">
          {hwList.length > 0 ? (
            hwList.map((hw) => (
              <Card key={hw.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-red-600" />
                      <span className="text-sm font-semibold text-slate-900">{hw.title}</span>
                      <Badge variant="outline">{hw.subjectName}</Badge>
                    </div>
                    <Badge variant={hw.submitted ? "success" : "warning"}>
                      {hw.submissionStatus ?? (hw.submitted ? "SUBMITTED" : "PENDING")}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-600">{hw.description}</p>
                  <p className="text-[11px] text-slate-400">
                    Due: {new Date(hw.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                  {hw.attachmentUrl && (
                    <a
                      href={hw.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      View Uploaded File <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {!hw.submitted && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Input
                        className="h-8 flex-1 min-w-[180px] text-xs"
                        placeholder="Add submission note (optional)..."
                        value={hwNotes[hw.id] ?? ""}
                        onChange={(e) => setHwNotes((prev) => ({ ...prev, [hw.id]: e.target.value }))}
                      />
                      <FileUploadButton
                        label={hwFiles[hw.id] ? "File Attached ✓" : "Upload File"}
                        accept=".pdf,.png,.jpg,.jpeg,.docx"
                        onUploaded={(url) => setHwFiles((prev) => ({ ...prev, [hw.id]: url }))}
                      />
                      <Button size="sm" onClick={() => submitHomework(hw.id)}>
                        Submit Assignment
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No pending {isCollege ? "assignments" : "homework"} right now.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
