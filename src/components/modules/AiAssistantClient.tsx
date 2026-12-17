"use client";

import React, { useState } from "react";
import { Copy, Printer, Sparkles } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface HistoryRow {
  id: string;
  feature: string;
  provider: string;
  content: string;
  createdAt: string;
}

export function AiAssistantClient({ initialHistory }: { initialHistory: HistoryRow[] }) {
  const [mode, setMode] = useState<"QUESTION_PAPER" | "LESSON_PLAN" | "CIRCULAR">("QUESTION_PAPER");
  const [subject, setSubject] = useState("Mathematics");
  const [className, setClassName] = useState("Class 10");
  const [topic, setTopic] = useState("Quadratic Equations");
  const [extra, setExtra] = useState("Medium");
  const [output, setOutput] = useState("");
  const [provider, setProvider] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setCopied(false);
    try {
      const payload =
        mode === "LESSON_PLAN"
          ? { subject, chapter: topic, duration: "45 mins", objectives: extra }
          : mode === "CIRCULAR"
          ? { topic, audience: className, tone: extra }
          : { subject, className, topic, difficulty: extra, totalMarks: "50" };

      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, payload }),
      });
      const data = await res.json();
      if (res.ok) {
        setOutput(data.content ?? "");
        setProvider(data.provider ?? "");
      }
    } finally {
      setLoading(false);
    }
  }

  async function copyOutput() {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button variant={mode === "QUESTION_PAPER" ? "default" : "outline"} onClick={() => setMode("QUESTION_PAPER")}>
          Question Paper / Worksheet
        </Button>
        <Button variant={mode === "LESSON_PLAN" ? "default" : "outline"} onClick={() => setMode("LESSON_PLAN")}>
          Lesson Plan Builder
        </Button>
        <Button variant={mode === "CIRCULAR" ? "default" : "outline"} onClick={() => setMode("CIRCULAR")}>
          Circular / Notice Writer
        </Button>
      </div>

      <Card className="print:hidden">
        <CardHeader><CardTitle>AI Co-Pilot Input</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={generate} className="grid gap-3 sm:grid-cols-2">
            {mode !== "CIRCULAR" && (
              <Input placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
            )}
            <Input
              placeholder={mode === "CIRCULAR" ? "Target Audience (e.g. Parents)" : "Class / Batch"}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              required
            />
            <Input
              placeholder={mode === "LESSON_PLAN" ? "Chapter Name" : "Topic / Occasion"}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
            />
            {mode === "QUESTION_PAPER" ? (
              <Select value={extra} onChange={(e) => setExtra(e.target.value)}>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </Select>
            ) : (
              <Input
                placeholder={mode === "LESSON_PLAN" ? "Learning Objectives" : "Tone (Formal / Warm)"}
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
              />
            )}
            <Button type="submit" disabled={loading} className="sm:col-span-2">
              <Sparkles className="h-4 w-4" />
              {loading ? "Generating..." : "Generate with AI Co-Pilot"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {output && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle>Generated Output</CardTitle>
                {provider && <Badge variant="outline">{provider}</Badge>}
              </div>
              <div className="flex gap-2 print:hidden">
                <Button size="sm" variant="outline" onClick={copyOutput}>
                  <Copy className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-relaxed">{output}</pre>
          </CardContent>
        </Card>
      )}

      <Card className="print:hidden">
        <CardHeader><CardTitle>Recent Generation History ({initialHistory.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {initialHistory.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No AI generations logged yet.</p>
          ) : (
            initialHistory.map((h) => (
              <div key={h.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900">{h.feature}</span>
                  <span className="ml-2 text-slate-500">{new Date(h.createdAt).toLocaleString("en-IN")}</span>
                  <p className="truncate text-slate-600 mt-0.5">{h.content.slice(0, 120)}...</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setOutput(h.content)}>Load</Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
