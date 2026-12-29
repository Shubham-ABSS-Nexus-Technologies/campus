import { NextRequest, NextResponse } from "next/server";
import { claimAndProcessJobs } from "@/lib/queue";
import { logError, observeApi } from "@/lib/logger";

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/cron/process-jobs", method: "POST" }, async () => {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const auth = req.headers.get("authorization") ?? "";
    if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? "10")));
      const summary = await claimAndProcessJobs(limit);
      return NextResponse.json({ ok: true, ...summary });
    } catch (err) {
      logError({
        event: "cron_process_jobs_failed",
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json({ error: "Job worker failed" }, { status: 500 });
    }
  });
}
