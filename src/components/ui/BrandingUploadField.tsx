"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Button, Input } from "@/components/ui/primitives";
import { convertImageToWebp } from "@/lib/image-client";

interface BrandingUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  previewClassName?: string;
  placeholder?: string;
}

export function BrandingUploadField({
  label,
  value,
  onChange,
  previewClassName = "h-12 w-12 object-contain",
  placeholder = "https://... or upload image",
}: BrandingUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setError("");
    setUploading(true);
    try {
      const file = await convertImageToWebp(rawFile, { maxDimension: 1200, quality: 0.86 });
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/branding", {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error ?? "Upload failed");
        return;
      }
      onChange(data.url);
    } catch {
      setError("Network error during upload");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-slate-600">{label}</label>
      <div className="flex items-center gap-2">
        <Input
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          ref={inputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="shrink-0"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ImagePlus className="h-3.5 w-3.5" />
          )}
          {uploading ? "Uploading..." : "Upload"}
        </Button>
      </div>
      {error && <p className="text-[11px] font-medium text-red-600">{error}</p>}
      {value && (
        <div className="relative inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt={label} loading="lazy" decoding="async" className={`rounded ${previewClassName}`} />
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={`Remove ${label}`}
            className="rounded-full bg-white p-1 text-slate-500 shadow-xs hover:text-red-600 cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
