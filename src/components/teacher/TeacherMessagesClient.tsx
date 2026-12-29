"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Megaphone, MessageSquare, Send } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { showTopToast } from "@/lib/toast";

interface NoticeRow {
  id: string;
  title: string;
  content: string;
  audience: string[];
  targetSectionLabel: string | null;
  publishedAt: string;
}

interface InboxMessageRow {
  id: string;
  senderLabel: string;
  subject: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export function TeacherMessagesClient({
  sections = [],
  initialNotices,
  inboxMessages = [],
}: {
  sections?: Array<{ id: string; label: string }>;
  initialNotices: NoticeRow[];
  inboxMessages?: InboxMessageRow[];
}) {
  const [notices, setNotices] = useState(initialNotices);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [audienceMode, setAudienceMode] = useState<"BOTH" | "STUDENT" | "PARENT">("BOTH");
  const [targetSectionId, setTargetSectionId] = useState("");

  async function publishNotice(e: React.FormEvent) {
    e.preventDefault();
    const targetRoles =
      audienceMode === "BOTH"
        ? ["STUDENT", "PARENT"]
        : [audienceMode];
    const res = await fetch("/api/communication/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        content,
        targetRoles,
        targetSectionId: targetSectionId || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const secLabel = sections.find((s) => s.id === targetSectionId)?.label ?? null;
      setNotices((prev) => [
        {
          id: data.notice?.id ?? `nt-${Date.now()}`,
          title,
          content,
          audience: targetRoles,
          targetSectionLabel: secLabel,
          publishedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setTitle("");
      setContent("");
      showTopToast("success", "Announcement published.");
    } else {
      showTopToast("error", "Failed to publish announcement.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Messages &amp; Announcements</h1>
        <p className="text-sm text-slate-500">
          Target announcements by class section and audience (Students, Parents, or Both) and view parent/student inbox messages.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-red-600" />
              Recent Circulars &amp; Announcements
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {notices.length > 0 ? (
              notices.map((n) => (
                <div key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{n.title}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline">
                        {n.targetSectionLabel ?? "All Assigned Classes"}
                      </Badge>
                      <Badge variant="default">
                        {n.audience.join(" & ")}
                      </Badge>
                      <Badge variant="outline">
                        {new Date(n.publishedAt).toLocaleDateString("en-IN")}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.content}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No announcements posted yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Post Announcement</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={publishNotice} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Target Class / Section</label>
                <Select
                  value={targetSectionId}
                  onChange={(e) => setTargetSectionId(e.target.value)}
                >
                  <option value="">All Classes (General)</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Audience</label>
                <Select
                  value={audienceMode}
                  onChange={(e) => setAudienceMode(e.target.value as "BOTH" | "STUDENT" | "PARENT")}
                >
                  <option value="BOTH">Students &amp; Parents</option>
                  <option value="STUDENT">Students Only</option>
                  <option value="PARENT">Parents Only</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Title</label>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Assignment / Class update" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Message</label>
                <Input required value={content} onChange={(e) => setContent(e.target.value)} placeholder="Write announcement..." />
              </div>
              <Button type="submit" className="w-full"><Send className="h-4 w-4" /> Publish</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-red-600" />
            Student &amp; Parent Direct Inbox ({inboxMessages.length})
          </CardTitle>
          <Link href="/messages" className="text-xs font-semibold text-red-600 hover:underline">
            Open Full Reply Inbox →
          </Link>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {inboxMessages.length > 0 ? (
            inboxMessages.map((m) => (
              <div key={m.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-slate-900">{m.subject}</p>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline">{m.senderLabel}</Badge>
                    {!m.isRead && <Badge variant="warning">NEW</Badge>}
                  </div>
                </div>
                <p className="text-xs text-slate-600 mt-1">{m.body}</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {new Date(m.createdAt).toLocaleDateString("en-IN")}
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">No direct messages received from students or parents yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
