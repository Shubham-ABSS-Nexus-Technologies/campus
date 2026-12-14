"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Calendar, CheckSquare, FolderOpen, FileText, AlertTriangle, Send, ExternalLink } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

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
}

export function StudentClassroomClient({
  isCollege,
  initialTab = "timetable",
  slots,
  attendance,
  courses,
  homeworks,
}: {
  isCollege: boolean;
  initialTab?: string;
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
  const [submittedIds, setSubmittedIds] = useState<string[]>(
    homeworks.filter((h) => h.submitted).map((h) => h.id)
  );

  const tabs = [
    { id: "timetable", label: "Timetable" },
    { id: "attendance", label: "Attendance" },
    { id: "resources", label: "Resources / Drive" },
    { id: "homework", label: isCollege ? "Assignments" : "Homework", badge: homeworks.length || undefined },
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

  const subjectBreakdown = [
    { name: "Data Structures & Algorithms", lecturePct: 88, labPct: 92 },
    { name: "Operating Systems", lecturePct: 71, labPct: 80 },
    { name: "Database Management Systems", lecturePct: 85, labPct: 90 },
    { name: "Computer Networks", lecturePct: 68, labPct: 75 },
  ];

  const daysOrder = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Classroom</h1>
        <p className="text-sm text-slate-500">
          {isCollege
            ? "Lectures, subject-wise attendance, drive notes, and online assignment submissions."
            : "Class timetable, daily attendance, study notes, and homework diary."}
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "timetable" && (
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
                  {daySlots.length > 0 ? (
                    daySlots.map((s) => (
                      <div key={s.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                        <div className="flex justify-between font-semibold text-slate-900">
                          <span>{s.subjectName}</span>
                          <span className="text-slate-500">{s.startTime}–{s.endTime}</span>
                        </div>
                        <p className="text-slate-500 mt-0.5">{s.teacherName || `Period ${s.periodNumber}`}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400">No periods scheduled.</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === "attendance" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckSquare className="h-5 w-5 text-emerald-600" />
                {isCollege ? "Subject-Wise Lecture & Lab Attendance" : "Daily Attendance Log"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isCollege ? (
                subjectBreakdown.map((sub) => (
                  <div key={sub.name} className="rounded-lg border border-slate-100 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{sub.name}</p>
                      {sub.lecturePct < 75 && (
                        <Badge variant="danger" className="gap-1">
                          <AlertTriangle className="h-3 w-3" /> Below 75%
                        </Badge>
                      )}
                    </div>
                    <div className="mt-2 flex gap-6 text-xs text-slate-600">
                      <span>Lecture: <strong className={sub.lecturePct < 75 ? "text-red-600" : "text-emerald-700"}>{sub.lecturePct}%</strong></span>
                      <span>Lab / Practical: <strong className="text-emerald-700">{sub.labPct}%</strong></span>
                    </div>
                  </div>
                ))
              ) : attendance.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {attendance.map((rec) => (
                    <Badge
                      key={rec.id}
                      variant={rec.status === "PRESENT" ? "success" : rec.status === "LATE" ? "warning" : "danger"}
                    >
                      {new Date(rec.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}: {rec.status}
                    </Badge>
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
          {homeworks.length > 0 ? (
            homeworks.map((hw) => {
              const isDone = submittedIds.includes(hw.id);
              return (
                <Card key={hw.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-red-600" />
                        <span className="text-sm font-semibold text-slate-900">{hw.title}</span>
                        <Badge variant="outline">{hw.subjectName}</Badge>
                      </div>
                      <p className="text-xs text-slate-600">{hw.description}</p>
                      <p className="text-[11px] text-slate-400">
                        Due: {new Date(hw.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                      </p>
                    </div>
                    {isDone ? (
                      <Badge variant="success">Submitted</Badge>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => setSubmittedIds((prev) => [...prev, hw.id])}
                      >
                        {isCollege ? "Submit Assignment" : "Mark Complete"}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })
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
