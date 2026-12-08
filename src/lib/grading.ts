/**
 * CBSE / ICSE 8-point grading & NEP 2020 Holistic Progress calculation helpers
 */

export function calculateCbseGrade(percentage: number): string {
  if (percentage >= 91) return "A1";
  if (percentage >= 81) return "A2";
  if (percentage >= 71) return "B1";
  if (percentage >= 61) return "B2";
  if (percentage >= 51) return "C1";
  if (percentage >= 41) return "C2";
  if (percentage >= 33) return "D";
  return "E";
}

export function getGradeRemarks(grade: string): string {
  switch (grade) {
    case "A1":
      return "Outstanding";
    case "A2":
      return "Excellent";
    case "B1":
      return "Very Good";
    case "B2":
      return "Good";
    case "C1":
      return "Fair";
    case "C2":
      return "Satisfactory";
    case "D":
      return "Needs Improvement";
    default:
      return "Essential Repeat";
  }
}

export function computeStudentResultSummary(
  marks: Array<{ totalMarks: number | null; maxMarks: number; isAbsent: boolean }>
) {
  const valid = marks.filter((m) => !m.isAbsent && m.totalMarks !== null);
  const totalObtained = valid.reduce((acc, m) => acc + (m.totalMarks ?? 0), 0);
  const totalMax = marks.reduce((acc, m) => acc + m.maxMarks, 0);
  const percentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(2)) : 0;
  const overallGrade = calculateCbseGrade(percentage);
  return {
    totalObtained,
    totalMax,
    percentage,
    overallGrade,
    remarks: getGradeRemarks(overallGrade),
  };
}
