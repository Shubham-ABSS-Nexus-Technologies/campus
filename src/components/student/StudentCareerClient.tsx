"use client";

import React, { useState } from "react";
import { BookOpen, Briefcase, CheckCircle2 } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export function StudentCareerClient({
  hasCourseRegistration,
  hasPlacements,
}: {
  hasCourseRegistration: boolean;
  hasPlacements: boolean;
}) {
  const defaultTab = hasCourseRegistration ? "courses" : "placements";
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [selectedElectives, setSelectedElectives] = useState<string[]>(["CS401 - Cloud Computing"]);
  const [appliedDrives, setAppliedDrives] = useState<string[]>([]);

  const tabs = [
    ...(hasCourseRegistration ? [{ id: "courses", label: "Course Registration" }] : []),
    ...(hasPlacements ? [{ id: "placements", label: "Placements & Internships" }] : []),
  ];

  const electives = [
    { code: "CS401 - Cloud Computing", credits: 4, faculty: "Prof. S. Nair", seats: "18/60 left" },
    { code: "CS404 - Machine Learning", credits: 4, faculty: "Dr. R. Verma", seats: "9/60 left" },
    { code: "HS302 - Engineering Economics", credits: 3, faculty: "Dr. A. Sen", seats: "24/60 left" },
  ];

  const drives = [
    { company: "Razorpay", role: "SDE Intern (6 Months)", package: "₹45,000 / mo", eligibility: "CGPA >= 7.5 · No Active Backlogs", deadline: "25 Feb" },
    { company: "TCS Digital", role: "Systems Engineer", package: "₹7.2 LPA", eligibility: "CGPA >= 7.0 · All Branches", deadline: "02 Mar" },
    { company: "Zoho Corp", role: "Software Developer", package: "₹8.4 LPA", eligibility: "CGPA >= 7.0 · CS/IT", deadline: "10 Mar" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Courses &amp; Placements</h1>
        <p className="text-sm text-slate-500">
          Elective course registration and campus placement / internship drives.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "courses" && hasCourseRegistration && (
        <div className="space-y-3">
          {electives.map((el) => {
            const registered = selectedElectives.includes(el.code);
            return (
              <Card key={el.code}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-red-600" />
                      <span className="text-sm font-bold text-slate-900">{el.code}</span>
                      <Badge variant="outline">{el.credits} Credits</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {el.faculty} · {el.seats}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={registered ? "secondary" : "default"}
                    onClick={() =>
                      setSelectedElectives((prev) =>
                        registered ? prev.filter((c) => c !== el.code) : [...prev, el.code]
                      )
                    }
                  >
                    {registered ? "Registered ✓" : "Select Elective"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activeTab === "placements" && hasPlacements && (
        <div className="space-y-3">
          {drives.map((d) => {
            const applied = appliedDrives.includes(d.company);
            return (
              <Card key={d.company}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Briefcase className="h-4 w-4 text-red-600" />
                    {d.company} — {d.role}
                  </CardTitle>
                  <Badge variant="success">{d.package}</Badge>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-0">
                  <div className="text-xs text-slate-600 space-y-0.5">
                    <p>Eligibility: {d.eligibility}</p>
                    <p className="text-slate-400">Apply before: {d.deadline}</p>
                  </div>
                  {applied ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Applied
                    </Badge>
                  ) : (
                    <Button size="sm" onClick={() => setAppliedDrives((prev) => [...prev, d.company])}>
                      Apply Now
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
