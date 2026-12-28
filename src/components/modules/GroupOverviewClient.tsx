"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  CheckSquare,
  Download,
  ExternalLink,
  IndianRupee,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export interface BranchMetricRow {
  id: string;
  name: string;
  slug: string;
  city: string;
  board: string;
  plan: string;
  isActive: boolean;
  studentCount: number;
  staffCount: number;
  collectedRevenue: number;
  pendingDues: number;
  totalExpenses: number;
  presentToday: number;
  attendanceMarkedToday: number;
}

export function GroupOverviewClient({ branches }: { branches: BranchMetricRow[] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");
  const [boardFilter, setBoardFilter] = useState("ALL");

  const boards = useMemo(
    () => ["ALL", ...Array.from(new Set(branches.map((b) => b.board)))],
    [branches]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches.filter((b) => {
      if (statusFilter === "ACTIVE" && !b.isActive) return false;
      if (statusFilter === "SUSPENDED" && b.isActive) return false;
      if (boardFilter !== "ALL" && b.board !== boardFilter) return false;
      if (!q) return true;
      return `${b.name} ${b.city} ${b.board} ${b.slug}`.toLowerCase().includes(q);
    });
  }, [branches, search, statusFilter, boardFilter]);

  const totalStudents = filtered.reduce((s, b) => s + b.studentCount, 0);
  const totalStaff = filtered.reduce((s, b) => s + b.staffCount, 0);
  const totalRevenue = filtered.reduce((s, b) => s + b.collectedRevenue, 0);
  const totalPending = filtered.reduce((s, b) => s + b.pendingDues, 0);
  const totalExpenses = filtered.reduce((s, b) => s + b.totalExpenses, 0);
  const totalPresent = filtered.reduce((s, b) => s + b.presentToday, 0);
  const maxBranchRev = Math.max(1, ...filtered.map((b) => b.collectedRevenue));

  function exportGroupCsv() {
    const rows = [
      [
        "Branch Name",
        "Subdomain",
        "City",
        "Board",
        "Plan",
        "Status",
        "Students",
        "Staff",
        "Fee Revenue (INR)",
        "Pending Dues (INR)",
        "Expenses (INR)",
        "Present Today",
      ],
      ...filtered.map((b) => [
        b.name,
        `${b.slug}.campuscore.website`,
        b.city,
        b.board,
        b.plan,
        b.isActive ? "Active" : "Suspended",
        b.studentCount,
        b.staffCount,
        b.collectedRevenue,
        b.pendingDues,
        b.totalExpenses,
        b.presentToday,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Group_Consolidated_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Group Branches</p>
              <p className="text-2xl font-bold">{filtered.length}</p>
            </div>
            <Building2 className="h-6 w-6 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Students / Staff</p>
              <p className="text-2xl font-bold">
                {totalStudents} <span className="text-xs font-medium text-slate-500">/ {totalStaff}</span>
              </p>
            </div>
            <Users className="h-6 w-6 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Fee Revenue</p>
              <p className="text-xl font-bold text-emerald-700">{formatCurrencyINR(totalRevenue)}</p>
            </div>
            <IndianRupee className="h-6 w-6 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Pending Dues / Exp</p>
              <p className="text-lg font-bold text-amber-700">{formatCurrencyINR(totalPending)}</p>
              <p className="text-[11px] text-slate-500">Exp: {formatCurrencyINR(totalExpenses)}</p>
            </div>
            <TrendingUp className="h-6 w-6 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Present Today</p>
              <p className="text-2xl font-bold text-slate-900">{totalPresent}</p>
            </div>
            <CheckSquare className="h-6 w-6 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Filters + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search branch, city, slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 w-full sm:w-56"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "SUSPENDED")}
            className="w-36"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </Select>
          <Select value={boardFilter} onChange={(e) => setBoardFilter(e.target.value)} className="w-36">
            {boards.map((b) => (
              <option key={b} value={b}>
                {b === "ALL" ? "All Boards" : b}
              </option>
            ))}
          </Select>
        </div>
        <Button size="sm" variant="outline" onClick={exportGroupCsv}>
          <Download className="h-3.5 w-3.5" /> Export Consolidated CSV
        </Button>
      </div>

      {/* Branch Revenue Comparison + Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((b) => {
          const revPct = Math.min(100, Math.round((b.collectedRevenue / maxBranchRev) * 100));
          const attPct = b.studentCount > 0 ? Math.round((b.presentToday / b.studentCount) * 100) : 0;
          const netSurplus = b.collectedRevenue - b.totalExpenses;

          return (
            <Card key={b.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>{b.name}</CardTitle>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {b.city} · {b.board} · Plan: <strong>{b.plan}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://${b.slug}.campuscore.website`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Portal <ExternalLink className="h-3 w-3" />
                    </a>
                    <Badge variant={b.isActive ? "success" : "danger"}>{b.isActive ? "Active" : "Suspended"}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-4 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-slate-500">Students</span>
                    <p className="text-base font-bold text-slate-900">{b.studentCount}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-slate-500">Staff</span>
                    <p className="text-base font-bold text-slate-900">{b.staffCount}</p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-2.5">
                    <span className="text-emerald-700">Collected</span>
                    <p className="text-sm font-bold text-emerald-900">{formatCurrencyINR(b.collectedRevenue)}</p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-2.5">
                    <span className="text-amber-700">Pending</span>
                    <p className="text-sm font-bold text-amber-900">{formatCurrencyINR(b.pendingDues)}</p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-500">Relative Fee Collection</span>
                      <span className="font-semibold text-slate-700">
                        Net Surplus: {formatCurrencyINR(netSurplus)}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.max(4, revPct)}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-500">Today&apos;s Attendance</span>
                      <span className="font-semibold text-slate-700">
                        {b.presentToday}/{b.studentCount} ({attPct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.max(2, attPct)}%` }} />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
