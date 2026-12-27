"use client";

import React, { useEffect, useState } from "react";
import {
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from "@/components/ui/primitives";
import { getAppDomain } from "@/lib/host";

interface LeadRow {
  id: string;
  schoolName: string;
  contactName: string;
  designation: string;
  phone: string;
  email: string;
  city: string;
  board: string;
  studentCount: number;
  status: string;
  notes: string;
  createdAt: string;
}

interface ProvisionedCredentials {
  schoolName: string;
  slug: string;
  portalUrl: string;
  email: string;
  tempPassword: string;
  phone: string;
  contactName: string;
  emailSent: boolean;
}

interface JobRow {
  id: string;
  title: string;
  org: string;
  location: string;
  jobType: string;
  summary: string;
  isActive: boolean;
}

function suggestSlug(schoolName: string) {
  const base =
    schoolName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 22) || "school";
  return `${base}-${Math.random().toString(36).substring(2, 5)}`;
}

export function SuperAdminLeadsClient({
  initialLeads,
  initialJobs = [],
}: {
  initialLeads: LeadRow[];
  initialJobs?: JobRow[];
}) {
  const [leads, setLeads] = useState(initialLeads);
  const [jobs, setJobs] = useState<JobRow[]>(initialJobs);
  const [jobForm, setJobForm] = useState({
    title: "",
    org: "CampusCore Engineering",
    location: "Bengaluru / Remote",
    jobType: "Full-Time",
    summary: "",
  });
  const [savingJob, setSavingJob] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<"" | "LIVE_DEMO" | "FREE_DEMO">("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    setLeads(initialLeads);
  }, [initialLeads]);

  async function refreshLeads() {
    setRefreshing(true);
    setErrMsg("");
    try {
      const res = await fetch("/api/leads", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.leads)) {
        setLeads(
          data.leads.map((l: LeadRow) => ({
            ...l,
            notes: l.notes ?? "",
            createdAt: new Date(l.createdAt).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }),
          }))
        );
      } else {
        setErrMsg(data.error ?? "Unable to refresh leads.");
      }
    } catch {
      setErrMsg("Network error while refreshing leads.");
    } finally {
      setRefreshing(false);
    }
  }

  // Conversion review modal state
  const [convertingLead, setConvertingLead] = useState<LeadRow | null>(null);
  const [convertSlug, setConvertSlug] = useState("");
  const [convertEmail, setConvertEmail] = useState("");
  const [convertInstType, setConvertInstType] = useState<"SCHOOL" | "COLLEGE">("SCHOOL");
  const [submittingConvert, setSubmittingConvert] = useState(false);

  // Result credentials banner
  const [provisioned, setProvisioned] = useState<ProvisionedCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  const appDomain = getAppDomain();
  const displayDomain = appDomain === "localhost" ? "campuscore.website" : appDomain;

  const isLiveDemoLead = (l: LeadRow) =>
    l.designation === "Live Sandbox Visitor" ||
    l.email.endsWith("@demo-visitor.campuscore.website");

  const filtered = leads.filter((l) => {
    const matchSource =
      !sourceFilter ||
      (sourceFilter === "LIVE_DEMO" ? isLiveDemoLead(l) : !isLiveDemoLead(l));
    const matchStatus = !statusFilter || l.status === statusFilter;
    const matchSearch =
      !search ||
      `${l.schoolName} ${l.contactName} ${l.phone} ${l.city} ${l.email}`
        .toLowerCase()
        .includes(search.toLowerCase());
    return matchSource && matchStatus && matchSearch;
  });

  async function updateLead(id: string, status: string, notes?: string) {
    setErrMsg("");
    const res = await fetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, notes }),
    });
    if (res.ok) {
      setLeads((prev) =>
        prev.map((l) => (l.id === id ? { ...l, status, ...(notes !== undefined ? { notes } : {}) } : l))
      );
      setMsg("Lead status updated.");
    }
  }

  function openConvertModal(lead: LeadRow) {
    setErrMsg("");
    setMsg("");
    setConvertingLead(lead);
    setConvertSlug(suggestSlug(lead.schoolName));
    setConvertEmail(lead.email);
    setConvertInstType(
      /college|institute|university|academy/i.test(lead.schoolName) ? "COLLEGE" : "SCHOOL"
    );
  }

  async function confirmConvert(e: React.FormEvent) {
    e.preventDefault();
    if (!convertingLead) return;
    setErrMsg("");
    setMsg("");
    setSubmittingConvert(true);

    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: convertingLead.id,
          action: "CONVERT",
          customSlug: convertSlug,
          adminEmail: convertEmail,
          institutionType: convertInstType,
        }),
      });
      const data = await res.json();
      if (res.ok && data.school && data.credentials) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === convertingLead.id
              ? {
                  ...l,
                  status: "CONVERTED",
                  email: data.credentials.email,
                  notes: l.notes
                    ? `${l.notes} | Portal: ${data.credentials.portalUrl}`
                    : `Portal: ${data.credentials.portalUrl}`,
                }
              : l
          )
        );
        setProvisioned({
          ...data.credentials,
          emailSent: Boolean(data.emailSent),
        });
        setConvertingLead(null);
      } else {
        setErrMsg(data.error ?? "Conversion failed");
      }
    } catch {
      setErrMsg("Network error while converting lead.");
    } finally {
      setSubmittingConvert(false);
    }
  }

  function copyCredentials() {
    if (!provisioned) return;
    const text = `CampusCore School Portal Ready!\nSchool: ${provisioned.schoolName}\nLogin URL: ${provisioned.portalUrl}\nAdmin Email: ${provisioned.email}\nTemporary Password: ${provisioned.tempPassword}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function getWhatsAppShareUrl(creds: ProvisionedCredentials) {
    const cleanPhone = creds.phone.replace(/\D/g, "");
    const targetPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = encodeURIComponent(
      `Hello ${creds.contactName},\n\nYour CampusCore ERP trial portal for *${creds.schoolName}* is now live!\n\n🔗 Login URL: ${creds.portalUrl}\n👤 Admin Email (ID): ${creds.email}\n🔑 Temporary Password: ${creds.tempPassword}\n\nPlease sign in and change your password anytime from Settings.`
    );
    return `https://wa.me/${targetPhone}?text=${text}`;
  }

  async function addJobPosting(e: React.FormEvent) {
    e.preventDefault();
    setSavingJob(true);
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(jobForm),
      });
      const data = await res.json();
      if (res.ok && data.job) {
        setJobs((prev) => [data.job, ...prev]);
        setJobForm({
          title: "",
          org: "CampusCore Engineering",
          location: "Bengaluru / Remote",
          jobType: "Full-Time",
          summary: "",
        });
        setMsg(`Published job "${data.job.title}" to jobs.campuscore.website.`);
      }
    } finally {
      setSavingJob(false);
    }
  }

  async function toggleJobActive(job: JobRow) {
    const res = await fetch("/api/jobs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: job.id, isActive: !job.isActive }),
    });
    const data = await res.json();
    if (res.ok && data.job) {
      setJobs((prev) => prev.map((j) => (j.id === job.id ? data.job : j)));
    }
  }

  async function deleteJobPosting(id: string) {
    const res = await fetch(`/api/jobs?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setJobs((prev) => prev.filter((j) => j.id !== id));
    }
  }

  return (
    <div className="space-y-4">
      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}
      {errMsg && !convertingLead && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-xs font-medium text-red-700">
          {errMsg}
        </div>
      )}

      {/* Provisioned Credentials Card */}
      {provisioned && (
        <Card className="border-emerald-300 bg-emerald-50/70">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-emerald-950">
                  Tenant Provisioned: {provisioned.schoolName}
                </h3>
                <p className="text-xs text-emerald-800 mt-0.5">
                  {provisioned.emailSent
                    ? `Welcome email with login credentials was sent to ${provisioned.email}.`
                    : provisioned.email.endsWith("@lead.campuscore.website")
                    ? "Placeholder email used — share these credentials directly via WhatsApp or Copy below."
                    : "Email delivery skipped (Resend API key unset) — copy or send these credentials on WhatsApp."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProvisioned(null)}
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                aria-label="Close credentials"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 rounded-xl bg-white border border-emerald-200 p-4 text-xs">
              <div>
                <p className="text-slate-500">Portal Login URL</p>
                <a
                  href={provisioned.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-semibold text-red-700 hover:underline break-all inline-flex items-center gap-1 mt-0.5"
                >
                  {provisioned.portalUrl} <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
              <div>
                <p className="text-slate-500">School Admin ID (Email)</p>
                <p className="font-mono font-semibold text-slate-900 break-all mt-0.5">
                  {provisioned.email}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Temporary Password</p>
                <p className="font-mono font-bold text-emerald-700 text-sm mt-0.5">
                  {provisioned.tempPassword}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={copyCredentials}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied!" : "Copy All Credentials"}
              </Button>
              <a
                href={getWhatsAppShareUrl(provisioned)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-3.5 w-3.5" /> Send Credentials on WhatsApp
              </a>
              <a
                href={provisioned.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Open School Login <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Review & Convert Modal */}
      {convertingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Convert Lead to Live School Portal
              </h3>
              <button
                type="button"
                onClick={() => setConvertingLead(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <p className="font-bold text-slate-900">{convertingLead.schoolName}</p>
              <p className="text-slate-600">
                {convertingLead.contactName} ({convertingLead.designation}) · {convertingLead.phone}
              </p>
            </div>

            {errMsg && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                {errMsg}
              </div>
            )}

            <form onSubmit={confirmConvert} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subdomain Slug *
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    required
                    value={convertSlug}
                    onChange={(e) =>
                      setConvertSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    }
                    className="font-mono text-xs"
                  />
                  <span className="text-xs font-mono text-slate-500 shrink-0">.{displayDomain}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  School Admin Login Email *
                </label>
                <Input
                  type="email"
                  required
                  value={convertEmail}
                  onChange={(e) => setConvertEmail(e.target.value)}
                />
                {convertEmail.endsWith("@lead.campuscore.website") && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    Placeholder email detected — replace with the principal&apos;s real email if available so welcome email delivers directly.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Institution Type
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConvertInstType("SCHOOL")}
                    className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                      convertInstType === "SCHOOL"
                        ? "border-red-600 bg-red-50 text-red-700"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    K-12 School
                  </button>
                  <button
                    type="button"
                    onClick={() => setConvertInstType("COLLEGE")}
                    className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                      convertInstType === "COLLEGE"
                        ? "border-red-600 bg-red-50 text-red-700"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    College / University
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConvertingLead(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submittingConvert}>
                  <Rocket className="h-3.5 w-3.5" />
                  {submittingConvert ? "Provisioning..." : "Provision Portal & Generate ID"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle>Inbound Leads ({filtered.length})</CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search school, name, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-52"
              />
            </div>
            <Select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as "" | "LIVE_DEMO" | "FREE_DEMO")}
              className="w-44"
            >
              <option value="">All Sources</option>
              <option value="LIVE_DEMO">Live Demo Unlock</option>
              <option value="FREE_DEMO">Free Demo Request</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-44"
            >
              <option value="">All Statuses</option>
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="DEMO_SCHEDULED">Demo Scheduled</option>
              <option value="CONVERTED">Converted</option>
              <option value="LOST">Lost</option>
            </Select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={refreshLeads}
              disabled={refreshing}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">School &amp; City</th>
                  <th className="py-2 pr-4">Contact</th>
                  <th className="py-2 pr-4">Strength</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Convert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{l.schoolName}</span>
                        <Badge variant={isLiveDemoLead(l) ? "warning" : "default"}>
                          {isLiveDemoLead(l) ? "Live Demo" : "Free Demo"}
                        </Badge>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {l.city} · {l.board} · {l.createdAt}
                      </div>
                      {l.notes && (
                        <div className="text-[11px] text-slate-500 mt-0.5 max-w-xs truncate" title={l.notes}>
                          {l.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      <div className="font-medium text-slate-800">
                        {l.contactName} ({l.designation})
                      </div>
                      <div className="text-slate-500">
                        {l.phone} · {l.email}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-medium">{l.studentCount}</td>
                    <td className="py-3 pr-4">
                      <Select
                        value={l.status}
                        disabled={l.status === "CONVERTED"}
                        onChange={(e) => updateLead(l.id, e.target.value)}
                        className="h-8 text-xs w-40"
                      >
                        <option value="NEW">NEW</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="DEMO_SCHEDULED">DEMO_SCHEDULED</option>
                        <option value="CONVERTED">CONVERTED</option>
                        <option value="LOST">LOST</option>
                      </Select>
                    </td>
                    <td className="py-3 text-right">
                      {l.status === "CONVERTED" ? (
                        <Badge variant="success">Converted</Badge>
                      ) : (
                        <Button size="sm" onClick={() => openConvertModal(l)}>
                          <Rocket className="h-3.5 w-3.5" /> Convert to Tenant
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Careers & Job Board Manager (jobs.campuscore.website) */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-red-600" />
            Careers &amp; Open Roles ({jobs.length}) — jobs.campuscore.website
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 divide-y divide-slate-100">
            {jobs.length === 0 ? (
              <p className="py-4 text-xs text-slate-500">
                No custom jobs posted yet (default roles auto-load on first visit to /jobs).
              </p>
            ) : (
              jobs.map((j) => (
                <div key={j.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900">{j.title}</p>
                      <Badge variant={j.isActive ? "success" : "outline"}>
                        {j.isActive ? "Live" : "Paused"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {j.org} · {j.location} · {j.jobType}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => toggleJobActive(j)}>
                      {j.isActive ? "Pause" : "Publish"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => deleteJobPosting(j.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Delete Job"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={addJobPosting} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Post New Job / Faculty Role
            </p>
            <Input
              required
              placeholder="Role Title (e.g. PGT Physics)"
              value={jobForm.title}
              onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
            />
            <Input
              required
              placeholder="School / Organization"
              value={jobForm.org}
              onChange={(e) => setJobForm({ ...jobForm, org: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                required
                placeholder="City / Remote"
                value={jobForm.location}
                onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
              />
              <Select
                value={jobForm.jobType}
                onChange={(e) => setJobForm({ ...jobForm, jobType: e.target.value })}
              >
                <option value="Full-Time">Full-Time</option>
                <option value="Faculty">Faculty</option>
                <option value="Contract">Contract</option>
              </Select>
            </div>
            <Input
              required
              placeholder="Short description (min 10 chars)"
              value={jobForm.summary}
              onChange={(e) => setJobForm({ ...jobForm, summary: e.target.value })}
            />
            <Button type="submit" size="sm" disabled={savingJob} className="w-full">
              <Plus className="h-3.5 w-3.5" /> {savingJob ? "Publishing..." : "Publish Job"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
