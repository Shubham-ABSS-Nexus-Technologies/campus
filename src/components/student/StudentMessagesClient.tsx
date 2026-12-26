"use client";

import React, { useState } from "react";
import { Megaphone, MessageSquare, Send } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface NoticeRow {
  id: string;
  title: string;
  content: string;
  publishedAt: string;
}

interface TeacherMessageRow {
  id: string;
  subject: string;
  description: string;
  status: string;
  counterpart?: string;
  createdAt: string;
}

export function StudentMessagesClient({
  isCollege,
  initialTab = "messages",
  teachers,
  initialMessages,
  notices,
}: {
  isCollege: boolean;
  initialTab?: string;
  teachers: Array<{ id: string; name: string }>;
  initialMessages: TeacherMessageRow[];
  notices: NoticeRow[];
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [messages, setMessages] = useState(initialMessages);
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [toast, setToast] = useState("");

  const tabs = [
    { id: "messages", label: "Teacher Communication", badge: messages.length || undefined },
    { id: "alerts", label: "Notifications & Alerts", badge: notices.length || undefined },
  ];

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    setToast("");
    if (!teacherId) {
      setToast("No active teacher available to receive messages.");
      return;
    }
    const teacherName = teachers.find((t) => t.id === teacherId)?.name ?? "Teacher";
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipientId: teacherId,
        subject,
        body,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMessages((prev) => [
        {
          id: data.message?.id ?? `msg-${Date.now()}`,
          subject,
          description: body,
          status: "SENT",
          counterpart: `To: ${teacherName}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setSubject("");
      setBody("");
      setToast(`Direct message sent to ${teacherName}.`);
    } else {
      setToast(data.error ?? "Failed to send message.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Messages &amp; Notifications</h1>
        <p className="text-sm text-slate-500">
          {isCollege
            ? "Communicate with faculty and view campus circulars & alerts."
            : "Direct teacher communication and school alerts & announcements."}
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      {activeTab === "messages" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-red-600" />
                My Messages to Teachers
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {messages.length > 0 ? (
                messages.map((m) => (
                  <div key={m.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-slate-900">{m.subject}</p>
                      <div className="flex items-center gap-1.5">
                        {m.counterpart && <Badge variant="outline">{m.counterpart}</Badge>}
                        <Badge variant={m.status === "READ" || m.status === "SENT" ? "success" : "warning"}>{m.status}</Badge>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{m.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {new Date(m.createdAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No messages sent to teachers yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Message a Teacher</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={sendMessage} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Select Teacher</label>
                  <Select value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                    {teachers.length > 0 ? (
                      teachers.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))
                    ) : (
                      <option value="">Class Teacher</option>
                    )}
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Subject</label>
                  <Input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Doubt / Assignment query" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Message</label>
                  <Input required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your message..." />
                </div>
                <Button type="submit" className="w-full"><Send className="h-4 w-4" /> Send Message</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "alerts" && (
        <div className="space-y-3">
          {notices.length > 0 ? (
            notices.map((n) => (
              <Card key={n.id}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Megaphone className="h-4 w-4 text-red-600" />
                    {n.title}
                  </CardTitle>
                  <Badge variant="outline">
                    {new Date(n.publishedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </Badge>
                </CardHeader>
                <CardContent className="pt-0 text-sm text-slate-600">
                  {n.content}
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No announcements or alerts posted yet.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
