"use client";

import React, { useState } from "react";
import { Calendar, Package, Globe, Plus } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

export function AdminCampusHubClient({
  schoolName,
  schoolCity,
  portalUrl,
}: {
  schoolName: string;
  schoolCity: string;
  portalUrl: string;
}) {
  const [activeTab, setActiveTab] = useState("events");
  const [events, setEvents] = useState([
    { id: "e1", title: "Annual Science & Tech Exhibition", date: "2027-03-08", venue: "Main Ground" },
    { id: "e2", title: "Parent-Teacher Meeting (PTM)", date: "2027-02-21", venue: "Classrooms" },
  ]);
  const [evTitle, setEvTitle] = useState("");
  const [evDate, setEvDate] = useState("");
  const [evVenue, setEvVenue] = useState("");

  const [inventory, setInventory] = useState([
    { id: "i1", item: "Smart Classroom Projectors", category: "IT & AV", qty: 24, status: "IN_STOCK" },
    { id: "i2", item: "Chemistry Lab Beakers (500ml)", category: "Lab Supplies", qty: 120, status: "IN_STOCK" },
    { id: "i3", item: "Exam Answer Booklets (Bundle)", category: "Stationery", qty: 8, status: "LOW_STOCK" },
  ]);
  const [invItem, setInvItem] = useState("");
  const [invCat, setInvCat] = useState("");
  const [invQty, setInvQty] = useState("10");

  const [cmsTagline, setCmsTagline] = useState("Empowering Future Leaders with Holistic Education");
  const [cmsAdmissionOpen, setCmsAdmissionOpen] = useState(true);
  const [cmsSaved, setCmsSaved] = useState("");

  const tabs = [
    { id: "events", label: "Events Manager", badge: events.length },
    { id: "inventory", label: "Inventory Tracker", badge: inventory.length },
    { id: "cms", label: "Website Content (CMS)" },
  ];

  function addEvent(e: React.FormEvent) {
    e.preventDefault();
    setEvents((prev) => [{ id: `e-${Date.now()}`, title: evTitle, date: evDate, venue: evVenue }, ...prev]);
    setEvTitle("");
    setEvDate("");
    setEvVenue("");
  }

  function addInventory(e: React.FormEvent) {
    e.preventDefault();
    const qty = Number(invQty) || 0;
    setInventory((prev) => [
      { id: `i-${Date.now()}`, item: invItem, category: invCat || "General", qty, status: qty < 10 ? "LOW_STOCK" : "IN_STOCK" },
      ...prev,
    ]);
    setInvItem("");
    setInvCat("");
    setInvQty("10");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Events, Inventory &amp; Website CMS</h1>
        <p className="text-sm text-slate-500">
          Manage campus events, school/college asset inventory, and public admission portal content.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "events" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-red-600" />
                Campus Events Calendar
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {events.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                  <div>
                    <p className="font-bold text-slate-900">{ev.title}</p>
                    <p className="text-xs text-slate-500">Venue: {ev.venue}</p>
                  </div>
                  <Badge variant="outline">{ev.date}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-red-600" /> Add Event
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={addEvent} className="space-y-3">
                <Input required placeholder="Event Title" value={evTitle} onChange={(e) => setEvTitle(e.target.value)} />
                <Input required type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} />
                <Input required placeholder="Venue / Hall" value={evVenue} onChange={(e) => setEvVenue(e.target.value)} />
                <Button type="submit" className="w-full">Schedule Event</Button>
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
              {inventory.map((row) => (
                <div key={row.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{row.item}</p>
                    <p className="text-xs text-slate-500">{row.category}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{row.qty} units</span>
                    <Badge variant={row.status === "LOW_STOCK" ? "danger" : "success"}>{row.status}</Badge>
                  </div>
                </div>
              ))}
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
              <Button type="button" onClick={() => setCmsSaved("Website CMS settings saved.")}>
                Save Content
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
