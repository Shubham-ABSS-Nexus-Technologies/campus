"use client";

import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { convertImageToWebp } from "@/lib/image-client";

export function FileUploadButton({
  label = "Upload File",
  accept = ".pdf,.png,.jpg,.jpeg,.mp4,.docx",
  onUploaded,
}: {
  label?: string;
  accept?: string;
  onUploaded: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setErr("");
    setUploading(true);

    try {
      const file = await convertImageToWebp(rawFile);
      const metaRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type || "application/octet-stream",
          size: file.size,
        }),
      });
      const meta = await metaRes.json();
      if (!metaRes.ok) {
        setErr(meta.error ?? "Invalid file");
        setUploading(false);
        return;
      }

      if (meta.mode === "S3" && meta.uploadUrl) {
        await fetch(meta.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        onUploaded(meta.publicUrl);
      } else {
        const fd = new FormData();
        fd.append("file", file);
        const upRes = await fetch("/api/upload", { method: "POST", body: fd });
        const upData = await upRes.json();
        if (upRes.ok && upData.publicUrl) {
          onUploaded(upData.publicUrl);
        } else {
          setErr(upData.error ?? "Upload failed");
        }
      }
    } catch {
      setErr("Upload error");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="inline-flex items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-3.5 w-3.5" />
        {uploading ? "Uploading..." : label}
      </Button>
      {err && <span className="text-[11px] text-red-600">{err}</span>}
    </div>
  );
}
