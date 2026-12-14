"use client";

import React, { useState } from "react";
import { Calendar, Users, Sparkles } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export interface CalendarEventRow {
  id: string;
  title: string;
  eventDate: string;
  venue: string;
  category: string;
}

export interface StudentClubRow {
  id: string;
  name: string;
  category: string;
  schedule: string;
  joined: boolean;
}

export function StudentCalendarClient({
  isCollege,
  hasClubs,
  initialTab = "calendar",
  events = [],
  initialClubs = [],
  canJoinClubs = false,
}: {
  isCollege: boolean;
  hasClubs: boolean;
  initialTab?: string;
  events?: CalendarEventRow[];
  initialClubs?: StudentClubRow[];
  canJoinClubs?: boolean;
}) {
  const safeInitial = initialTab === "clubs" && !hasClubs ? "calendar" : initialTab;
  const [activeTab, setActiveTab] = useState(safeInitial);
  const [clubs, setClubs] = useState(initialClubs);

  const tabs = [
    { id: "calendar", label: "Academic Calendar & Holidays" },
    { id: "events", label: isCollege ? "Campus Events" : "PTM / Events" },
    ...(hasClubs ? [{ id: "clubs", label: "Clubs & Societies", badge: clubs.length || undefined }] : []),
  ];

  const holidays = events.filter((e) => e.category === "HOLIDAY");
  const campusEvents = events.filter((e) => e.category !== "HOLIDAY");

  async function toggleClub(clubId: string) {
    const res = await fetch("/api/campus-hub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "toggle_club", clubId }),
    });
    const data = await res.json();
    if (res.ok) {
      setClubs((prev) =>
        prev.map((c) => (c.id === clubId ? { ...c, joined: Boolean(data.joined) } : c))
      );
    }
  }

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
            {holidays.length > 0 ? (
              holidays.map((h) => (
                <div key={h.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{h.title}</p>
                    <p className="text-xs text-slate-500">{h.venue}</p>
                  </div>
                  <Badge variant="outline">{new Date(h.eventDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 sm:col-span-2">
                No holidays published yet. Admin can add holidays from Events, Clubs &amp; Inventory.
              </p>
            )}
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
            {campusEvents.length > 0 ? (
              campusEvents.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{ev.title}</p>
                    <p className="text-xs text-slate-500">{ev.category} · Venue: {ev.venue}</p>
                  </div>
                  <Badge variant="default">{new Date(ev.eventDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No upcoming events scheduled yet.</p>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "clubs" && hasClubs && (
        <div className="grid gap-4 md:grid-cols-3">
          {clubs.length > 0 ? (
            clubs.map((club) => (
              <Card key={club.id}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Sparkles className="h-4 w-4 text-red-600" />
                    {club.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Badge variant="outline">{club.category}</Badge>
                  <p className="text-xs text-slate-500">{club.schedule}</p>
                  {canJoinClubs && (
                    <Button
                      size="sm"
                      variant={club.joined ? "secondary" : "default"}
                      className="w-full"
                      onClick={() => toggleClub(club.id)}
                    >
                      {club.joined ? "Joined ✓ (Leave)" : "Join Club"}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <Card className="md:col-span-3">
              <CardContent className="p-6 text-sm text-slate-500">
                No student clubs created yet.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
