"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface StudentTabItem {
  id: string;
  label: string;
  badge?: string | number;
}

export function StudentTabs({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: StudentTabItem[];
  activeTab: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="border-b border-slate-200 overflow-x-auto">
      <nav className="flex gap-1 min-w-max" aria-label="Section tabs">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={cn(
                "flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer",
                isActive
                  ? "border-red-600 text-red-600"
                  : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
              )}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    isActive
                      ? "bg-red-50 text-red-700"
                      : "bg-slate-100 text-slate-600"
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
