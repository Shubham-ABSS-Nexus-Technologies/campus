"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarPlus,
  CheckCircle2,
  IndianRupee,
  Search,
  ShieldCheck,
  Users,
  XCircle,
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
import { calculateSubscriptionAmount, getPlanPreset, normalizeTierKey } from "@/lib/plan-config";

export interface RevenueSchoolRow {
  id: string;
  name: string;
  slug: string;
  subscriptionPlan: string;
  institutionType?: "SCHOOL" | "COLLEGE";
  studentCap: number;
  studentCount: number;
  subscriptionExpiresAt: string | null;
  isActive: boolean;
}

export function SuperAdminRevenueClient({
  initialSchools,
}: {
  initialSchools: RevenueSchoolRow[];
}) {
  const router = useRouter();
  const [schools, setSchools] = useState(initialSchools);
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const paidSchools = schools.filter((s) => s.isActive && s.subscriptionExpiresAt !== null);
  const trialSchools = schools.filter((s) => s.isActive && s.subscriptionExpiresAt === null);
  const estimatedMrr = schools
    .filter((s) => s.isActive)
    .reduce(
      (sum, s) =>
        sum +
        Math.round(
          calculateSubscriptionAmount({
            planCode: s.subscriptionPlan,
            institutionType: s.institutionType ?? "SCHOOL",
            activeStudents: s.studentCount,
            billingCycle: "ANNUAL",
          }).baseAmount / 12
        ),
      0
    );

  const filtered = schools.filter((s) => {
    const matchPlan =
      planFilter === "ALL" ||
      (planFilter === "SUSPENDED" ? !s.isActive : s.subscriptionPlan === planFilter);
    const matchSearch =
      !search.trim() ||
      `${s.name} ${s.slug}`.toLowerCase().includes(search.toLowerCase());
    return matchPlan && matchSearch;
  });

  async function patchSchool(
    id: string,
    payload: {
      subscriptionPlan?: string;
      studentCap?: number;
      subscriptionExpiresAt?: string;
      isActive?: boolean;
    },
    successLabel: string
  ) {
    setBusyId(id);
    setMsg("");
    try {
      const res = await fetch("/api/schools", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...payload }),
      });
      const data = await res.json();
      if (res.ok && data.school) {
        setSchools((prev) =>
          prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  subscriptionPlan: data.school.subscriptionPlan,
                  studentCap: data.school.studentCap,
                  isActive: data.school.isActive,
                  subscriptionExpiresAt: data.school.subscriptionExpiresAt ?? null,
                }
              : s
          )
        );
        setMsg(successLabel);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  function extendDays(row: RevenueSchoolRow, days: number) {
    const base = row.subscriptionExpiresAt ? new Date(row.subscriptionExpiresAt) : new Date();
    const start = base.getTime() > Date.now() ? base : new Date();
    const next = new Date(start.getTime() + days * 86_400_000);
    patchSchool(
      row.id,
      { subscriptionExpiresAt: next.toISOString(), isActive: true },
      `Extended ${row.name} by ${days} days.`
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">SaaS Revenue &amp; Subscriptions</h1>
          <p className="text-sm text-slate-500">
            Manage tenant plans, student seat caps, renewals, and monthly recurring revenue.
          </p>
        </div>
        {msg && <Badge variant="success">{msg}</Badge>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Total Schools</p>
              <p className="text-2xl font-bold text-slate-900">{schools.length}</p>
            </div>
            <Building2 className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Active Paid</p>
              <p className="text-2xl font-bold text-emerald-700">{paidSchools.length}</p>
            </div>
            <ShieldCheck className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Trial / Free</p>
              <p className="text-2xl font-bold text-amber-600">{trialSchools.length}</p>
            </div>
            <Users className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Estimated MRR</p>
              <p className="text-2xl font-bold text-slate-900">
                ₹{estimatedMrr.toLocaleString("en-IN")}
              </p>
            </div>
            <IndianRupee className="h-7 w-7 text-red-600" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle>Tenant Subscriptions &amp; Controls ({filtered.length})</CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search school or slug..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-52"
              />
            </div>
            <Select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="w-40"
            >
              <option value="ALL">All Plans</option>
              <option value="STARTER">Starter</option>
              <option value="PRO">Pro</option>
              <option value="GROWTH">Growth</option>
              <option value="ENTERPRISE">Enterprise</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filtered.map((s) => {
            const instType = s.institutionType ?? "SCHOOL";
            const pricing = calculateSubscriptionAmount({
              planCode: s.subscriptionPlan,
              institutionType: instType,
              activeStudents: s.studentCount,
              billingCycle: "ANNUAL",
            });
            const tierKey = normalizeTierKey(s.subscriptionPlan);
            const isBusy = busyId === s.id;
            return (
              <div
                key={s.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-4 text-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <Badge variant="outline">{instType} · {pricing.spec.name}</Badge>
                    {s.isActive ? (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> ACTIVE
                      </Badge>
                    ) : (
                      <Badge variant="danger">
                        <XCircle className="mr-1 h-3 w-3" /> SUSPENDED
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {s.slug}.campuscore.website · {s.studentCount}/{s.studentCap >= 100000 ? "∞" : s.studentCap} students · ₹
                    {pricing.spec.annualPerStudent}/yr (Est. ₹{pricing.baseAmount.toLocaleString("en-IN")}/yr)
                    {s.subscriptionExpiresAt
                      ? ` · Expires ${new Date(s.subscriptionExpiresAt).toLocaleDateString("en-IN")}`
                      : " · Trial / No Expiry"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    disabled={isBusy}
                    value={tierKey}
                    onChange={(e) => {
                      const preset = getPlanPreset(e.target.value, instType);
                      patchSchool(
                        s.id,
                        {
                          subscriptionPlan: preset.subscriptionPlan,
                          studentCap: preset.studentCap,
                        },
                        `Updated ${s.name} to ${preset.spec.name} (${preset.subscriptionPlan}).`
                      );
                    }}
                    className="h-8 text-xs w-44"
                  >
                    <option value="STARTER">{instType === "COLLEGE" ? "College Core (₹250/yr)" : "School Starter (₹150/yr)"}</option>
                    <option value="GROWTH">{instType === "COLLEGE" ? "College Pro (₹360/yr)" : "School Growth (₹240/yr)"}</option>
                    <option value="ENTERPRISE">{instType === "COLLEGE" ? "University (₹480/yr)" : "School Enterprise (₹340/yr)"}</option>
                  </Select>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => extendDays(s, 30)}
                  >
                    <CalendarPlus className="h-3.5 w-3.5" /> +30d
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => extendDays(s, 365)}
                  >
                    +1 Year
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={s.isActive ? "outline" : "default"}
                    disabled={isBusy}
                    onClick={() =>
                      patchSchool(
                        s.id,
                        { isActive: !s.isActive },
                        `${s.name} is now ${!s.isActive ? "ACTIVE" : "SUSPENDED"}.`
                      )
                    }
                  >
                    {s.isActive ? "Suspend" : "Activate"}
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
