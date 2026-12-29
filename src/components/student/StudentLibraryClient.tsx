"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, History, Search, AlertTriangle } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { useDebounce } from "@/hooks/useDebounce";

interface IssuedBookRow {
  id: string;
  title: string;
  author: string;
  isbn: string;
  issuedAt: string;
  dueDate: string;
  returnedAt: string | null;
  fineAmount: number;
  status: string;
}

interface CatalogBookRow {
  id: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  totalCopies: number;
  availableCopies: number;
}

export function StudentLibraryClient({
  issues,
  catalog,
}: {
  issues: IssuedBookRow[];
  catalog: CatalogBookRow[];
}) {
  const [activeTab, setActiveTab] = useState("issued");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 200);
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const activeIssues = issues.filter((i) => i.status !== "RETURNED");
  const historyIssues = issues.filter((i) => i.status === "RETURNED");

  const categories = useMemo(
    () => ["ALL", ...Array.from(new Set(catalog.map((b) => b.category)))],
    [catalog]
  );

  const filteredCatalog = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return catalog.filter((b) => {
      const matchCat = categoryFilter === "ALL" || b.category === categoryFilter;
      const matchQuery =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [catalog, debouncedQuery, categoryFilter]);

  const tabs = [
    { id: "issued", label: "Currently Issued", badge: activeIssues.length || undefined },
    { id: "history", label: "Issue History" },
    { id: "catalog", label: "Browse Catalog", badge: catalog.length || undefined },
  ];

  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Library Portal</h1>
        <p className="text-sm text-slate-500">
          View issued books, due dates, return history, and search the campus library catalog.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "issued" && (
        <div className="space-y-3">
          {activeIssues.length > 0 ? (
            activeIssues.map((item) => {
              const dueMs = new Date(item.dueDate).getTime();
              const diffDays = Math.ceil((dueMs - nowMs) / (1000 * 60 * 60 * 24));
              const isOverdue = diffDays < 0 || item.status === "OVERDUE";
              return (
                <Card key={item.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-red-600" />
                        <span className="text-sm font-bold text-slate-900">{item.title}</span>
                        {isOverdue ? (
                          <Badge variant="danger" className="gap-1">
                            <AlertTriangle className="h-3 w-3" /> Overdue {item.fineAmount > 0 ? `· ₹${item.fineAmount} Fine` : ""}
                          </Badge>
                        ) : (
                          <Badge variant="success">{diffDays} day(s) left</Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {item.author} · ISBN: {item.isbn}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Issued: {new Date(item.issuedAt).toLocaleDateString("en-IN")} · Due:{" "}
                        {new Date(item.dueDate).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                You have no books currently issued. Browse the catalog to check available titles.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {activeTab === "history" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-red-600" />
              Past Borrowings &amp; Returns
            </CardTitle>
          </CardHeader>
          <CardContent>
            {historyIssues.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Book Title</th>
                      <th className="py-2 pr-4">Issued</th>
                      <th className="py-2 pr-4">Returned</th>
                      <th className="py-2">Fine</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historyIssues.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">{h.title}</td>
                        <td className="py-2.5 pr-4 text-slate-600">{new Date(h.issuedAt).toLocaleDateString("en-IN")}</td>
                        <td className="py-2.5 pr-4 text-slate-600">
                          {h.returnedAt ? new Date(h.returnedAt).toLocaleDateString("en-IN") : "—"}
                        </td>
                        <td className="py-2.5">
                          <Badge variant={h.fineAmount > 0 ? "warning" : "success"}>
                            {h.fineAmount > 0 ? `₹${h.fineAmount}` : "No Fine"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No returned books in your library history yet.</p>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "catalog" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Search by title, author, or ISBN..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-48"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredCatalog.length > 0 ? (
              filteredCatalog.map((b) => (
                <Card key={b.id}>
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{b.title}</p>
                      <p className="text-xs text-slate-500">{b.author} · ISBN: {b.isbn}</p>
                      <Badge variant="outline" className="mt-1.5">{b.category}</Badge>
                    </div>
                    <Badge variant={b.availableCopies > 0 ? "success" : "danger"}>
                      {b.availableCopies > 0 ? `${b.availableCopies}/${b.totalCopies} Available` : "Out of Stock"}
                    </Badge>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="md:col-span-2">
                <CardContent className="p-6 text-sm text-slate-500">
                  No books match your search.
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
