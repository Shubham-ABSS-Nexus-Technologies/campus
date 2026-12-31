"use client";

import React, { useMemo, useState } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import {
  AlertTriangle,
  BookOpen,
  Download,
  Edit3,
  Library,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { ScreenModal } from "@/components/ui/ScreenModal";
import { formatCurrencyINR } from "@/lib/utils";

interface BookRow {
  id: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  totalCopies: number;
  availableCopies: number;
}

interface BorrowerRow {
  id: string;
  name: string;
  role: string;
}

interface IssueRow {
  id: string;
  bookId: string;
  bookTitle: string;
  bookIsbn: string;
  borrowerName: string;
  borrowerRole: string;
  issuedAt: string;
  dueDate: string;
  returnedAt: string | null;
  fineAmount: number;
  status: string;
}

export function AdminLibraryClient({
  books: initialBooks,
  borrowers,
  issues: initialIssues,
}: {
  books: BookRow[];
  borrowers: BorrowerRow[];
  issues: IssueRow[];
}) {
  const [books, setBooks] = useState(initialBooks);
  const [issues, setIssues] = useState(initialIssues);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 200);
  const [catFilter, setCatFilter] = useState("ALL");
  const [issueTab, setIssueTab] = useState<"ACTIVE" | "OVERDUE" | "RETURNED">("ACTIVE");
  const [borrowerSearch, setBorrowerSearch] = useState("");
  const debouncedBorrowerSearch = useDebounce(borrowerSearch, 200);

  const [bookForm, setBookForm] = useState({
    isbn: "",
    title: "",
    author: "",
    category: "Textbook",
    totalCopies: "5",
  });
  const [issueForm, setIssueForm] = useState({
    bookId: initialBooks.find((b) => b.availableCopies > 0)?.id ?? initialBooks[0]?.id ?? "",
    borrowerUserId: borrowers[0]?.id ?? "",
    loanDays: "14",
  });
  const [editingBook, setEditingBook] = useState<BookRow | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const categories = useMemo(
    () => ["ALL", ...Array.from(new Set(books.map((b) => b.category)))],
    [books]
  );

  const filteredBooks = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return books.filter((b) => {
      if (catFilter !== "ALL" && b.category !== catFilter) return false;
      if (!q) return true;
      return `${b.title} ${b.author} ${b.isbn} ${b.category}`.toLowerCase().includes(q);
    });
  }, [books, debouncedSearch, catFilter]);

  const filteredBorrowers = useMemo(() => {
    const q = debouncedBorrowerSearch.trim().toLowerCase();
    if (!q) return borrowers;
    return borrowers.filter((u) => `${u.name} ${u.role}`.toLowerCase().includes(q));
  }, [borrowers, debouncedBorrowerSearch]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const activeIssues = issues.filter((i) => i.status === "ISSUED");
  const overdueIssues = activeIssues.filter((i) => i.dueDate < todayStr);
  const returnedIssues = issues.filter((i) => i.status === "RETURNED");

  const visibleIssues =
    issueTab === "ACTIVE" ? activeIssues : issueTab === "OVERDUE" ? overdueIssues : returnedIssues;

  const totalCopies = books.reduce((s, b) => s + b.totalCopies, 0);
  const availableCopies = books.reduce((s, b) => s + b.availableCopies, 0);
  const collectedFines = returnedIssues.reduce((s, i) => s + i.fineAmount, 0);

  function calcLiveOverdue(dueDate: string) {
    const diff = Math.floor((Date.now() - new Date(dueDate).getTime()) / 86400000);
    return Math.max(0, diff);
  }

  async function addBook(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ADD_BOOK", ...bookForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Failed to add book." });
        return;
      }
      setBooks((prev) => [data.book, ...prev]);
      setBookForm({ isbn: "", title: "", author: "", category: bookForm.category, totalCopies: "5" });
      setMsg({ ok: true, text: `Added "${data.book.title}" to library catalog.` });
    } finally {
      setBusy(false);
    }
  }

  async function saveEditBook(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBook) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/library", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "EDIT_BOOK", ...editingBook }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Update failed." });
        return;
      }
      setBooks((prev) => prev.map((b) => (b.id === editingBook.id ? data.book : b)));
      setEditingBook(null);
      setMsg({ ok: true, text: `Updated "${data.book.title}".` });
    } finally {
      setBusy(false);
    }
  }

  async function deleteBook(book: BookRow) {
    setMsg(null);
    const res = await fetch(`/api/library?id=${encodeURIComponent(book.id)}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ ok: false, text: data.error ?? "Cannot delete book." });
      return;
    }
    setBooks((prev) => prev.filter((b) => b.id !== book.id));
    setMsg({ ok: true, text: `Deleted "${book.title}" from catalog.` });
  }

  async function issueBook(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ISSUE_BOOK", ...issueForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Issue failed." });
        return;
      }
      const iss = data.issue;
      setBooks((prev) =>
        prev.map((b) =>
          b.id === iss.bookId ? { ...b, availableCopies: Math.max(0, b.availableCopies - 1) } : b
        )
      );
      setIssues((prev) => [
        {
          id: iss.id,
          bookId: iss.bookId,
          bookTitle: iss.book.title,
          bookIsbn: iss.book.isbn,
          borrowerName: iss.borrower.name,
          borrowerRole: iss.borrower.role,
          issuedAt: String(iss.issuedAt).slice(0, 10),
          dueDate: String(iss.dueDate).slice(0, 10),
          returnedAt: null,
          fineAmount: 0,
          status: iss.status,
        },
        ...prev,
      ]);
      setMsg({ ok: true, text: `Issued "${iss.book.title}" to ${iss.borrower.name}.` });
    } finally {
      setBusy(false);
    }
  }

  async function renewIssue(issueId: string) {
    setMsg(null);
    const res = await fetch("/api/library", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RENEW_ISSUE", issueId, extraDays: 7 }),
    });
    const data = await res.json();
    if (res.ok) {
      setIssues((prev) => prev.map((i) => (i.id === issueId ? { ...i, dueDate: data.dueDate } : i)));
      setMsg({ ok: true, text: `Loan renewed by 7 days (New due date: ${data.dueDate}).` });
    }
  }

  async function returnBook(issue: IssueRow) {
    setMsg(null);
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RETURN_BOOK", issueId: issue.id }),
    });
    const data = await res.json();
    if (res.ok) {
      setIssues((prev) =>
        prev.map((i) =>
          i.id === issue.id
            ? {
                ...i,
                status: "RETURNED",
                fineAmount: data.fineAmount ?? 0,
                returnedAt: String(data.returnedAt).slice(0, 10),
              }
            : i
        )
      );
      setBooks((prev) =>
        prev.map((b) =>
          b.id === issue.bookId ? { ...b, availableCopies: Math.min(b.totalCopies, b.availableCopies + 1) } : b
        )
      );
      setMsg({
        ok: true,
        text:
          data.fineAmount > 0
            ? `Returned "${issue.bookTitle}" with overdue fine ${formatCurrencyINR(data.fineAmount)}.`
            : `Returned "${issue.bookTitle}" cleanly.`,
      });
    }
  }

  function exportCatalogCsv() {
    const rows = [
      ["ISBN", "Title", "Author", "Category", "Total Copies", "Available Copies"],
      ...filteredBooks.map((b) => [b.isbn, b.title, b.author, b.category, b.totalCopies, b.availableCopies]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Library_Catalog_${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${
            msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Catalog Titles</p>
              <p className="text-2xl font-bold text-slate-900">{books.length}</p>
            </div>
            <Library className="h-7 w-7 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Copies Available / Total</p>
              <p className="text-2xl font-bold text-slate-900">
                {availableCopies} / {totalCopies}
              </p>
            </div>
            <BookOpen className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Active / Overdue Loans</p>
              <p className="text-2xl font-bold text-amber-700">
                {activeIssues.length}{" "}
                <span className="text-xs font-semibold text-red-600">({overdueIssues.length} overdue)</span>
              </p>
            </div>
            <AlertTriangle className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Collected Overdue Fines</p>
              <p className="text-2xl font-bold text-slate-900">{formatCurrencyINR(collectedFines)}</p>
            </div>
            <Badge variant="outline">₹10/day</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Add Book + Issue Book */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-blue-600" /> Add Book to Catalog
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addBook} className="grid gap-2.5 sm:grid-cols-2">
              <Input
                placeholder="ISBN / Accession #"
                required
                value={bookForm.isbn}
                onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
              />
              <Input
                placeholder="Book Title"
                required
                value={bookForm.title}
                onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
              />
              <Input
                placeholder="Author"
                required
                value={bookForm.author}
                onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
              />
              <div className="flex gap-2">
                <Input
                  placeholder="Category"
                  value={bookForm.category}
                  onChange={(e) => setBookForm({ ...bookForm, category: e.target.value })}
                />
                <Input
                  type="number"
                  min={1}
                  placeholder="Copies"
                  required
                  className="w-24"
                  value={bookForm.totalCopies}
                  onChange={(e) => setBookForm({ ...bookForm, totalCopies: e.target.value })}
                />
              </div>
              <Button type="submit" disabled={busy} className="sm:col-span-2">
                <Plus className="h-4 w-4" /> Add to Catalog
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Issue Book</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={issueBook} className="space-y-2.5">
              <Select
                value={issueForm.bookId}
                onChange={(e) => setIssueForm({ ...issueForm, bookId: e.target.value })}
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id} disabled={b.availableCopies < 1}>
                    {b.title} ({b.availableCopies}/{b.totalCopies} avail)
                  </option>
                ))}
              </Select>
              <div className="grid gap-2 sm:grid-cols-3">
                <Input
                  placeholder="Filter student/staff..."
                  value={borrowerSearch}
                  onChange={(e) => setBorrowerSearch(e.target.value)}
                />
                <Select
                  className="sm:col-span-2"
                  value={issueForm.borrowerUserId}
                  onChange={(e) => setIssueForm({ ...issueForm, borrowerUserId: e.target.value })}
                >
                  {filteredBorrowers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex gap-2">
                <Select
                  value={issueForm.loanDays}
                  onChange={(e) => setIssueForm({ ...issueForm, loanDays: e.target.value })}
                  className="w-40"
                >
                  <option value="7">7 Days Loan</option>
                  <option value="14">14 Days Loan</option>
                  <option value="30">30 Days Loan</option>
                </Select>
                <Button type="submit" disabled={busy} className="flex-1">
                  Issue Copy
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Edit Book Modal */}
      <ScreenModal
        open={Boolean(editingBook)}
        onClose={() => setEditingBook(null)}
        title={`Edit Book: ${editingBook?.title ?? ""}`}
        subtitle={editingBook ? `ISBN ${editingBook.isbn} · ${editingBook.author}` : undefined}
        maxWidthClass="max-w-lg"
      >
        {editingBook && (
          <form onSubmit={saveEditBook} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">ISBN</label>
              <Input
                value={editingBook.isbn}
                required
                placeholder="ISBN"
                onChange={(e) => setEditingBook({ ...editingBook, isbn: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Title</label>
              <Input
                value={editingBook.title}
                required
                placeholder="Title"
                onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Author</label>
              <Input
                value={editingBook.author}
                required
                placeholder="Author"
                onChange={(e) => setEditingBook({ ...editingBook, author: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Category</label>
              <Input
                value={editingBook.category}
                required
                placeholder="Category"
                onChange={(e) => setEditingBook({ ...editingBook, category: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">Total Copies</label>
              <Input
                type="number"
                min={1}
                required
                value={editingBook.totalCopies}
                onChange={(e) => setEditingBook({ ...editingBook, totalCopies: Number(e.target.value) || 1 })}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setEditingBook(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        )}
      </ScreenModal>

      {/* Catalog Search + Grid */}
      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle>Library Catalog ({filteredBooks.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search title, author, ISBN..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-full sm:w-56"
              />
            </div>
            <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-40">
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === "ALL" ? "All Categories" : c}
                </option>
              ))}
            </Select>
            <Button size="sm" variant="outline" onClick={exportCatalogCsv}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {filteredBooks.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No books match your search.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredBooks.map((b) => (
                <div key={b.id} className="rounded-xl border border-slate-200 p-3.5 text-xs flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-slate-900 text-sm">{b.title}</p>
                      <Badge variant="outline">{b.category}</Badge>
                    </div>
                    <p className="text-slate-500 mt-0.5">{b.author} · ISBN: {b.isbn}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <Badge variant={b.availableCopies > 0 ? "success" : "danger"}>
                      {b.availableCopies} / {b.totalCopies} Available
                    </Badge>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingBook(b)}
                        className="p-1.5 rounded text-slate-500 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer"
                        title="Edit Book"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBook(b)}
                        className="p-1.5 rounded text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        title="Delete Book"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Circulation Register */}
      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle>Circulation Register</CardTitle>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={issueTab === "ACTIVE" ? "default" : "outline"}
              onClick={() => setIssueTab("ACTIVE")}
            >
              Active ({activeIssues.length})
            </Button>
            <Button
              size="sm"
              variant={issueTab === "OVERDUE" ? "default" : "outline"}
              onClick={() => setIssueTab("OVERDUE")}
            >
              Overdue ({overdueIssues.length})
            </Button>
            <Button
              size="sm"
              variant={issueTab === "RETURNED" ? "default" : "outline"}
              onClick={() => setIssueTab("RETURNED")}
            >
              Returned ({returnedIssues.length})
            </Button>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {visibleIssues.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No circulation records in this tab.</p>
          ) : (
            visibleIssues.map((i) => {
              const liveOverdueDays = i.status === "ISSUED" ? calcLiveOverdue(i.dueDate) : 0;
              const previewFine = liveOverdueDays * 10;
              return (
                <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {i.bookTitle} <span className="text-xs font-normal text-slate-500">({i.bookIsbn})</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Borrower: <strong>{i.borrowerName}</strong> ({i.borrowerRole}) · Issued: {i.issuedAt} · Due:{" "}
                      {i.dueDate}
                      {i.returnedAt ? ` · Returned: ${i.returnedAt}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {i.status === "ISSUED" && liveOverdueDays > 0 && (
                      <Badge variant="danger">
                        {liveOverdueDays}d overdue ({formatCurrencyINR(previewFine)})
                      </Badge>
                    )}
                    {i.fineAmount > 0 && (
                      <Badge variant="danger">Fine Paid: {formatCurrencyINR(i.fineAmount)}</Badge>
                    )}
                    <Badge variant={i.status === "RETURNED" ? "success" : "warning"}>{i.status}</Badge>
                    {i.status === "ISSUED" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => renewIssue(i.id)}>
                          <RefreshCw className="h-3.5 w-3.5" /> +7d
                        </Button>
                        <Button size="sm" onClick={() => returnBook(i)}>
                          Return
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
