import { prisma } from "./prisma";
import { getCachedSchoolById } from "./tenant-cache";
import {
  getPlanSpec,
  isModuleEnabledForTenant,
  SAAS_MODULE_CATALOG,
  type SaasModuleKey,
} from "./plan-config";

export * from "./plan-config";

export async function assertSchoolModuleEnabled(
  schoolId: string,
  moduleKey: SaasModuleKey
): Promise<{ ok: true } | { ok: false; error: string }> {
  const school = await getCachedSchoolById(schoolId);
  if (!school) return { ok: true };
  if (isModuleEnabledForTenant(school, moduleKey)) {
    return { ok: true };
  }
  const meta = SAAS_MODULE_CATALOG.find((m) => m.key === moduleKey);
  return {
    ok: false,
    error: `Plan Upgrade Required: "${meta?.label ?? moduleKey}" module aapke current ${school.subscriptionPlan} plan me enabled nahi hai. Admin → Billing & Plan ya Super Admin se activate karein.`,
  };
}

export async function checkStudentSeatLimit(schoolId: string, incomingCount = 1) {
  const [school, activeStudents] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { subscriptionPlan: true, studentCap: true, institutionType: true },
    }),
    prisma.studentProfile.count({ where: { schoolId, status: "ACTIVE" } }),
  ]);

  const plan = getPlanSpec(
    school?.subscriptionPlan,
    school?.institutionType === "COLLEGE" ? "COLLEGE" : "SCHOOL"
  );
  const maxStudents =
    typeof school?.studentCap === "number" && school.studentCap > 0
      ? school.studentCap
      : plan.maxStudents;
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
