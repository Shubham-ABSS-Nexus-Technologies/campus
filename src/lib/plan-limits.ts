import { prisma } from "./prisma";

export interface PlanSpec {
  code: "STARTER" | "PRO" | "ENTERPRISE";
  name: string;
  priceMonthlyInr: number;
  maxStudents: number;
  features: string[];
}

export const SAAS_PLANS: Record<string, PlanSpec> = {
  STARTER: {
    code: "STARTER",
    name: "Starter",
    priceMonthlyInr: 2999,
    maxStudents: 250,
    features: ["Up to 250 Students", "Attendance & Report Cards", "Fee Invoices & Receipts", "Parent & Student Portals"],
  },
  PRO: {
    code: "PRO",
    name: "Pro",
    priceMonthlyInr: 6999,
    maxStudents: 1500,
    features: ["Up to 1,500 Students", "Library, Transport & Hostel", "AI Co-Pilot & Online Exams", "Tally Export & Bulk CSV"],
  },
  GROWTH: {
    code: "PRO",
    name: "Pro (Growth)",
    priceMonthlyInr: 6999,
    maxStudents: 1500,
    features: ["Up to 1,500 Students", "Library, Transport & Hostel", "AI Co-Pilot & Online Exams", "Tally Export & Bulk CSV"],
  },
  ENTERPRISE: {
    code: "ENTERPRISE",
    name: "Enterprise",
    priceMonthlyInr: 14999,
    maxStudents: 100000,
    features: ["Unlimited Students", "Multi-Branch Group Overview", "Placements (TPO) & HR Payroll", "Priority SLA & Custom CDN"],
  },
};

export function getPlanSpec(planCode?: string | null): PlanSpec {
  const key = String(planCode ?? "STARTER").toUpperCase();
  return SAAS_PLANS[key] ?? SAAS_PLANS.STARTER;
}

export async function checkStudentSeatLimit(schoolId: string, incomingCount = 1) {
  const [school, activeStudents] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { subscriptionPlan: true, studentCap: true },
    }),
    prisma.studentProfile.count({ where: { schoolId, status: "ACTIVE" } }),
  ]);

  const plan = getPlanSpec(school?.subscriptionPlan);
  const maxStudents = Math.max(school?.studentCap ?? plan.maxStudents, plan.maxStudents);
  const allowed = activeStudents + incomingCount <= maxStudents;

  return {
    allowed,
    activeStudents,
    maxStudents,
    planTier: plan.code,
    message: allowed
      ? "OK"
      : `Student seat limit reached (${activeStudents}/${maxStudents} on ${plan.name} plan). Please upgrade your plan in Billing & Plan.`,
  };
}
