"use client";

import React, { useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { useDebounce } from "@/hooks/useDebounce";

interface LogRow {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
  previousData: string | null;
  newData: string | null;
  createdAt: string;
}

export function AuditLogsClient({ logs }: { logs: LogRow[] }) {
  const [entityFilter, setEntityFilter] = useState("");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 200);

  const entityTypes = Array.from(new Set(logs.map((l) => l.entityType)));
  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return logs.filter((l) => {
      const matchType = !entityFilter || l.entityType === entityFilter;
      const matchSearch =
        !q || `${l.actor} ${l.entityType} ${l.reason}`.toLowerCase().includes(q);
      return matchType && matchSearch;
    });
  }, [logs, entityFilter, debouncedSearch]);

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-blue-600" />
          Audit Trail ({filtered.length})
        </CardTitle>
        <div className="flex gap-2">
          <Input placeholder="Search actor or entity..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-48" />
          <Select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)} className="w-48">
            <option value="">All Entities</option>
            {entityTypes.map((et) => <option key={et} value={et}>{et}</option>)}
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Entity</th>
                <th className="py-2">Before / After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 pr-4 font-mono text-slate-500">{l.createdAt.slice(0, 19).replace("T", " ")}</td>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{l.actor}</td>
                  <td className="py-2.5 pr-4"><Badge variant="outline">{l.action}</Badge></td>
                  <td className="py-2.5 pr-4 font-mono">{l.entityType}</td>
                  <td className="py-2.5 font-mono text-[11px] text-slate-600 max-w-md truncate">
                    {l.previousData ? `Prev: ${l.previousData} → ` : ""}
                    {l.newData ?? l.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
