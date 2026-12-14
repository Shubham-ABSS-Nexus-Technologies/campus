"use client";

import React, { useState } from "react";
import { BookOpen, Briefcase, CheckCircle2 } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export interface ElectiveCourseRow {
  id: string;
  code: string;
  title: string;
  credits: number;
  facultyName: string;
  seatLimit: number;
  enrolledCount: number;
  enrolled: boolean;
}

export interface PlacementDriveRow {
  id: string;
  companyName: string;
  roleTitle: string;
  packageText: string;
  eligibility: string;
  deadline: string;
  appliedStatus: string | null;
}

export function StudentCareerClient({
  hasCourseRegistration,
  hasPlacements,
  initialElectives,
  initialDrives,
}: {
  hasCourseRegistration: boolean;
  hasPlacements: boolean;
  initialElectives: ElectiveCourseRow[];
  initialDrives: PlacementDriveRow[];
}) {
  const defaultTab = hasCourseRegistration ? "courses" : "placements";
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [electives, setElectives] = useState(initialElectives);
  const [drives, setDrives] = useState(initialDrives);
  const [msg, setMsg] = useState("");

  const tabs = [
    ...(hasCourseRegistration ? [{ id: "courses", label: "Course Registration", badge: electives.length || undefined }] : []),
    ...(hasPlacements ? [{ id: "placements", label: "Placements & Internships", badge: drives.length || undefined }] : []),
  ];

  async function toggleElective(courseId: string) {
    setMsg("");
    const res = await fetch("/api/career", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "toggle_elective", courseId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error ?? "Failed to update enrollment.");
      return;
    }
    setElectives((prev) =>
      prev.map((c) =>
        c.id === courseId
          ? {
              ...c,
              enrolled: data.enrolled,
              enrolledCount: c.enrolledCount + (data.enrolled ? 1 : -1),
            }
          : c
      )
    );
  }

  async function applyDrive(driveId: string) {
    setMsg("");
    const res = await fetch("/api/career", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "apply_drive", driveId }),
    });
    if (res.ok) {
      setDrives((prev) =>
        prev.map((d) => (d.id === driveId ? { ...d, appliedStatus: "APPLIED" } : d))
      );
      setMsg("Application submitted to Placement Cell.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Courses &amp; Placements</h1>
        <p className="text-sm text-slate-500">
          Elective course registration and campus placement / internship drives.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {activeTab === "courses" && hasCourseRegistration && (
        <div className="space-y-3">
          {electives.length > 0 ? (
            electives.map((el) => {
              const seatsLeft = Math.max(0, el.seatLimit - el.enrolledCount);
              return (
                <Card key={el.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-red-600" />
                        <span className="text-sm font-bold text-slate-900">
                          {el.code} — {el.title}
                        </span>
                        <Badge variant="outline">{el.credits} Credits</Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {el.facultyName} · {seatsLeft}/{el.seatLimit} seats left
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={el.enrolled ? "secondary" : "default"}
                      disabled={!el.enrolled && seatsLeft === 0}
                      onClick={() => toggleElective(el.id)}
                    >
                      {el.enrolled ? "Registered ✓ (Drop)" : seatsLeft === 0 ? "Full" : "Select Elective"}
                    </Button>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No elective courses published for this semester yet.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === "placements" && hasPlacements && (
        <div className="space-y-3">
          {drives.length > 0 ? (
            drives.map((d) => (
              <Card key={d.id}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Briefcase className="h-4 w-4 text-red-600" />
                    {d.companyName} — {d.roleTitle}
                  </CardTitle>
                  <Badge variant="success">{d.packageText}</Badge>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-0">
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <p>Eligibility: {d.eligibility}</p>
                    <p className="text-slate-400">
                      Apply before: {new Date(d.deadline).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  {d.appliedStatus ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {d.appliedStatus}
                    </Badge>
                  ) : (
                    <Button size="sm" onClick={() => applyDrive(d.id)}>
                      Apply Now
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No active placement or internship drives posted yet.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
