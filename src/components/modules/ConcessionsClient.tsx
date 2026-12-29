"use client";

import React, { useMemo, useState } from "react";
import { Award, Download, Plus, Search, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { toSafeCsvCell } from "@/lib/utils";
import { useDebounce } from "@/hooks/useDebounce";

interface StudentMetaRow {
  id: string;
  name: string;
  admissionNumber: string;
  rollNumber: number;
  classLevelId: string;
  className: string;
}

interface ConcessionRow {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classLevelId: string;
  className: string;
  title: string;
  discountType: string;
  discountValue: number;
  academicYear: string;
}

export function ConcessionsClient({
  classLevels,
  students,
  initialConcessions,
}: {
  classLevels: Array<{ id: string; name: string }>;
  students: StudentMetaRow[];
  initialConcessions: ConcessionRow[];
}) {
  const [concessions, setConcessions] = useState(initialConcessions);
  const [pickClass, setPickClass] = useState("ALL");
  const [pickQuery, setPickQuery] = useState("");
  const debouncedPickQuery = useDebounce(pickQuery, 200);
  const [listClass, setListClass] = useState("ALL");
  const [listType, setListType] = useState<"ALL" | "PERCENTAGE" | "FIXED">("ALL");
  const [listQuery, setListQuery] = useState("");
  const debouncedListQuery = useDebounce(listQuery, 200);

  const [form, setForm] = useState({
    studentId: students[0]?.id ?? "",
    title: "Merit Scholarship",
    discountType: "PERCENTAGE",
    discountValue: "20",
    academicYear: "2026-27",
  });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const pickStudents = useMemo(() => {
    const q = debouncedPickQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (pickClass !== "ALL" && s.classLevelId !== pickClass) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.admissionNumber.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        String(s.rollNumber).includes(q)
      );
    });
  }, [students, pickClass, debouncedPickQuery]);

  const selectedStudent = students.find((s) => s.id === form.studentId) ?? null;

  const filteredList = useMemo(() => {
    const q = debouncedListQuery.trim().toLowerCase();
    return concessions.filter((c) => {
      if (listClass !== "ALL" && c.classLevelId !== listClass) return false;
      if (listType !== "ALL" && c.discountType !== listType) return false;
      if (!q) return true;
      return (
        c.studentName.toLowerCase().includes(q) ||
        c.admissionNumber.toLowerCase().includes(q) ||
        c.className.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q)
      );
    });
  }, [concessions, listClass, listType, debouncedListQuery]);

  async function addConcession(e: React.FormEvent) {
    e.preventDefault();
    if (!form.studentId) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/accountant/concessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok && data.concession) {
        const stu = students.find((s) => s.id === form.studentId);
        setConcessions((prev) => [
          {
            id: data.concession.id,
            studentId: form.studentId,
            studentName: stu?.name ?? "Student",
            admissionNumber: stu?.admissionNumber ?? "",
            classLevelId: stu?.classLevelId ?? "",
            className: stu?.className ?? "",
            title: data.concession.title,
            discountType: data.concession.discountType,
            discountValue: data.concession.discountValue,
            academicYear: data.concession.academicYear,
          },
          ...prev,
        ]);
        setMsg(`Scholarship assigned to ${stu?.name ?? "student"} (${stu?.admissionNumber ?? ""}).`);
      } else {
        setMsg(data.error ?? "Failed to assign scholarship.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteConcession(id: string) {
    const res = await fetch(`/api/accountant/concessions?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setConcessions((prev) => prev.filter((c) => c.id !== id));
      setMsg("Scholarship removed.");
    }
  }

  function exportCsv() {
    const rows = [
      ["Student Name", "ERP / Adm #", "Class", "Scholarship", "Session", "Type", "Value"],
      ...filteredList.map((c) => [
        c.studentName,
        c.admissionNumber,
        c.className,
        c.title,
        c.academicYear,
        c.discountType,
        c.discountValue,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => toSafeCsvCell(v)).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Scholarships_Concessions_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Assign Scholarship / Fee Concession</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addConcession} className="space-y-3">
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Find Student (ERP # / Class / Name)</span>
                  <span>
                    {pickStudents.length} / {students.length}
                  </span>
                </div>
                <Select
                  value={pickClass}
                  onChange={(e) => {
                    const cls = e.target.value;
                    setPickClass(cls);
                    const first = students.find((s) => cls === "ALL" || s.classLevelId === cls);
                    if (first) setForm((prev) => ({ ...prev, studentId: first.id }));
                  }}
                >
                  <option value="ALL">All Classes ({students.length} Students)</option>
                  {classLevels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    placeholder="Search ERP / Adm #, Roll #, Name..."
                    value={pickQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPickQuery(val);
                      const q = val.trim().toLowerCase();
                      if (q) {
                        const match = students.find(
                          (s) =>
                            (pickClass === "ALL" || s.classLevelId === pickClass) &&
                            (s.admissionNumber.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
                        );
                        if (match) setForm((prev) => ({ ...prev, studentId: match.id }));
                      }
                    }}
                    className="pl-8 bg-white"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                  {pickStudents.length === 0 ? (
                    <p className="p-3 text-xs text-slate-500">No matching students.</p>
                  ) : (
                    pickStudents.slice(0, 60).map((s) => {
                      const active = s.id === form.studentId;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, studentId: s.id }))}
                          className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                            active ? "bg-red-50 text-red-900 font-semibold" : "hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate">{s.name}</p>
                            <p className="text-[11px] text-slate-500 font-mono">
                              {s.admissionNumber} · Roll #{s.rollNumber}
                            </p>
                          </div>
                          <Badge variant="outline" className="shrink-0">
                            {s.className}
                          </Badge>
                        </button>
                      );
                    })
                  )}
                </div>
                {selectedStudent && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] text-emerald-900">
                    Selected: <strong>{selectedStudent.name}</strong> ({selectedStudent.className} ·{" "}
                    <span className="font-mono">{selectedStudent.admissionNumber}</span>)
                  </div>
                )}
              </div>

              <Input
                placeholder="Title (e.g. Sibling Discount)"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                >
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount (₹)</option>
                </Select>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={form.discountType === "PERCENTAGE" ? "100" : undefined}
                  placeholder="Value"
                  required
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                />
              </div>
              <Button type="submit" disabled={busy || !form.studentId} className="w-full">
                <Plus className="h-4 w-4" /> {busy ? "Saving..." : "Assign Scholarship"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-wrap gap-3">
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-emerald-600" />
              Active Concessions ({filteredList.length}
              {filteredList.length !== concessions.length ? ` / ${concessions.length}` : ""})
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2 w-full">
              <div className="relative w-full sm:w-52">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  placeholder="Search ERP #, name, title..."
                  value={listQuery}
                  onChange={(e) => setListQuery(e.target.value)}
                  className="pl-8 w-full"
                />
              </div>
              <Select value={listClass} onChange={(e) => setListClass(e.target.value)} className="w-full sm:w-36">
                <option value="ALL">All Classes</option>
                {classLevels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Select
                value={listType}
                onChange={(e) => setListType(e.target.value as "ALL" | "PERCENTAGE" | "FIXED")}
                className="w-full sm:w-32"
              >
                <option value="ALL">All Types</option>
                <option value="PERCENTAGE">%</option>
                <option value="FIXED">Fixed ₹</option>
              </Select>
              <Button type="button" size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {filteredList.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">No scholarships or concessions match your filter.</p>
            ) : (
              filteredList.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{c.studentName}</p>
                      {c.admissionNumber && (
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {c.admissionNumber}
                        </Badge>
                      )}
                      {c.className && <Badge variant="outline">{c.className}</Badge>}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {c.title} · Session {c.academicYear}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="success">
                      {c.discountType === "PERCENTAGE" ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => deleteConcession(c.id)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Delete Concession"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
