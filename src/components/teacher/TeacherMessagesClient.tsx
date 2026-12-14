"use client";

import React, { useState } from "react";
import { Megaphone, Send } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

interface NoticeRow {
  id: string;
  title: string;
  content: string;
  publishedAt: string;
}

export function TeacherMessagesClient({
  initialNotices,
}: {
  initialNotices: NoticeRow[];
}) {
  const [notices, setNotices] = useState(initialNotices);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [msg, setMsg] = useState("");

  async function publishNotice(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/communication/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content, targetRoles: ["STUDENT", "PARENT"] }),
    });
    if (res.ok) {
      setNotices((prev) => [
        { id: `nt-${Date.now()}`, title, content, publishedAt: new Date().toISOString() },
        ...prev,
      ]);
      setTitle("");
      setContent("");
      setMsg("Announcement published to students & parents.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Messages &amp; Announcements</h1>
        <p className="text-sm text-slate-500">
          Post announcements to your classes and view campus-wide notices.
        </p>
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
              Recent Circulars &amp; Announcements
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {notices.length > 0 ? (
              notices.map((n) => (
                <div key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">{n.title}</p>
                    <Badge variant="outline">{new Date(n.publishedAt).toLocaleDateString("en-IN")}</Badge>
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
    </div>
  );
}
