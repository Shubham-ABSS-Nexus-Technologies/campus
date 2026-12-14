"use client";

import React, { useState } from "react";
import { Calendar, Users, Sparkles } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export function StudentCalendarClient({
  isCollege,
  hasClubs,
  initialTab = "calendar",
}: {
  isCollege: boolean;
  hasClubs: boolean;
  initialTab?: string;
}) {
  const safeInitial = initialTab === "clubs" && !hasClubs ? "calendar" : initialTab;
  const [activeTab, setActiveTab] = useState(safeInitial);
  const [joinedClubs, setJoinedClubs] = useState<string[]>(["Robotics & AI Club"]);

  const tabs = [
    { id: "calendar", label: "Academic Calendar & Holidays" },
    { id: "events", label: isCollege ? "Campus Events" : "PTM / Events" },
    ...(hasClubs ? [{ id: "clubs", label: "Clubs & Societies" }] : []),
  ];

  const holidays = [
    { date: "26 Jan", title: "Republic Day", type: "National Holiday" },
    { date: "14 Mar", title: "Holi Break", type: "Festival Holiday" },
    { date: "10 Apr", title: isCollege ? "End-Sem Practicals Begin" : "Annual Sports Day", type: "Academic" },
    { date: "15 Aug", title: "Independence Day", type: "National Holiday" },
  ];

  const events = isCollege
    ? [
        { date: "22 Feb", title: "Annual TechFest Hackathon 2027", venue: "Main Auditorium" },
        { date: "05 Mar", title: "Industry Alumni Career Talk", venue: "Seminar Hall B" },
      ]
    : [
        { date: "21 Feb", title: "Parent-Teacher Meeting (PTM)", venue: "Respective Classrooms" },
        { date: "08 Mar", title: "Inter-House Science Exhibition", venue: "School Ground" },
      ];

  const clubs = [
    { name: "Robotics & AI Club", category: "Tech", schedule: "Every Wednesday · 3:30 PM" },
    { name: "Literary & Debate Society", category: "Cultural", schedule: "Every Friday · 2:30 PM" },
    { name: "Eco & Sustainability Club", category: "Social", schedule: "Alternate Saturdays" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Calendar &amp; Events</h1>
        <p className="text-sm text-slate-500">
          Academic holidays, {isCollege ? "campus fests" : "PTM schedules"}, and student clubs.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "calendar" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-red-600" />
              Academic Calendar &amp; Holidays (2026–27)
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {holidays.map((h) => (
              <div key={h.title} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{h.title}</p>
                  <p className="text-xs text-slate-500">{h.type}</p>
                </div>
                <Badge variant="outline">{h.date}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === "events" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-red-600" />
              {isCollege ? "Upcoming Campus Events & Seminars" : "PTM & School Events"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {events.map((ev) => (
              <div key={ev.title} className="flex items-center justify-between rounded-lg border border-slate-100 p-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{ev.title}</p>
                  <p className="text-xs text-slate-500">Venue: {ev.venue}</p>
                </div>
                <Badge variant="default">{ev.date}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === "clubs" && hasClubs && (
        <div className="grid gap-4 md:grid-cols-3">
          {clubs.map((club) => {
            const joined = joinedClubs.includes(club.name);
            return (
              <Card key={club.name}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Sparkles className="h-4 w-4 text-red-600" />
                    {club.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Badge variant="outline">{club.category}</Badge>
                  <p className="text-xs text-slate-500">{club.schedule}</p>
                  <Button
                    size="sm"
                    variant={joined ? "secondary" : "default"}
                    className="w-full"
                    onClick={() =>
                      setJoinedClubs((prev) =>
                        joined ? prev.filter((c) => c !== club.name) : [...prev, club.name]
                      )
                    }
                  >
                    {joined ? "Joined ✓" : "Join Club"}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
