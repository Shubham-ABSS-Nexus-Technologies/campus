"use client";

import React, { useState } from "react";
import { Library, Plus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export function AdminLibraryClient({
  books,
  borrowers,
  issues,
}: {
  books: Array<{ id: string; isbn: string; title: string; author: string; category: string; totalCopies: number; availableCopies: number }>;
  borrowers: Array<{ id: string; name: string; role: string }>;
  issues: Array<{ id: string; bookTitle: string; borrowerName: string; dueDate: string; fineAmount: number; status: string }>;
}) {
  const [bookForm, setBookForm] = useState({ isbn: "", title: "", author: "", category: "Textbook", totalCopies: "5" });
  const [issueForm, setIssueForm] = useState({ bookId: books[0]?.id ?? "", borrowerUserId: borrowers[0]?.id ?? "" });

  async function addBook(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ADD_BOOK", ...bookForm }),
    });
    if (res.ok) window.location.reload();
  }

  async function issueBook(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ISSUE_BOOK", ...issueForm }),
    });
    if (res.ok) window.location.reload();
  }

  async function returnBook(issueId: string) {
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RETURN_BOOK", issueId }),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Library className="h-5 w-5 text-blue-600" /> Add Book</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={addBook} className="grid gap-2.5 sm:grid-cols-2">
              <Input placeholder="ISBN" required value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} />
              <Input placeholder="Book Title" required value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} />
              <Input placeholder="Author" required value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} />
              <Input type="number" placeholder="Copies" required value={bookForm.totalCopies} onChange={(e) => setBookForm({ ...bookForm, totalCopies: e.target.value })} />
              <Button type="submit" className="sm:col-span-2"><Plus className="h-4 w-4" /> Add to Catalog</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Issue Book (14-Day Loan)</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={issueBook} className="space-y-3">
              <Select value={issueForm.bookId} onChange={(e) => setIssueForm({ ...issueForm, bookId: e.target.value })}>
                {books.map((b) => <option key={b.id} value={b.id}>{b.title} ({b.availableCopies} avail)</option>)}
              </Select>
              <Select value={issueForm.borrowerUserId} onChange={(e) => setIssueForm({ ...issueForm, borrowerUserId: e.target.value })}>
                {borrowers.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
              </Select>
              <Button type="submit" className="w-full">Issue Book</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Catalog &amp; Issued Books</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3">
            {books.map((b) => (
              <div key={b.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                <p className="font-bold text-slate-900">{b.title}</p>
                <p className="text-slate-500">{b.author} · {b.isbn}</p>
                <Badge className="mt-2" variant={b.availableCopies > 0 ? "success" : "danger"}>
                  {b.availableCopies} / {b.totalCopies} Available
                </Badge>
              </div>
            ))}
          </div>

          <div className="divide-y divide-slate-100">
            {issues.map((i) => (
              <div key={i.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <strong>{i.bookTitle}</strong> → {i.borrowerName}
                  <span className="ml-2 text-xs text-slate-500">Due: {i.dueDate}</span>
                </div>
                <div className="flex items-center gap-2">
                  {i.fineAmount > 0 && <Badge variant="danger">Fine: {formatCurrencyINR(i.fineAmount)}</Badge>}
                  <Badge variant={i.status === "RETURNED" ? "success" : "warning"}>{i.status}</Badge>
                  {i.status === "ISSUED" && (
                    <Button size="sm" variant="outline" onClick={() => returnBook(i.id)}>Return</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
