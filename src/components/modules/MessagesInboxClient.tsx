"use client";

import React, { useState } from "react";
import { Mail, Send } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface MessageRow {
  id: string;
  senderName: string;
  recipientName: string;
  subject: string;
  body: string;
  isRead: boolean;
  isIncoming: boolean;
  createdAt: string;
}

export function MessagesInboxClient({
  recipients,
  initialMessages,
}: {
  recipients: Array<{ id: string; name: string; role: string }>;
  initialMessages: MessageRow[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [recipientId, setRecipientId] = useState(recipients[0]?.id ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId, subject, body }),
      });
      if (res.ok) window.location.reload();
    } finally {
      setSending(false);
    }
  }

  async function markRead(id: string) {
    const res = await fetch("/api/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, isRead: true } : m)));
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Compose Direct Message</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={sendMessage} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Select value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
                {recipients.map((r) => (
                  <option key={r.id} value={r.id}>{r.name} ({r.role})</option>
                ))}
              </Select>
              <Input placeholder="Subject" required value={subject} onChange={(e) => setSubject(e.target.value)} />
            </div>
            <textarea
              required
              rows={3}
              placeholder="Write your message..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-slate-200 p-3 text-sm"
            />
            <Button type="submit" disabled={sending || !recipientId}>
              <Send className="h-4 w-4" /> {sending ? "Sending..." : "Send Message"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Mail className="h-5 w-5 text-red-600" /> Inbox &amp; Sent ({messages.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {messages.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No messages yet.</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="py-3 space-y-1 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">{m.subject}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant={m.isIncoming ? "outline" : "success"}>{m.isIncoming ? `From: ${m.senderName}` : `To: ${m.recipientName}`}</Badge>
                    {m.isIncoming && !m.isRead && (
                      <Button size="sm" variant="outline" onClick={() => markRead(m.id)}>Mark Read</Button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-600">{m.body}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
