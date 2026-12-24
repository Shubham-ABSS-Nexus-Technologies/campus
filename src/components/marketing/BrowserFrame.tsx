"use client";

import React from "react";
import { Expand, Lock } from "lucide-react";

interface BrowserFrameProps {
  src: string;
  alt: string;
  urlLabel?: string;
  className?: string;
  onZoom?: () => void;
}

export function BrowserFrame({
  src,
  alt,
  urlLabel = "sunrise.campuscore.website",
  className = "",
  onZoom,
}: BrowserFrameProps) {
  return (
    <div
      className={`group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg ${className}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-3.5 py-2">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </div>
        <div className="flex items-center gap-1 rounded-md bg-white px-2.5 py-0.5 text-[10px] font-mono text-slate-500 border border-slate-200 truncate max-w-[220px]">
          <Lock className="h-2.5 w-2.5 text-emerald-600 shrink-0" />
          <span className="truncate">{urlLabel}</span>
        </div>
        {onZoom ? (
          <button
            type="button"
            onClick={onZoom}
            aria-label={`Zoom ${alt}`}
            className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
          >
            <Expand className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span className="w-4" />
        )}
      </div>
      <div
        onClick={onZoom}
        className={`relative overflow-hidden bg-slate-50 ${onZoom ? "cursor-zoom-in" : ""}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="w-full h-auto object-cover transition-transform duration-300 group-hover:scale-[1.015]"
        />
      </div>
    </div>
  );
}
