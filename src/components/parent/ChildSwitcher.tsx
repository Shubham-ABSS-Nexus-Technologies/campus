"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/primitives";

export interface ChildOption {
  id: string;
  name: string;
  classLabel: string;
  rollNumber: number;
}

export function ChildSwitcher({
  childrenList,
  activeChildId,
}: {
  childrenList: ChildOption[];
  activeChildId: string | null;
}) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  if (childrenList.length === 0) return null;

  async function selectChild(studentId: string) {
    setSwitching(true);
    try {
      const res = await fetch("/api/parent/select-child", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setSwitching(false);
    }
  }

  const active = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
          <Users className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Ward Profile
          </p>
          <p className="text-sm font-bold text-slate-900">
            {active.name}{" "}
            <Badge variant="outline" className="ml-1.5">
              {active.classLabel} · Roll #{active.rollNumber}
            </Badge>
          </p>
        </div>
      </div>

      {childrenList.length > 1 && (
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Switch Child:</span>
          <select
            disabled={switching}
            value={active.id}
            onChange={(e) => selectChild(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20"
          >
            {childrenList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.classLabel})
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
