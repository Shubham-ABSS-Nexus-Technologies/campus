"use client";

import React, { useState } from "react";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export function StudentLmsClient({
  courses,
}: {
  courses: Array<{
    id: string;
    title: string;
    description: string;
    chapters: Array<{
      id: string;
      title: string;
      lessons: Array<{
        id: string;
        title: string;
        contentType: string;
        contentUrl: string | null;
        bodyText: string | null;
        completed: boolean;
      }>;
    }>;
  }>;
}) {
  const [doneMap, setDoneMap] = useState<Record<string, boolean>>({});

  async function markComplete(lessonId: string) {
    const res = await fetch("/api/lms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "MARK_COMPLETE", lessonId }),
    });
    if (res.ok) setDoneMap((prev) => ({ ...prev, [lessonId]: true }));
  }

  return (
    <div className="space-y-6">
      {courses.length === 0 ? (
        <Card><CardContent className="p-6 text-sm text-slate-500">No courses published for your class yet.</CardContent></Card>
      ) : (
        courses.map((c) => {
          const allLessons = c.chapters.flatMap((ch) => ch.lessons);
          const doneCount = allLessons.filter((l) => l.completed || doneMap[l.id]).length;
          const pct = allLessons.length > 0 ? Math.round((doneCount / allLessons.length) * 100) : 0;

          return (
            <Card key={c.id}>
              <CardHeader>
                <div>
                  <CardTitle>{c.title}</CardTitle>
                  <p className="text-xs text-slate-500">{c.description}</p>
                </div>
                <Badge variant="success">{pct}% Complete</Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                {c.chapters.map((ch) => (
                  <div key={ch.id} className="rounded-lg border border-slate-200 p-4 space-y-2.5">
                    <h4 className="font-bold text-sm text-slate-900">{ch.title}</h4>
                    {ch.lessons.map((l) => {
                      const isDone = l.completed || doneMap[l.id];
                      return (
                        <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-sm">
                          <div>
                            <span className="font-medium text-slate-800">{l.title}</span>
                            <Badge variant="outline" className="ml-2">{l.contentType}</Badge>
                            {l.bodyText && <p className="text-xs text-slate-500 mt-0.5">{l.bodyText}</p>}
                          </div>
                          <div className="flex items-center gap-2">
                            {l.contentUrl && (
                              <a
                                href={l.contentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                              >
                                Open <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {isDone ? (
                              <Badge variant="success"><CheckCircle2 className="mr-1 h-3 w-3" /> Done</Badge>
                            ) : (
                              <Button size="sm" variant="outline" onClick={() => markComplete(l.id)}>
                                Mark Complete
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}
