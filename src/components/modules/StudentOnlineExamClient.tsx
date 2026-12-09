"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, Clock, Play } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

interface ExamItem {
  id: string;
  title: string;
  durationMinutes: number;
  totalMarks: number;
  proctoringEnabled: boolean;
  questions: Array<{
    id: string;
    type: string;
    prompt: string;
    options: string[];
    marks: number;
  }>;
  attempt: {
    id: string;
    status: string;
    totalScore: number;
    integrityScore: number;
  } | null;
}

export function StudentOnlineExamClient({ exams }: { exams: ExamItem[] }) {
  const [activeExam, setActiveExam] = useState<ExamItem | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [integrity, setIntegrity] = useState(100);
  const [warning, setWarning] = useState("");

  async function logProctorEvent(attId: string, eventType: string, details: string) {
    const res = await fetch("/api/online-exams", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attemptId: attId, eventType, details }),
    });
    if (res.ok) {
      const data = await res.json();
      setIntegrity(data.integrityScore);
      setWarning(`Proctor Alert: ${details} (Integrity: ${data.integrityScore}%)`);
    }
  }

  async function submitExam(attId: string) {
    const res = await fetch("/api/online-exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SUBMIT_ATTEMPT", attemptId: attId, answers }),
    });
    if (res.ok) {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      window.location.reload();
    }
  }

  useEffect(() => {
    if (!activeExam || !attemptId) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void submitExam(attemptId);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    function onVisChange() {
      if (document.hidden && activeExam?.proctoringEnabled && attemptId) {
        void logProctorEvent(attemptId, "TAB_SWITCH", "Student switched browser tab");
      }
    }

    function onFullscreenChange() {
      if (!document.fullscreenElement && activeExam?.proctoringEnabled && attemptId) {
        void logProctorEvent(attemptId, "FULLSCREEN_EXIT", "Exited fullscreen exam mode");
      }
    }

    document.addEventListener("visibilitychange", onVisChange);
    document.addEventListener("fullscreenchange", onFullscreenChange);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisChange);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExam, attemptId]);

  async function startExam(ex: ExamItem) {
    const res = await fetch("/api/online-exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "START_ATTEMPT", examId: ex.id }),
    });
    const data = await res.json();
    if (res.ok && data.attempt) {
      setAttemptId(data.attempt.id);
      setIntegrity(data.attempt.integrityScore);
      setSecondsLeft(ex.durationMinutes * 60);
      setActiveExam(ex);
      if (ex.proctoringEnabled && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    }
  }

  if (activeExam && attemptId) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = String(secondsLeft % 60).padStart(2, "0");

    return (
      <Card className="border-blue-500">
        <CardHeader className="flex-wrap bg-slate-900 text-white rounded-t-xl">
          <div>
            <CardTitle className="text-white">{activeExam.title}</CardTitle>
            <p className="text-xs text-slate-300">Proctored Mode Active · Integrity: {integrity}%</p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="warning">
              <Clock className="mr-1 h-3.5 w-3.5" /> {mins}:{secs}
            </Badge>
            <Button size="sm" onClick={() => submitExam(attemptId)}>Submit Exam</Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {warning && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
              <ShieldAlert className="h-4 w-4" /> {warning}
            </div>
          )}

          {activeExam.questions.map((q, idx) => (
            <div key={q.id} className="rounded-lg border border-slate-200 p-4 space-y-2.5">
              <p className="text-sm font-semibold text-slate-900">
                Q{idx + 1}. {q.prompt} <span className="text-xs text-slate-400">({q.marks}m)</span>
              </p>
              {q.type === "MCQ" ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, oIdx) => (
                    <label key={oIdx} className="flex items-center gap-2 rounded border border-slate-200 p-2 text-xs cursor-pointer hover:bg-slate-50">
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id] === oIdx}
                        onChange={() => setAnswers({ ...answers, [q.id]: oIdx })}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <textarea
                  rows={3}
                  placeholder="Write your answer..."
                  value={String(answers[q.id] ?? "")}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 p-2 text-xs"
                />
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {exams.map((ex) => (
        <Card key={ex.id}>
          <CardHeader>
            <div>
              <CardTitle>{ex.title}</CardTitle>
              <p className="text-xs text-slate-500">
                {ex.questions.length} Questions · {ex.durationMinutes} mins · {ex.totalMarks} Marks
              </p>
            </div>
            {ex.proctoringEnabled && <Badge variant="default">Proctored</Badge>}
          </CardHeader>
          <CardContent>
            {ex.attempt && ex.attempt.status !== "IN_PROGRESS" ? (
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 p-3 text-xs">
                <span className="font-semibold text-emerald-900">
                  Score: {ex.attempt.totalScore} / {ex.totalMarks}
                </span>
                <Badge variant="success">Integrity: {ex.attempt.integrityScore}%</Badge>
              </div>
            ) : (
              <Button size="sm" onClick={() => startExam(ex)}>
                <Play className="h-4 w-4" /> Start Online Exam
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
