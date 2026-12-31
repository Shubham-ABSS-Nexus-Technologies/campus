import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EDGE_PUBLIC_CACHE_CONTROL, jsonWithEtag } from "@/lib/http-cache";

const DEFAULT_JOBS = [
  {
    title: "Senior Full-Stack Engineer (Next.js + Prisma)",
    org: "CampusCore Engineering",
    location: "Bengaluru / Remote",
    jobType: "Full-Time",
    summary: "Build high-throughput multi-tenant ERP modules, RBAC engines, and real-time analytics.",
  },
  {
    title: "Campus Onboarding & Success Specialist",
    org: "CampusCore Operations",
    location: "Delhi NCR / Hybrid",
    jobType: "Full-Time",
    summary: "Help CBSE/ICSE schools and universities migrate student data, fee structures, and timetables.",
  },
  {
    title: "Assistant Professor — Computer Science",
    org: "Apex Institute of Technology (Partner)",
    location: "Bengaluru",
    jobType: "Faculty",
    summary: "Teach undergraduate Data Structures, Cloud Systems, and mentor capstone projects.",
  },
  {
    title: "PGT Mathematics & Olympiad Coordinator",
    org: "Sunrise Public School (Partner)",
    location: "New Delhi",
    jobType: "Faculty",
    summary: "Lead senior secondary Mathematics instruction and NEP competency assessments.",
  },
];

const jobSchema = z.object({
  title: z.string().trim().min(3),
  org: z.string().trim().min(2),
  location: z.string().trim().min(2),
  jobType: z.string().trim().min(2).default("Full-Time"),
  summary: z.string().trim().min(10),
});

export async function GET(req: NextRequest) {
  let jobs = await prisma.jobPosting.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  if (jobs.length === 0) {
    const totalCount = await prisma.jobPosting.count();
    if (totalCount === 0) {
      await prisma.jobPosting.createMany({ data: DEFAULT_JOBS });
      jobs = await prisma.jobPosting.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
      });
    }
  }

  return jsonWithEtag(req, { jobs }, { cacheControl: EDGE_PUBLIC_CACHE_CONTROL });
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const parsed = jobSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Please complete all job fields." }, { status: 400 });
    }
    const job = await prisma.jobPosting.create({ data: parsed.data });
    return NextResponse.json({ job }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json(
      { error: "Unauthorized or invalid job payload" },
      { status: msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const { id, isActive } = await req.json();
    const job = await prisma.jobPosting.update({
      where: { id: String(id) },
      data: { isActive: Boolean(isActive) },
    });
    return NextResponse.json({ job });
  } catch {
    return NextResponse.json({ error: "Failed to update job posting" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    await prisma.jobPosting.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete job posting" }, { status: 400 });
  }
}
