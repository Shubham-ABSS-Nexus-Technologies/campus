import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { enqueueJob, type JobType } from "@/lib/queue";
import { observeApi } from "@/lib/logger";

const ALLOWED_TYPES = new Set<JobType>(["BULK_FEE_REMINDERS", "TENANT_DIGEST"]);

export async function GET(req: NextRequest) {
  return observeApi({ route: "/api/jobs/status", method: "GET" }, async () => {
    try {
      const session = await getSession();
      if (
        !session ||
        (session.role !== Role.SCHOOL_ADMIN &&
          session.role !== Role.ACCOUNTANT &&
          !hasActivePermission(session, "fees.collect"))
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const schoolId = assertTenantId(session.schoolId);
      const id = req.nextUrl.searchParams.get("id");

      if (id) {
        const job = await prisma.backgroundJob.findFirst({
          where: { id, schoolId },
        });
        if (!job) {
          return NextResponse.json({ error: "Job not found" }, { status: 404 });
        }
        return NextResponse.json({ job });
      }

      const jobs = await prisma.backgroundJob.findMany({
        where: { schoolId },
        orderBy: { createdAt: "desc" },
        take: 25,
      });
      return NextResponse.json({ jobs });
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  });
}

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/jobs/status", method: "POST" }, async () => {
    try {
      const session = await getSession();
      if (
        !session ||
        (session.role !== Role.SCHOOL_ADMIN &&
          session.role !== Role.ACCOUNTANT &&
          !hasActivePermission(session, "fees.collect"))
      ) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const schoolId = assertTenantId(session.schoolId);
      const body = await req.json();
      const type = String(body?.type ?? "").trim() as JobType;

      if (!ALLOWED_TYPES.has(type)) {
        return NextResponse.json({ error: "Unsupported background job type" }, { status: 400 });
      }

      const job = await enqueueJob({
        schoolId,
        userId: session.userId,
        type,
        payload: typeof body?.payload === "object" && body.payload ? body.payload : {},
      });

      return NextResponse.json({ job }, { status: 202 });
    } catch {
      return NextResponse.json({ error: "Failed to enqueue background job" }, { status: 400 });
    }
  });
}
