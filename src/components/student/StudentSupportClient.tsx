"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, LifeBuoy, FileText, MessageSquare, Send, CheckCircle2 } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface TicketRow {
  id: string;
  subject: string;
  category: string;
  status: string;
  createdAt: string;
}

export function StudentSupportClient({
  isCollege,
  initialTab = "tickets",
  initialTickets,
}: {
  isCollege: boolean;
  initialTab?: string;
  initialTickets: TicketRow[];
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [tickets, setTickets] = useState(initialTickets);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("ACADEMIC");
  const [description, setDescription] = useState("");
  const [formType, setFormType] = useState("BONAFIDE");
  const [formNote, setFormNote] = useState("");
  const [surveyRating, setSurveyRating] = useState("5");
  const [surveyFeedback, setSurveyFeedback] = useState("");
  const [toast, setToast] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const tabs = [
    { id: "tickets", label: "Campus Help Center", badge: tickets.length || undefined },
    { id: "forms", label: "Student Forms" },
    { id: "feedback", label: "Feedback & Surveys" },
  ];

  async function submitTicketPayload(payload: { subject: string; category: string; description: string }, successMessage: string) {
    setToast("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/helpdesk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(typeof data.error === "string" ? data.error : "Failed to submit request. Please ensure subject and details are filled cleanly.");
        return false;
      }
      setTickets((prev) => [
        {
          id: data.ticket?.id ?? `tk-${Date.now()}`,
          subject: payload.subject,
          category: payload.category,
          status: "OPEN",
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setToast(successMessage);
      return true;
    } catch {
      setErrorMsg("Network error while submitting request.");
      return false;
    }
  }

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    const ok = await submitTicketPayload(
      { subject, category, description },
      "Support ticket created in Helpdesk."
    );
    if (ok) {
      setSubject("");
      setDescription("");
    }
  }

  async function submitFormRequest(e: React.FormEvent) {
    e.preventDefault();
    const ok = await submitTicketPayload(
      {
        subject: `[Document Request] ${formType.replace(/_/g, " ")}`,
        category: "DOCUMENT_REQUEST",
        description: formNote,
      },
      `${formType.replace(/_/g, " ")} request saved & routed to Admin Office.`
    );
    if (ok) {
      setFormNote("");
    }
  }

  async function submitSurvey(e: React.FormEvent) {
    e.preventDefault();
    const ok = await submitTicketPayload(
      {
        subject: `[Campus Feedback] Rating ${surveyRating}/5`,
        category: "FEEDBACK",
        description: surveyFeedback,
      },
      "Thank you! Your feedback has been saved to Campus Helpdesk."
    );
    if (ok) {
      setSurveyFeedback("");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Help Center &amp; Feedback</h1>
        <p className="text-sm text-slate-500">
          Raise support tickets, request Bonafide / TC / ID reissue forms, and share campus feedback.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {errorMsg}
        </div>
      )}

      {activeTab === "tickets" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LifeBuoy className="h-5 w-5 text-red-600" />
                My Support Tickets
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {tickets.length > 0 ? (
                tickets.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{t.subject}</p>
                      <p className="text-xs text-slate-500">
                        {t.category} · {new Date(t.createdAt).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <Badge variant={t.status === "RESOLVED" ? "success" : "warning"}>{t.status}</Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No support tickets raised yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Raise New Ticket</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={createTicket} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Category</label>
                  <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="ACADEMIC">Academic / Timetable</option>
                    <option value="FEES">Fees / Accounts</option>
                    <option value="IT">Portal / IT Support</option>
                    {isCollege && <option value="HOSTEL">Hostel / Mess</option>}
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Subject</label>
                  <Input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Brief issue summary" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Details</label>
                  <Input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your request..." />
                </div>
                <Button type="submit" className="w-full"><Send className="h-4 w-4" /> Submit Ticket</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "forms" && (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-red-600" />
              Request Official Student Forms
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitFormRequest} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Document Type</label>
                <Select value={formType} onChange={(e) => setFormType(e.target.value)}>
                  <option value="BONAFIDE">Bonafide Certificate</option>
                  <option value="TC">{isCollege ? "Migration / Transfer Certificate" : "Transfer Certificate (TC)"}</option>
                  <option value="ID_REISSUE">ID Card Reissue Request</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Purpose / Remarks</label>
                <Input required value={formNote} onChange={(e) => setFormNote(e.target.value)} placeholder="Passport, scholarship, bank account..." />
              </div>
              <Button type="submit" className="w-full">Submit Request</Button>
            </form>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <Link href="/student/certificates" className="text-xs font-semibold text-red-600 hover:underline">
                View &amp; Print Already Issued Certificates →
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === "feedback" && (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-red-600" />
              Campus Feedback &amp; Surveys
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitSurvey} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Overall Campus Experience (1–5)</label>
                <Select value={surveyRating} onChange={(e) => setSurveyRating(e.target.value)}>
                  <option value="5">5 — Excellent</option>
                  <option value="4">4 — Good</option>
                  <option value="3">3 — Average</option>
                  <option value="2">2 — Needs Improvement</option>
                  <option value="1">1 — Poor</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Suggestions</label>
                <Input required value={surveyFeedback} onChange={(e) => setSurveyFeedback(e.target.value)} placeholder="Share your feedback..." />
              </div>
              <Button type="submit" className="w-full">Submit Feedback</Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
