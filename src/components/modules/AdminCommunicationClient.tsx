"use client";

import React, { useState } from "react";
import { Megaphone, Send, Mail, MessageSquare, Bell } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface NoticeRow {
  id: string;
  title: string;
  content: string;
  targetRoles: string[];
  publishedAt: string;
}

export function AdminCommunicationClient({
  whatsappEnabled,
  initialNotices,
}: {
  whatsappEnabled: boolean;
  initialNotices: NoticeRow[];
}) {
  const [notices, setNotices] = useState(initialNotices);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [audience, setAudience] = useState("ALL");
  const [msg, setMsg] = useState("");

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const targetRoles =
      audience === "ALL"
        ? ["STUDENT", "PARENT", "TEACHER"]
        : [audience];
    const res = await fetch("/api/communication/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content, targetRoles }),
    });
    if (res.ok) {
      setNotices((prev) => [
        {
          id: `nt-${Date.now()}`,
          title,
          content,
          targetRoles,
          publishedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setTitle("");
      setContent("");
      setMsg("Broadcast announcement published.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Communication &amp; Broadcast Hub</h1>
        <p className="text-sm text-slate-500">
          Publish school circulars, emergency alerts, and monitor Email / WhatsApp / Push channels.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">WhatsApp Cloud API</p>
              <p className="text-sm font-bold text-slate-900 mt-1">
                {whatsappEnabled ? "Enabled" : "Mock / Console Mode"}
              </p>
            </div>
            <MessageSquare className="h-6 w-6 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Transactional Email</p>
              <p className="text-sm font-bold text-slate-900 mt-1">Resend Ready</p>
            </div>
            <Mail className="h-6 w-6 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Mobile Push Alerts</p>
              <p className="text-sm font-bold text-slate-900 mt-1">Expo FCM Active</p>
            </div>
            <Bell className="h-6 w-6 text-red-600" />
          </CardContent>
        </Card>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-red-600" />
              Published Circulars &amp; Notices
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {notices.length > 0 ? (
              notices.map((n) => (
                <div key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{n.title}</p>
                    <div className="flex gap-1.5">
                      {n.targetRoles.map((r) => (
                        <Badge key={r} variant="outline">{r}</Badge>
                      ))}
                      <Badge variant="default">{new Date(n.publishedAt).toLocaleDateString("en-IN")}</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5">{n.content}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No broadcasts published yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">New Broadcast / Circular</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={publish} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Target Audience</label>
                <Select value={audience} onChange={(e) => setAudience(e.target.value)}>
                  <option value="ALL">All (Students, Parents &amp; Faculty)</option>
                  <option value="PARENT">Parents Only</option>
                  <option value="STUDENT">Students Only</option>
                  <option value="TEACHER">Faculty / Staff Only</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Headline / Subject</label>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Holiday / Exam / Emergency Notice" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Message</label>
                <Input required value={content} onChange={(e) => setContent(e.target.value)} placeholder="Full circular details..." />
              </div>
              <Button type="submit" className="w-full"><Send className="h-4 w-4" /> Publish Circular</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
