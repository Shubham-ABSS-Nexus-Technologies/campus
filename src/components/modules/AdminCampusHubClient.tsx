"use client";

import React, { useState } from "react";
import { Calendar, Package, Globe, Plus, Sparkles } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface EventRow {
  id: string;
  title: string;
  eventDate: string;
  venue: string;
  category: string;
}

interface ClubRow {
  id: string;
  name: string;
  category: string;
  schedule: string;
}

interface InventoryRow {
  id: string;
  name: string;
  category: string;
  quantity: number;
  status: string;
}

export function AdminCampusHubClient({
  schoolName,
  schoolCity,
  portalUrl,
  initialTagline,
  initialAdmissionsOpen,
  initialEvents,
  initialClubs,
  initialInventory,
}: {
  schoolName: string;
  schoolCity: string;
  portalUrl: string;
  initialTagline: string;
  initialAdmissionsOpen: boolean;
  initialEvents: EventRow[];
  initialClubs: ClubRow[];
  initialInventory: InventoryRow[];
}) {
  const [activeTab, setActiveTab] = useState("events");
  const [events, setEvents] = useState(initialEvents);
  const [clubs, setClubs] = useState(initialClubs);
  const [inventory, setInventory] = useState(initialInventory);

  const [evTitle, setEvTitle] = useState("");
  const [evDate, setEvDate] = useState("");
  const [evVenue, setEvVenue] = useState("");
  const [evCategory, setEvCategory] = useState("EVENT");

  const [clubName, setClubName] = useState("");
  const [clubCat, setClubCat] = useState("Tech");
  const [clubSched, setClubSched] = useState("Fridays · 3:30 PM");

  const [invItem, setInvItem] = useState("");
  const [invCat, setInvCat] = useState("");
  const [invQty, setInvQty] = useState("10");

  const [cmsTagline, setCmsTagline] = useState(initialTagline);
  const [cmsAdmissionOpen, setCmsAdmissionOpen] = useState(initialAdmissionsOpen);
  const [cmsSaving, setCmsSaving] = useState(false);
  const [cmsSaved, setCmsSaved] = useState("");
  const [cmsError, setCmsError] = useState("");

  async function saveCmsSettings() {
    setCmsSaving(true);
    setCmsSaved("");
    setCmsError("");
    try {
      const res = await fetch("/api/school/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tagline: cmsTagline.trim(),
          admissionsOpen: cmsAdmissionOpen,
        }),
      });
      if (res.ok) {
        setCmsSaved("Website CMS settings saved to database.");
      } else {
        setCmsError("Failed to save CMS settings.");
      }
    } catch {
      setCmsError("Network error while saving CMS settings.");
    } finally {
      setCmsSaving(false);
    }
  }

  const tabs = [
    { id: "events", label: "Events & Holidays", badge: events.length || undefined },
    { id: "clubs", label: "Clubs & Societies", badge: clubs.length || undefined },
    { id: "inventory", label: "Inventory Tracker", badge: inventory.length || undefined },
    { id: "cms", label: "Website Content (CMS)" },
  ];

  async function addEvent(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/campus-hub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "event",
        title: evTitle,
        eventDate: evDate,
        venue: evVenue,
        category: evCategory,
      }),
    });
    const data = await res.json();
    if (res.ok && data.event) {
      setEvents((prev) => [
        {
          id: data.event.id,
          title: data.event.title,
          eventDate: data.event.eventDate,
          venue: data.event.venue,
          category: data.event.category,
        },
        ...prev,
      ]);
      setEvTitle("");
      setEvDate("");
      setEvVenue("");
    }
  }

  async function addClub(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/campus-hub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "club",
        name: clubName,
        category: clubCat,
        schedule: clubSched,
      }),
    });
    const data = await res.json();
    if (res.ok && data.club) {
      setClubs((prev) => [data.club, ...prev]);
      setClubName("");
    }
  }

  async function addInventory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/campus-hub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "inventory",
        name: invItem,
        category: invCat || "General",
        quantity: Number(invQty) || 0,
      }),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      setInventory((prev) => [data.item, ...prev]);
      setInvItem("");
      setInvCat("");
      setInvQty("10");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Events, Clubs, Inventory &amp; CMS</h1>
        <p className="text-sm text-slate-500">
          Manage campus events, student clubs, inventory stock, and public admission portal content.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "events" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-red-600" />
                Campus Events &amp; Holidays
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {events.length > 0 ? (
                events.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                    <div>
                      <p className="font-bold text-slate-900">{ev.title}</p>
                      <p className="text-xs text-slate-500">
                        {ev.category} · Venue: {ev.venue}
                      </p>
                    </div>
                    <Badge variant="outline">{new Date(ev.eventDate).toLocaleDateString("en-IN")}</Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No events scheduled yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-red-600" /> Add Event / Holiday
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={addEvent} className="space-y-3">
                <Select value={evCategory} onChange={(e) => setEvCategory(e.target.value)}>
                  <option value="EVENT">Campus Event</option>
                  <option value="PTM">PTM</option>
                  <option value="HOLIDAY">Academic Holiday</option>
                </Select>
                <Input required placeholder="Event Title" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} />
                <Input required type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} />
                <Input required placeholder="Venue / Hall" value={evVenue} onChange={(e) => setEvVenue(e.target.value)} />
                <Button type="submit" className="w-full">Save Event</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "clubs" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-red-600" />
                Student Clubs &amp; Societies
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {clubs.length > 0 ? (
                clubs.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                    <div>
                      <p className="font-bold text-slate-900">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.schedule}</p>
                    </div>
                    <Badge variant="outline">{c.category}</Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No clubs created yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Create Club</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={addClub} className="space-y-3">
                <Input required placeholder="Club Name" value={clubName} onChange={(e) => setClubName(e.target.value)} />
                <Input placeholder="Category (Tech, Cultural, Sports)" value={clubCat} onChange={(e) => setClubCat(e.target.value)} />
                <Input placeholder="Schedule" value={clubSched} onChange={(e) => setClubSched(e.target.value)} />
                <Button type="submit" className="w-full">Create Club</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "inventory" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5 text-red-600" />
                Campus Inventory &amp; Stock
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {inventory.length > 0 ? (
                inventory.map((row) => (
                  <div key={row.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{row.name}</p>
                      <p className="text-xs text-slate-500">{row.category}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{row.quantity} units</span>
                      <Badge variant={row.status === "LOW_STOCK" ? "danger" : "success"}>{row.status}</Badge>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No inventory items recorded yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Stock Item</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={addInventory} className="space-y-3">
                <Input required placeholder="Item Name" value={invItem} onChange={(e) => setInvItem(e.target.value)} />
                <Input placeholder="Category (IT, Lab, Sports)" value={invCat} onChange={(e) => setInvCat(e.target.value)} />
                <Input required type="number" min={1} value={invQty} onChange={(e) => setInvQty(e.target.value)} />
                <Button type="submit" className="w-full">Add Inventory</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "cms" && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-red-600" />
              Public Portal &amp; Admission Enquiry Content
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <p><strong>Institution:</strong> {schoolName} ({schoolCity})</p>
              <p><strong>Public Enquiry Link:</strong> <code>{portalUrl}/admission-enquiry</code></p>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Hero Tagline</label>
              <Input value={cmsTagline} onChange={(e) => setCmsTagline(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cmsAdmissionOpen}
                onChange={(e) => setCmsAdmissionOpen(e.target.checked)}
              />
              Display &ldquo;Admissions Open 2026–27&rdquo; Banner on Public Enquiry Page
            </label>
            <div className="flex items-center justify-between">
              {cmsSaved && <span className="text-xs font-medium text-emerald-700">{cmsSaved}</span>}
              {cmsError && <span className="text-xs font-medium text-red-600">{cmsError}</span>}
              <Button type="button" disabled={cmsSaving} onClick={saveCmsSettings} className="ml-auto">
                {cmsSaving ? "Saving..." : "Save Content"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
