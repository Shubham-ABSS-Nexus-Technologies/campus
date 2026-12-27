"use client";

import React, { useEffect, useState } from "react";
import { MessageCircle, RefreshCw, Search, Sparkles, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui/primitives";

export interface SandboxUnlockRow {
  id: string;
  fullName: string;
  schoolName: string;
  phone: string;
  accessCode: string | null;
  ipAddress: string | null;
  unlockedAt: string;
}

export function SuperAdminSandboxUnlocksClient({
  initialUnlocks,
}: {
  initialUnlocks: SandboxUnlockRow[];
}) {
  const [unlocks, setUnlocks] = useState<SandboxUnlockRow[]>(initialUnlocks);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  useEffect(() => {
    setUnlocks(initialUnlocks);
  }, [initialUnlocks]);

  async function refreshUnlocks() {
    setRefreshing(true);
    setErrMsg("");
    try {
      const res = await fetch("/api/super-admin/sandbox-unlocks", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.unlocks)) {
        setUnlocks(
          data.unlocks.map((u: SandboxUnlockRow) => ({
            ...u,
            unlockedAt: new Date(u.unlockedAt).toLocaleString("en-IN", {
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
        setErrMsg(data.error ?? "Unable to refresh sandbox unlocks.");
      }
    } catch {
      setErrMsg("Network error while refreshing.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/super-admin/sandbox-unlocks?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setUnlocks((prev) => prev.filter((u) => u.id !== id));
    }
  }

  const filtered = unlocks.filter((u) => {
    if (!search) return true;
    return `${u.fullName} ${u.schoolName} ${u.phone} ${u.accessCode ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });

  return (
    <div className="space-y-4">
      {errMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-xs font-medium text-red-700">
          {errMsg}
        </div>
      )}

      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            Live Demo Sandbox Unlocks ({filtered.length})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search name, school, phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-56"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={refreshUnlocks}
              disabled={refreshing}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No Live Demo Sandbox unlocks recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Visitor Name</th>
                    <th className="py-2 pr-4">School / College</th>
                    <th className="py-2 pr-4">Mobile Number</th>
                    <th className="py-2 pr-4">Code Used</th>
                    <th className="py-2 pr-4">Unlocked At (IST)</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{u.fullName}</td>
                      <td className="py-3 pr-4 text-slate-700">{u.schoolName}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-800">{u.phone}</td>
                      <td className="py-3 pr-4">
                        {u.accessCode ? (
                          <Badge variant="outline">{u.accessCode}</Badge>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500">{u.unlockedAt}</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={`https://wa.me/91${u.phone}?text=${encodeURIComponent(
                              `Hi ${u.fullName}, hope you liked exploring CampusCore Live Demo for ${u.schoolName}! Let us know if you'd like a live setup.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Delete entry"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
