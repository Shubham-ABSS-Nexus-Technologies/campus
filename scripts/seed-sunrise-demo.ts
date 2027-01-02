import {
  AttendanceStatus,
  BoardType,
  DayOfWeek,
  ExpenseCategory,
  FeeFrequency,
  Gender,
  InvoiceStatus,
  LibraryIssueStatus,
  PaymentMethod,
  PaymentStatus,
  PayrollStatus,
  PrismaClient,
  Role,
  SubjectType,
} from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { encryptField } from "../src/lib/crypto";
import { ROLE_PRESETS_25 } from "../src/lib/role-presets";

const prisma = new PrismaClient();

function calcCbseGrade(pct: number): string {
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  return "E";
}

function getPastWorkingDates(count: number): Date[] {
  const dates: Date[] = [];
  const cursor = new Date("2026-12-26T00:00:00.000Z"); // Start before Sunday 2026-12-27
  while (dates.length < count) {
    if (cursor.getUTCDay() !== 0) {
      dates.push(new Date(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return dates;
}

async function main() {
  console.log("Enriching Sunrise Public School (sunrise) live demo data...");
  const passwordHash = await hashPassword(require("crypto").randomBytes(24).toString("base64url"));

  // 1. Upsert Sunrise School with all demo modules enabled
  const school = await prisma.school.upsert({
    where: { slug: "sunrise" },
    update: {
      name: "Sunrise Public School",
      isActive: true,
      institutionType: "SCHOOL",
      attendanceMode: "DAILY",
      hasHostel: true,
      hasTransport: true,
      hasLibrary: true,
      hasOnlineExam: true,
      hasClubs: true,
      hasPlacements: false,
      hasCourseRegistration: false,
      timetablePeriodsPerDay: 6,
      timetableStartTime: "08:00",
      timetablePeriodMinutes: 45,
      lunchAfterPeriod: 4,
      lunchDurationMinutes: 45,
      enabledModules: [
        "ACADEMICS",
        "ADMISSIONS",
        "ATTENDANCE",
        "FEES",
        "EXAMS",
        "COMMUNICATION",
        "ONLINE_PAYMENTS",
        "TRANSPORT",
        "LIBRARY",
        "PAYROLL",
        "HOSTEL",
        "ONLINE_EXAMS",
        "PLACEMENTS",
        "AI_ASSISTANT",
        "BIOMETRIC",
        "MULTI_BRANCH",
      ],
    },
    create: {
      name: "Sunrise Public School",
      slug: "sunrise",
      board: BoardType.CBSE,
      affiliationNo: "CBSE-2730999",
      email: "info@sunrise.com",
      phone: "+91-11-45678900",
      address: "Plot 14, Sector 18, Dwarka",
      city: "New Delhi",
      state: "Delhi",
      pincode: "110075",
      subscriptionPlan: "ENTERPRISE",
      studentCap: 2500,
      institutionType: "SCHOOL",
      attendanceMode: "DAILY",
      hasHostel: true,
      hasTransport: true,
      hasLibrary: true,
      hasOnlineExam: true,
      hasClubs: true,
      hasPlacements: false,
      hasCourseRegistration: false,
      timetablePeriodsPerDay: 6,
      timetableStartTime: "08:00",
      timetablePeriodMinutes: 45,
      lunchAfterPeriod: 4,
      lunchDurationMinutes: 45,
      enabledModules: [
        "ACADEMICS",
        "ADMISSIONS",
        "ATTENDANCE",
        "FEES",
        "EXAMS",
        "COMMUNICATION",
        "ONLINE_PAYMENTS",
        "TRANSPORT",
        "LIBRARY",
        "PAYROLL",
        "HOSTEL",
        "ONLINE_EXAMS",
        "PLACEMENTS",
        "AI_ASSISTANT",
        "BIOMETRIC",
        "MULTI_BRANCH",
      ],
    },
  });

  // 2. Academic Year 2026-2027
  const academicYear = await prisma.academicYear.upsert({
    where: { schoolId_name: { schoolId: school.id, name: "2026-2027" } },
    update: { isCurrent: true },
    create: {
      schoolId: school.id,
      name: "2026-2027",
      startDate: new Date("2026-04-01"),
      endDate: new Date("2027-03-31"),
      isCurrent: true,
    },
  });

  // 3. Ensure 25 RBAC Role Definitions exist for Sunrise
  const roleMap: Record<string, string> = {};
  for (const preset of ROLE_PRESETS_25) {
    const rd = await prisma.roleDefinition.upsert({
      where: { schoolId_code: { schoolId: school.id, code: preset.code } },
      update: {
        displayName: preset.displayName,
        tier: preset.tier,
        scope: preset.scope,
        permissions: preset.permissions,
      },
      create: {
        schoolId: school.id,
        code: preset.code,
        displayName: preset.displayName,
        tier: preset.tier,
        scope: preset.scope,
        isEnabled: preset.defaultEnabled,
        isSystemPreset: true,
        permissions: preset.permissions,
      },
    });
    roleMap[preset.code] = rd.id;
  }

  // 4. ClassLevels (Classes 8, 9, 10, 11, 12 + standard K-12)
  const classNames = [
    { name: "Nursery", order: -2 },
    { name: "LKG", order: -1 },
    { name: "UKG", order: 0 },
    ...Array.from({ length: 12 }, (_, i) => ({ name: `Class ${i + 1}`, order: i + 1 })),
  ];
  const classMap: Record<string, string> = {};
  for (const c of classNames) {
    const cl = await prisma.classLevel.upsert({
      where: { schoolId_name: { schoolId: school.id, name: c.name } },
      update: {},
      create: { schoolId: school.id, name: c.name, displayOrder: c.order },
    });
    classMap[c.name] = cl.id;
  }

  // 5. Core Admin Account + 10 Teachers + 8 Operations Staff (Total 18 Staff with StaffProfile)
  const adminUser = await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "admin@sunrise.com" } },
    update: {},
    create: {
      schoolId: school.id,
      email: "admin@sunrise.com",
      name: "Dr. Sunita Sharma (Principal)",
      passwordHash,
      role: Role.SCHOOL_ADMIN,
      phone: "+91-9811100001",
    },
  });

  const teacherSeeds = [
    {
      email: "teacher@sunrise.com",
      name: "Rajesh Verma",
      phone: "+91-9811100002",
      code: "SR-TCH-001",
      designation: "PGT Mathematics",
      department: "Mathematics",
      qualification: "M.Sc. Maths, B.Ed.",
      salary: 58000,
      roleCode: "CLASS_TEACHER",
    },
    {
      email: "science.teacher@sunrise.com",
      name: "Priya Nair",
      phone: "+91-9811100099",
      code: "SR-TCH-002",
      designation: "TGT Science",
      department: "Science",
      qualification: "M.Sc. Physics, B.Ed.",
      salary: 52000,
      roleCode: "CLASS_TEACHER",
    },
    {
      email: "english.teacher@sunrise.com",
      name: "Kavita Iyer",
      phone: "+91-9811100103",
      code: "SR-TCH-003",
      designation: "PGT English",
      department: "Languages",
      qualification: "M.A. English, B.Ed.",
      salary: 54000,
      roleCode: "SUBJECT_TEACHER",
    },
    {
      email: "sst.teacher@sunrise.com",
      name: "Manoj Tiwari",
      phone: "+91-9811100104",
      code: "SR-TCH-004",
      designation: "TGT Social Studies",
      department: "Humanities",
      qualification: "M.A. History, B.Ed.",
      salary: 48000,
      roleCode: "SUBJECT_TEACHER",
    },
    {
      email: "cs.teacher@sunrise.com",
      name: "Siddharth Rao",
      phone: "+91-9811100105",
      code: "SR-TCH-005",
      designation: "PGT Computer Science",
      department: "Computer Science",
      qualification: "M.Tech CS",
      salary: 56000,
      roleCode: "SUBJECT_TEACHER",
    },
    {
      email: "hindi.teacher@sunrise.com",
      name: "Sunita Mishra",
      phone: "+91-9811100106",
      code: "SR-TCH-006",
      designation: "TGT Hindi",
      department: "Languages",
      qualification: "M.A. Hindi, B.Ed.",
      salary: 46000,
      roleCode: "SUBJECT_TEACHER",
    },
    {
      email: "physics.teacher@sunrise.com",
      name: "Dr. Arvind Joshi",
      phone: "+91-9811100107",
      code: "SR-TCH-007",
      designation: "PGT Physics & HoD",
      department: "Science",
      qualification: "Ph.D. Physics",
      salary: 64000,
      roleCode: "HOD",
    },
    {
      email: "chemistry.teacher@sunrise.com",
      name: "Neha Kulkarni",
      phone: "+91-9811100108",
      code: "SR-TCH-008",
      designation: "PGT Chemistry",
      department: "Science",
      qualification: "M.Sc. Chemistry, B.Ed.",
      salary: 60000,
      roleCode: "SUBJECT_TEACHER",
    },
    {
      email: "biology.teacher@sunrise.com",
      name: "Dr. Pooja Menon",
      phone: "+91-9811100109",
      code: "SR-TCH-009",
      designation: "PGT Biology",
      department: "Science",
      qualification: "M.Sc. Botany, B.Ed.",
      salary: 59000,
      roleCode: "SUBJECT_TEACHER",
    },
    {
      email: "sports.teacher@sunrise.com",
      name: "Vikrant Singh Rathore",
      phone: "+91-9811100110",
      code: "SR-TCH-010",
      designation: "Physical Education & Sports",
      department: "Sports & Co-Curricular",
      qualification: "M.P.Ed.",
      salary: 45000,
      roleCode: "SUBJECT_TEACHER",
    },
  ];

  const teacherStaffList: Array<{ id: string; userId: string; name: string; salary: number; email: string }> = [];

  for (const t of teacherSeeds) {
    const user = await prisma.user.upsert({
      where: { schoolId_email: { schoolId: school.id, email: t.email } },
      update: {},
      create: {
        schoolId: school.id,
        email: t.email,
        name: t.name,
        phone: t.phone,
        passwordHash,
        role: Role.TEACHER,
        isActive: true,
      },
    });

    const staff = await prisma.staffProfile.upsert({
      where: { userId: user.id },
      update: {
        salaryEncrypted: encryptField(String(t.salary)),
      },
      create: {
        schoolId: school.id,
        userId: user.id,
        employeeCode: t.code,
        designation: t.designation,
        department: t.department,
        qualification: t.qualification,
        joiningDate: new Date("2023-04-01"),
        salaryEncrypted: encryptField(String(t.salary)),
      },
    });

    if (roleMap[t.roleCode]) {
      await prisma.userRoleAssignment.upsert({
        where: { userId_roleDefId: { userId: user.id, roleDefId: roleMap[t.roleCode] } },
        update: {},
        create: {
          schoolId: school.id,
          userId: user.id,
          roleDefId: roleMap[t.roleCode],
          branchId: school.id,
          isPrimary: true,
        },
      });
    }

    teacherStaffList.push({ id: staff.id, userId: user.id, name: t.name, salary: t.salary, email: t.email });
  }

  // Operations & Non-Teaching Staff (Accountant, Gatekeeper, Warden, Librarian, Receptionist, Nurse, Driver, Lab Asst)
  const opsStaffSeeds = [
    { email: "accountant@sunrise.com", name: "Vikram Malhotra", baseRole: Role.ACCOUNTANT, roleCode: "ACCOUNTANT", phone: "+91-9811100003", code: "SR-STF-001", designation: "Senior Accountant", dept: "Accounts & Finance", salary: 55000 },
    { email: "gatekeeper@sunrise.com", name: "Ramesh Singh", baseRole: Role.GATEKEEPER, roleCode: "SECURITY_SUPPORT", phone: "+91-9811100004", code: "SR-STF-002", designation: "Chief Security Officer", dept: "Campus Security", salary: 28000 },
    { email: "warden@sunrise.com", name: "Suresh Tiwari (Hostel Warden)", baseRole: Role.TEACHER, roleCode: "WARDEN", phone: "+91-9811100201", code: "SR-STF-003", designation: "Chief Hostel Warden", dept: "Hostel & Boarding", salary: 38000 },
    { email: "librarian@sunrise.com", name: "Alok Sen (Librarian)", baseRole: Role.TEACHER, roleCode: "LIBRARIAN", phone: "+91-9811100202", code: "SR-STF-004", designation: "Head Librarian", dept: "Library", salary: 36000 },
    { email: "receptionist@sunrise.com", name: "Pooja Malhotra (Front Desk)", baseRole: Role.ACCOUNTANT, roleCode: "RECEPTIONIST", phone: "+91-9811100203", code: "SR-STF-005", designation: "Front Desk & Admissions", dept: "Administration", salary: 32000 },
    { email: "nurse@sunrise.com", name: "Sister Anita Roy (Nurse)", baseRole: Role.TEACHER, roleCode: "NURSE", phone: "+91-9811100204", code: "SR-STF-006", designation: "School Health Nurse", dept: "Infirmary", salary: 34000 },
    { email: "driver@sunrise.com", name: "Mahesh Yadav (Bus Driver)", baseRole: Role.GATEKEEPER, roleCode: "DRIVER", phone: "+91-9810098100", code: "SR-STF-007", designation: "Senior Bus Captain", dept: "Transport", salary: 26000 },
    { email: "lab@sunrise.com", name: "Deepak Kumar (Lab Assistant)", baseRole: Role.TEACHER, roleCode: "LAB_ASSISTANT", phone: "+91-9811100206", code: "SR-STF-008", designation: "Science Lab Assistant", dept: "Science Labs", salary: 30000 },
  ];

  const allStaffForPayroll: Array<{ id: string; salary: number }> = teacherStaffList.map((t) => ({
    id: t.id,
    salary: t.salary,
  }));

  let accountantUserId = adminUser.id;
  let librarianUserId = adminUser.id;

  for (const os of opsStaffSeeds) {
    const user = await prisma.user.upsert({
      where: { schoolId_email: { schoolId: school.id, email: os.email } },
      update: {},
      create: {
        schoolId: school.id,
        email: os.email,
        name: os.name,
        phone: os.phone,
        passwordHash,
        role: os.baseRole,
        isActive: true,
      },
    });
    if (os.email === "accountant@sunrise.com") accountantUserId = user.id;
    if (os.email === "librarian@sunrise.com") librarianUserId = user.id;

    const staff = await prisma.staffProfile.upsert({
      where: { userId: user.id },
      update: { salaryEncrypted: encryptField(String(os.salary)) },
      create: {
        schoolId: school.id,
        userId: user.id,
        employeeCode: os.code,
        designation: os.designation,
        department: os.dept,
        qualification: "Graduate",
        joiningDate: new Date("2023-06-01"),
        salaryEncrypted: encryptField(String(os.salary)),
      },
    });

    if (roleMap[os.roleCode]) {
      await prisma.userRoleAssignment.upsert({
        where: { userId_roleDefId: { userId: user.id, roleDefId: roleMap[os.roleCode] } },
        update: {},
        create: {
          schoolId: school.id,
          userId: user.id,
          roleDefId: roleMap[os.roleCode],
          branchId: school.id,
          isPrimary: true,
        },
      });
    }

    allStaffForPayroll.push({ id: staff.id, salary: os.salary });
  }

  // 6. Active Sections Across Classes 8, 9, 10-A, 10-B, 11, 12
  const sectionConfigs = [
    { className: "Class 8", secName: "A", teacherIdx: 3 },
    { className: "Class 9", secName: "A", teacherIdx: 2 },
    { className: "Class 10", secName: "A", teacherIdx: 0 },
    { className: "Class 10", secName: "B", teacherIdx: 1 },
    { className: "Class 11", secName: "A", teacherIdx: 6 },
    { className: "Class 12", secName: "A", teacherIdx: 7 },
  ];

  const sectionMap: Record<string, string> = {};
  for (const cfg of sectionConfigs) {
    const classLevelId = classMap[cfg.className];
    const sec = await prisma.section.upsert({
      where: {
        schoolId_academicYearId_classLevelId_name: {
          schoolId: school.id,
          academicYearId: academicYear.id,
          classLevelId,
          name: cfg.secName,
        },
      },
      update: { classTeacherId: teacherStaffList[cfg.teacherIdx]?.id ?? null },
      create: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        classLevelId,
        name: cfg.secName,
        capacity: 40,
        classTeacherId: teacherStaffList[cfg.teacherIdx]?.id ?? null,
      },
    });
    sectionMap[`${cfg.className}-${cfg.secName}`] = sec.id;
  }

  // 7. Subjects & ClassSubject Allocations
  const subjectSeeds = [
    { name: "Mathematics", code: "MATH-101", type: SubjectType.CORE, teacherIdx: 0 },
    { name: "Science", code: "SCI-102", type: SubjectType.CORE, teacherIdx: 1 },
    { name: "English", code: "ENG-103", type: SubjectType.CORE, teacherIdx: 2 },
    { name: "Social Studies", code: "SST-104", type: SubjectType.CORE, teacherIdx: 3 },
    { name: "Computer Science", code: "CS-105", type: SubjectType.ELECTIVE, teacherIdx: 4 },
    { name: "Hindi", code: "HIN-106", type: SubjectType.CORE, teacherIdx: 5 },
    { name: "Physics", code: "PHY-111", type: SubjectType.CORE, teacherIdx: 6 },
    { name: "Chemistry", code: "CHEM-112", type: SubjectType.CORE, teacherIdx: 7 },
  ];

  const subjectMap: Record<string, string> = {};
  for (const s of subjectSeeds) {
    const sub = await prisma.subject.upsert({
      where: { schoolId_code: { schoolId: school.id, code: s.code } },
      update: {},
      create: { schoolId: school.id, name: s.name, code: s.code, type: s.type },
    });
    subjectMap[s.code] = sub.id;
  }

  const classSubjectBindings: Array<{ className: string; code: string; teacherIdx: number }> = [
    { className: "Class 8", code: "MATH-101", teacherIdx: 0 },
    { className: "Class 8", code: "SCI-102", teacherIdx: 1 },
    { className: "Class 8", code: "ENG-103", teacherIdx: 2 },
    { className: "Class 8", code: "SST-104", teacherIdx: 3 },
    { className: "Class 9", code: "MATH-101", teacherIdx: 0 },
    { className: "Class 9", code: "SCI-102", teacherIdx: 1 },
    { className: "Class 9", code: "ENG-103", teacherIdx: 2 },
    { className: "Class 9", code: "HIN-106", teacherIdx: 5 },
    { className: "Class 10", code: "MATH-101", teacherIdx: 0 },
    { className: "Class 10", code: "SCI-102", teacherIdx: 1 },
    { className: "Class 10", code: "ENG-103", teacherIdx: 2 },
    { className: "Class 10", code: "SST-104", teacherIdx: 3 },
    { className: "Class 10", code: "CS-105", teacherIdx: 4 },
    { className: "Class 11", code: "PHY-111", teacherIdx: 6 },
    { className: "Class 11", code: "CHEM-112", teacherIdx: 7 },
    { className: "Class 11", code: "MATH-101", teacherIdx: 0 },
    { className: "Class 11", code: "ENG-103", teacherIdx: 2 },
    { className: "Class 12", code: "PHY-111", teacherIdx: 6 },
    { className: "Class 12", code: "CHEM-112", teacherIdx: 7 },
    { className: "Class 12", code: "CS-105", teacherIdx: 4 },
  ];

  for (const b of classSubjectBindings) {
    await prisma.classSubject.upsert({
      where: {
        schoolId_classLevelId_subjectId: {
          schoolId: school.id,
          classLevelId: classMap[b.className],
          subjectId: subjectMap[b.code],
        },
      },
      update: { teacherId: teacherStaffList[b.teacherIdx].id },
      create: {
        schoolId: school.id,
        classLevelId: classMap[b.className],
        subjectId: subjectMap[b.code],
        teacherId: teacherStaffList[b.teacherIdx].id,
        maxMarks: 100,
        passMarks: 33,
      },
    });
  }

  // 8. 6-Period Weekly Timetable for Class 10-A and Class 10-B
  const periodTimes = [
    { period: 1, start: "08:00", end: "08:45", code: "MATH-101", tIdx: 0, room: "Room 204" },
    { period: 2, start: "08:45", end: "09:30", code: "SCI-102", tIdx: 1, room: "Lab 1" },
    { period: 3, start: "09:30", end: "10:15", code: "ENG-103", tIdx: 2, room: "Room 204" },
    { period: 4, start: "10:15", end: "11:00", code: "SST-104", tIdx: 3, room: "Room 204" },
    // 11:00 - 11:45 is Lunch Break (45 mins)
    { period: 5, start: "11:45", end: "12:30", code: "CS-105", tIdx: 4, room: "CS Lab" },
    { period: 6, start: "12:30", end: "13:15", code: "HIN-106", tIdx: 5, room: "Room 204" },
  ];
  const weekDays: DayOfWeek[] = [
    DayOfWeek.MONDAY,
    DayOfWeek.TUESDAY,
    DayOfWeek.WEDNESDAY,
    DayOfWeek.THURSDAY,
    DayOfWeek.FRIDAY,
  ];
  for (const day of weekDays) {
    for (const p of periodTimes) {
      await prisma.timetableSlot.upsert({
        where: {
          schoolId_sectionId_dayOfWeek_periodNumber: {
            schoolId: school.id,
            sectionId: sectionMap["Class 10-A"],
            dayOfWeek: day,
            periodNumber: p.period,
          },
        },
        update: {
          subjectId: subjectMap[p.code],
          teacherId: teacherStaffList[p.tIdx].id,
          startTime: p.start,
          endTime: p.end,
          room: p.room,
        },
        create: {
          schoolId: school.id,
          academicYearId: academicYear.id,
          sectionId: sectionMap["Class 10-A"],
          subjectId: subjectMap[p.code],
          teacherId: teacherStaffList[p.tIdx].id,
          dayOfWeek: day,
          periodNumber: p.period,
          startTime: p.start,
          endTime: p.end,
          room: p.room,
        },
      });
    }
  }

  // 9. Parents + 30 Realistic Students across Classes 8, 9, 10-A, 10-B, 11, 12
  const primaryParentUser = await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "parent@sunrise.com" } },
    update: {},
    create: {
      schoolId: school.id,
      email: "parent@sunrise.com",
      name: "Anil Kapoor",
      passwordHash,
      role: Role.PARENT,
      phone: "+91-9811100005",
    },
  });
  const primaryParent = await prisma.parentProfile.upsert({
    where: { userId: primaryParentUser.id },
    update: {},
    create: {
      schoolId: school.id,
      userId: primaryParentUser.id,
      occupation: "Software Architect",
      address: "Plot 42, Sector 12, Dwarka, New Delhi",
    },
  });

  const extraParentSeeds = [
    { email: "parent.nair@sunrise.com", name: "Suresh Nair", phone: "+91-9811200001", occupation: "Civil Engineer" },
    { email: "parent.patel@sunrise.com", name: "Ramesh Patel", phone: "+91-9811200002", occupation: "Business Owner" },
    { email: "parent.sharma@sunrise.com", name: "Deepak Sharma", phone: "+91-9811200003", occupation: "Chartered Accountant" },
    { email: "parent.gupta@sunrise.com", name: "Prakash Gupta", phone: "+91-9811200004", occupation: "Bank Manager" },
  ];
  const parentProfiles: Array<{ id: string; userId: string }> = [
    { id: primaryParent.id, userId: primaryParentUser.id },
  ];
  for (const ep of extraParentSeeds) {
    const pu = await prisma.user.upsert({
      where: { schoolId_email: { schoolId: school.id, email: ep.email } },
      update: {},
      create: {
        schoolId: school.id,
        email: ep.email,
        name: ep.name,
        phone: ep.phone,
        passwordHash,
        role: Role.PARENT,
      },
    });
    const pp = await prisma.parentProfile.upsert({
      where: { userId: pu.id },
      update: {},
      create: {
        schoolId: school.id,
        userId: pu.id,
        occupation: ep.occupation,
        address: "Dwarka / Janakpuri, New Delhi",
      },
    });
    parentProfiles.push({ id: pp.id, userId: pu.id });
  }

  const studentSeeds: Array<{
    email: string;
    firstName: string;
    lastName: string;
    gender: Gender;
    roll: number;
    adm: string;
    secKey: string;
    className: string;
    parentIdx: number;
    dob: string;
    admDate?: string;
  }> = [
    // Class 10-A (5)
    { email: "student@sunrise.com", firstName: "Riya", lastName: "Kapoor", gender: Gender.FEMALE, roll: 1, adm: "SR-2026-001", secKey: "Class 10-A", className: "Class 10", parentIdx: 0, dob: "2011-05-14" },
    { email: "arjun.nair@sunrise.com", firstName: "Arjun", lastName: "Nair", gender: Gender.MALE, roll: 2, adm: "SR-2026-002", secKey: "Class 10-A", className: "Class 10", parentIdx: 1, dob: "2011-02-18" },
    { email: "diya.patel@sunrise.com", firstName: "Diya", lastName: "Patel", gender: Gender.FEMALE, roll: 3, adm: "SR-2026-003", secKey: "Class 10-A", className: "Class 10", parentIdx: 2, dob: "2011-08-09" },
    { email: "kabir.singh@sunrise.com", firstName: "Kabir", lastName: "Singh", gender: Gender.MALE, roll: 4, adm: "SR-2026-004", secKey: "Class 10-A", className: "Class 10", parentIdx: 3, dob: "2011-03-27" },
    { email: "ananya.roy@sunrise.com", firstName: "Ananya", lastName: "Roy", gender: Gender.FEMALE, roll: 5, adm: "SR-2026-005", secKey: "Class 10-A", className: "Class 10", parentIdx: 4, dob: "2011-11-12" },
    // Class 10-B (5)
    { email: "rohan.kapoor@sunrise.com", firstName: "Rohan", lastName: "Kapoor", gender: Gender.MALE, roll: 1, adm: "SR-2026-006", secKey: "Class 10-B", className: "Class 10", parentIdx: 0, dob: "2011-06-21" },
    { email: "sneha.iyer@sunrise.com", firstName: "Sneha", lastName: "Iyer", gender: Gender.FEMALE, roll: 2, adm: "SR-2026-007", secKey: "Class 10-B", className: "Class 10", parentIdx: 1, dob: "2011-04-04" },
    { email: "vihaan.joshi@sunrise.com", firstName: "Vihaan", lastName: "Joshi", gender: Gender.MALE, roll: 3, adm: "SR-2026-008", secKey: "Class 10-B", className: "Class 10", parentIdx: 2, dob: "2011-09-19" },
    { email: "tara.menon@sunrise.com", firstName: "Tara", lastName: "Menon", gender: Gender.FEMALE, roll: 4, adm: "SR-2026-009", secKey: "Class 10-B", className: "Class 10", parentIdx: 3, dob: "2011-01-30" },
    { email: "dev.malik@sunrise.com", firstName: "Dev", lastName: "Malik", gender: Gender.MALE, roll: 5, adm: "SR-2026-010", secKey: "Class 10-B", className: "Class 10", parentIdx: 4, dob: "2011-12-07" },
    // Class 8-A (5)
    { email: "aarav.sharma@sunrise.com", firstName: "Aarav", lastName: "Sharma", gender: Gender.MALE, roll: 1, adm: "SR-2026-011", secKey: "Class 8-A", className: "Class 8", parentIdx: 3, dob: "2013-04-11" },
    { email: "myrah.gupta@sunrise.com", firstName: "Myrah", lastName: "Gupta", gender: Gender.FEMALE, roll: 2, adm: "SR-2026-012", secKey: "Class 8-A", className: "Class 8", parentIdx: 4, dob: "2013-07-23" },
    { email: "reyansh.bose@sunrise.com", firstName: "Reyansh", lastName: "Bose", gender: Gender.MALE, roll: 3, adm: "SR-2026-013", secKey: "Class 8-A", className: "Class 8", parentIdx: 1, dob: "2013-09-15" },
    { email: "saanvi.verma@sunrise.com", firstName: "Saanvi", lastName: "Verma", gender: Gender.FEMALE, roll: 4, adm: "SR-2026-014", secKey: "Class 8-A", className: "Class 8", parentIdx: 2, dob: "2013-01-19" },
    { email: "yash.kulkarni@sunrise.com", firstName: "Yash", lastName: "Kulkarni", gender: Gender.MALE, roll: 5, adm: "SR-2026-015", secKey: "Class 8-A", className: "Class 8", parentIdx: 3, dob: "2013-05-28" },
    // Class 9-A (5)
    { email: "aditya.bansal@sunrise.com", firstName: "Aditya", lastName: "Bansal", gender: Gender.MALE, roll: 1, adm: "SR-2026-016", secKey: "Class 9-A", className: "Class 9", parentIdx: 2, dob: "2012-03-14" },
    { email: "isha.chawla@sunrise.com", firstName: "Isha", lastName: "Chawla", gender: Gender.FEMALE, roll: 2, adm: "SR-2026-017", secKey: "Class 9-A", className: "Class 9", parentIdx: 4, dob: "2012-06-08" },
    { email: "krish.agarwal@sunrise.com", firstName: "Krish", lastName: "Agarwal", gender: Gender.MALE, roll: 3, adm: "SR-2026-018", secKey: "Class 9-A", className: "Class 9", parentIdx: 1, dob: "2012-10-25" },
    { email: "nisha.reddy@sunrise.com", firstName: "Nisha", lastName: "Reddy", gender: Gender.FEMALE, roll: 4, adm: "SR-2026-019", secKey: "Class 9-A", className: "Class 9", parentIdx: 3, dob: "2012-08-17" },
    { email: "pratham.sethi@sunrise.com", firstName: "Pratham", lastName: "Sethi", gender: Gender.MALE, roll: 5, adm: "SR-2026-020", secKey: "Class 9-A", className: "Class 9", parentIdx: 2, dob: "2012-12-02" },
    // Class 11-A (5)
    { email: "tanvi.khanna@sunrise.com", firstName: "Tanvi", lastName: "Khanna", gender: Gender.FEMALE, roll: 1, adm: "SR-2026-021", secKey: "Class 11-A", className: "Class 11", parentIdx: 4, dob: "2010-02-11" },
    { email: "varun.saxena@sunrise.com", firstName: "Varun", lastName: "Saxena", gender: Gender.MALE, roll: 2, adm: "SR-2026-022", secKey: "Class 11-A", className: "Class 11", parentIdx: 1, dob: "2010-05-19" },
    { email: "mehak.arora@sunrise.com", firstName: "Mehak", lastName: "Arora", gender: Gender.FEMALE, roll: 3, adm: "SR-2026-023", secKey: "Class 11-A", className: "Class 11", parentIdx: 3, dob: "2010-07-04" },
    { email: "harsh.mehta@sunrise.com", firstName: "Harsh", lastName: "Mehta", gender: Gender.MALE, roll: 4, adm: "SR-2026-024", secKey: "Class 11-A", className: "Class 11", parentIdx: 2, dob: "2010-09-29" },
    { email: "kavya.sinha@sunrise.com", firstName: "Kavya", lastName: "Sinha", gender: Gender.FEMALE, roll: 5, adm: "SR-2026-025", secKey: "Class 11-A", className: "Class 11", parentIdx: 4, dob: "2010-11-22" },
    // Class 12-A (5)
    { email: "siddhant.jain@sunrise.com", firstName: "Siddhant", lastName: "Jain", gender: Gender.MALE, roll: 1, adm: "SR-2026-026", secKey: "Class 12-A", className: "Class 12", parentIdx: 1, dob: "2009-04-06" },
    { email: "priyanka.das@sunrise.com", firstName: "Priyanka", lastName: "Das", gender: Gender.FEMALE, roll: 2, adm: "SR-2026-027", secKey: "Class 12-A", className: "Class 12", parentIdx: 2, dob: "2009-08-14" },
    { email: "rahul.bhatia@sunrise.com", firstName: "Rahul", lastName: "Bhatia", gender: Gender.MALE, roll: 3, adm: "SR-2026-028", secKey: "Class 12-A", className: "Class 12", parentIdx: 3, dob: "2009-10-09" },
    { email: "shruti.mishra@sunrise.com", firstName: "Shruti", lastName: "Mishra", gender: Gender.FEMALE, roll: 4, adm: "SR-2026-029", secKey: "Class 12-A", className: "Class 12", parentIdx: 4, dob: "2009-01-25" },
    { email: "nikhil.pandey@sunrise.com", firstName: "Nikhil", lastName: "Pandey", gender: Gender.MALE, roll: 5, adm: "SR-2026-030", secKey: "Class 12-A", className: "Class 12", parentIdx: 1, dob: "2009-07-31", admDate: "2026-12-26" },
  ];

  const createdStudents: Array<{
    id: string;
    userId: string;
    adm: string;
    name: string;
    className: string;
    secKey: string;
    admDate: string;
  }> = [];

  for (const s of studentSeeds) {
    const stuUser = await prisma.user.upsert({
      where: { schoolId_email: { schoolId: school.id, email: s.email } },
      update: {},
      create: {
        schoolId: school.id,
        email: s.email,
        name: `${s.firstName} ${s.lastName}`,
        passwordHash,
        role: Role.STUDENT,
        phone: `+91-98765${String(10000 + createdStudents.length).slice(-5)}`,
      },
    });

    const admissionDateVal = new Date(s.admDate ?? "2026-04-01");
    const stuProfile = await prisma.studentProfile.upsert({
      where: { userId: stuUser.id },
      update: {
        sectionId: sectionMap[s.secKey],
        admissionDate: admissionDateVal,
      },
      create: {
        schoolId: school.id,
        userId: stuUser.id,
        academicYearId: academicYear.id,
        sectionId: sectionMap[s.secKey],
        admissionNumber: s.adm,
        rollNumber: s.roll,
        firstName: s.firstName,
        lastName: s.lastName,
        dob: new Date(s.dob),
        gender: s.gender,
        bloodGroup: createdStudents.length % 2 === 0 ? "O+" : "B+",
        siblingGroupId: s.parentIdx === 0 ? "KAPOOR-SIBLINGS" : null,
        address: "Sector 12, Dwarka, New Delhi",
        admissionDate: admissionDateVal,
      },
    });

    const parentRef = parentProfiles[s.parentIdx] ?? parentProfiles[0];
    await prisma.studentParent.upsert({
      where: {
        studentId_parentId: { studentId: stuProfile.id, parentId: parentRef.id },
      },
      update: {},
      create: {
        schoolId: school.id,
        studentId: stuProfile.id,
        parentId: parentRef.id,
        isPrimary: true,
      },
    });

    createdStudents.push({
      id: stuProfile.id,
      userId: stuUser.id,
      adm: s.adm,
      name: `${s.firstName} ${s.lastName}`,
      className: s.className,
      secKey: s.secKey,
      admDate: s.admDate ?? "2026-04-01",
    });
  }

  // 10. Fee Heads, Class-Wise Fee Structures, Concessions, Invoices & Payments
  const headSpecs = [
    { name: "Tuition Fee", description: "Monthly / Quarterly academic tuition fee", isOptional: false },
    { name: "Transport Fee", description: "School bus route fee (day scholars only)", isOptional: true },
    { name: "Computer & Science Lab Fee", description: "Laboratory & STEM maintenance", isOptional: false },
    { name: "Annual Development Fee", description: "Yearly infrastructure & library", isOptional: false },
    { name: "Examination Fee", description: "Term assessment & CBSE practical charges", isOptional: false },
  ];
  const headMap: Record<string, string> = {};
  for (const fh of headSpecs) {
    const rec = await prisma.feeHead.upsert({
      where: { schoolId_name: { schoolId: school.id, name: fh.name } },
      update: {},
      create: { schoolId: school.id, ...fh },
    });
    headMap[fh.name] = rec.id;
  }

  const classTuitionRates: Record<string, number> = {
    "Class 8": 2200,
    "Class 9": 2500,
    "Class 10": 2800,
    "Class 11": 3200,
    "Class 12": 3500,
  };
  for (const [clsName, tuitionAmt] of Object.entries(classTuitionRates)) {
    const classLevelId = classMap[clsName];
    const items = [
      { head: "Tuition Fee", amount: tuitionAmt, freq: FeeFrequency.MONTHLY, late: 20 },
      { head: "Computer & Science Lab Fee", amount: 400, freq: FeeFrequency.MONTHLY, late: 10 },
      { head: "Examination Fee", amount: 600, freq: FeeFrequency.QUARTERLY, late: 15 },
      { head: "Annual Development Fee", amount: 3500, freq: FeeFrequency.ANNUAL, late: 25 },
    ];
    for (const it of items) {
      await prisma.feeStructure.upsert({
        where: {
          schoolId_academicYearId_classLevelId_feeHeadId: {
            schoolId: school.id,
            academicYearId: academicYear.id,
            classLevelId,
            feeHeadId: headMap[it.head],
          },
        },
        update: { amount: it.amount, lateFeePerDay: it.late },
        create: {
          schoolId: school.id,
          academicYearId: academicYear.id,
          classLevelId,
          feeHeadId: headMap[it.head],
          amount: it.amount,
          frequency: it.freq,
          dueDayOfMonth: 10,
          lateFeePerDay: it.late,
          maxLateFee: 500,
        },
      });
    }
  }

  // Concessions / Scholarships for 4 students
  if ((await prisma.feeConcession.count({ where: { schoolId: school.id } })) === 0) {
    const schTargets = [
      { idx: 2, title: "Merit Scholarship (25%)", type: "PERCENTAGE", val: 25 },
      { idx: 5, title: "Kapoor Sibling Discount", type: "FIXED", val: 500 },
      { idx: 13, title: "Staff Ward Concession (50%)", type: "PERCENTAGE", val: 50 },
      { idx: 21, title: "CBSE Sports Quota Waiver", type: "PERCENTAGE", val: 20 },
    ];
    for (const sc of schTargets) {
      const stu = createdStudents[sc.idx];
      if (!stu) continue;
      await prisma.feeConcession.create({
        data: {
          schoolId: school.id,
          studentId: stu.id,
          title: sc.title,
          discountType: sc.type,
          discountValue: sc.val,
          academicYear: "2026-2027",
          approvedById: adminUser.id,
        },
      });
    }
  }

  // Fee Invoices & Payments for all 30 students (Mix of PAID, PARTIAL, PENDING, OVERDUE)
  const paymentMethodsCycle = [PaymentMethod.UPI, PaymentMethod.CASH, PaymentMethod.CHEQUE, PaymentMethod.CARD];
  for (let i = 0; i < createdStudents.length; i++) {
    const stu = createdStudents[i];
    const baseAmt = (classTuitionRates[stu.className] ?? 2800) + 400;
    const discount = i === 2 ? Math.round(baseAmt * 0.25) : i === 5 ? 500 : i === 13 ? Math.round(baseAmt * 0.5) : 0;
    const netTotal = baseAmt - discount;

    // Dec 2026 Fee Invoice for all 30 students
    const invNo = `INV-SR-DEC-${String(i + 1).padStart(3, "0")}`;
    const rcptNo = `RCPT-SR-2026-${String(i + 1).padStart(4, "0")}`;

    let status: InvoiceStatus = InvoiceStatus.PAID;
    let paidAmt = netTotal;
    let dueDate = new Date("2026-12-10");
    let lateFee = 0;

    if (i % 5 === 3) {
      status = InvoiceStatus.PARTIAL;
      paidAmt = Math.round(netTotal / 2);
      dueDate = new Date("2026-12-15");
    } else if (i % 5 === 4) {
      status = InvoiceStatus.OVERDUE;
      paidAmt = 0;
      dueDate = new Date("2026-11-10");
      lateFee = 180;
    } else if (i === 0 || i >= 26) {
      status = InvoiceStatus.PENDING;
      paidAmt = 0;
      dueDate = new Date("2027-01-10");
    }

    const finalTotal = netTotal + lateFee;
    const existingInv = await prisma.feeInvoice.findUnique({
      where: { schoolId_invoiceNumber: { schoolId: school.id, invoiceNumber: invNo } },
    });
    if (!existingInv) {
      const inv = await prisma.feeInvoice.create({
        data: {
          schoolId: school.id,
          academicYearId: academicYear.id,
          studentId: stu.id,
          invoiceNumber: invNo,
          title: `Monthly Fee — Dec 2026 (${stu.className})`,
          dueDate,
          baseAmount: baseAmt,
          discountAmount: discount,
          lateFeeAmount: lateFee,
          totalAmount: finalTotal,
          paidAmount: paidAmt,
          status,
          items: {
            create: [
              { schoolId: school.id, feeHeadId: headMap["Tuition Fee"], amount: classTuitionRates[stu.className] ?? 2800 },
              { schoolId: school.id, feeHeadId: headMap["Computer & Science Lab Fee"], amount: 400 },
            ],
          },
        },
      });

      if (paidAmt > 0) {
        const method = paymentMethodsCycle[i % paymentMethodsCycle.length];
        await prisma.feePayment.upsert({
          where: { schoolId_receiptNumber: { schoolId: school.id, receiptNumber: rcptNo } },
          update: {},
          create: {
            schoolId: school.id,
            invoiceId: inv.id,
            studentId: stu.id,
            receiptNumber: rcptNo,
            amount: paidAmt,
            paymentMethod: method,
            transactionRef: method === PaymentMethod.UPI ? `UTR42612${String(10000 + i)}` : method === PaymentMethod.CARD ? `TXN908${i}` : null,
            chequeNumber: method === PaymentMethod.CHEQUE ? `CHQ-441${i}` : null,
            chequeBank: method === PaymentMethod.CHEQUE ? "HDFC Bank" : null,
            status: PaymentStatus.SUCCESS,
            collectedById: accountantUserId,
            paidAt: new Date(Date.now() - (i % 12) * 86400000),
            remarks: `Demo verified ${method} collection`,
          },
        });
      }
    }
  }

  // Ensure Riya Kapoor (student@sunrise.com) also has a PAID historical receipt so her Receipts tab & Parent Portal look complete!
  const riya = createdStudents[0];
  if (riya) {
    const riyaPaidInv = await prisma.feeInvoice.upsert({
      where: { schoolId_invoiceNumber: { schoolId: school.id, invoiceNumber: "INV-SR-NOV-001" } },
      update: {},
      create: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        studentId: riya.id,
        invoiceNumber: "INV-SR-NOV-001",
        title: "Monthly Fee — Nov 2026 (Class 10)",
        dueDate: new Date("2026-11-10"),
        baseAmount: 3200,
        discountAmount: 0,
        lateFeeAmount: 0,
        totalAmount: 3200,
        paidAmount: 3200,
        status: InvoiceStatus.PAID,
        items: {
          create: [
            { schoolId: school.id, feeHeadId: headMap["Tuition Fee"], amount: 2800 },
            { schoolId: school.id, feeHeadId: headMap["Computer & Science Lab Fee"], amount: 400 },
          ],
        },
      },
    });
    await prisma.feePayment.upsert({
      where: { schoolId_receiptNumber: { schoolId: school.id, receiptNumber: "RCPT-SR-NOV-0001" } },
      update: {},
      create: {
        schoolId: school.id,
        invoiceId: riyaPaidInv.id,
        studentId: riya.id,
        receiptNumber: "RCPT-SR-NOV-0001",
        amount: 3200,
        paymentMethod: PaymentMethod.UPI,
        transactionRef: "UTR4261100991",
        status: PaymentStatus.SUCCESS,
        collectedById: accountantUserId,
        paidAt: new Date("2026-11-08T10:30:00.000Z"),
        remarks: "Paid online via UPI",
      },
    });
  }

  // 11. Attendance Records for Last 10 Working Days (Skipping Sundays)
  const workingDates = getPastWorkingDates(10);
  const markerUserId = teacherStaffList[0].userId;
  for (let dIdx = 0; dIdx < workingDates.length; dIdx++) {
    const dt = workingDates[dIdx];
    const dtStr = dt.toISOString().slice(0, 10);
    for (let sIdx = 0; sIdx < createdStudents.length; sIdx++) {
      const stu = createdStudents[sIdx];
      if (dtStr < stu.admDate) continue; // Respect admission date rule!

      const existingAtt = await prisma.attendanceRecord.findFirst({
        where: { schoolId: school.id, studentId: stu.id, date: dt, subjectId: null },
        select: { id: true },
      });
      if (existingAtt) continue;

      let status: AttendanceStatus = AttendanceStatus.PRESENT;
      let lateMinutes: number | null = null;
      // Give 2 students low attendance (<75%) for Principal Analytics alert, and realistic late/absent variation
      if ((sIdx === 9 || sIdx === 18) && dIdx % 3 !== 0) {
        status = AttendanceStatus.ABSENT;
      } else if ((sIdx + dIdx) % 13 === 0) {
        status = AttendanceStatus.ABSENT;
      } else if ((sIdx + dIdx) % 11 === 0) {
        status = AttendanceStatus.LATE;
        lateMinutes = 10 + ((sIdx + dIdx) % 3) * 5;
      }

      await prisma.attendanceRecord.create({
        data: {
          schoolId: school.id,
          academicYearId: academicYear.id,
          sectionId: sectionMap[stu.secKey],
          studentId: stu.id,
          subjectId: null,
          date: dt,
          status,
          lateMinutes,
          markedById: markerUserId,
          remarks: status === AttendanceStatus.LATE ? `Arrived ${lateMinutes} mins after assembly` : null,
        },
      });
    }
  }

  // 12. Transport (3 Bus Routes + Day-Scholar Assignments) vs Hostel (4 Rooms + 5 Hostellers)
  const routeSeeds = [
    {
      name: "Route 01 - Dwarka Express",
      vehicle: "DL-1PC-4829",
      driver: "Mahesh Yadav",
      phone: "+91-9810098100",
      fee: 1200,
      stops: [
        { name: "Sector 6 Market", pickupTime: "07:20", dropTime: "14:40" },
        { name: "Sector 12 Metro", pickupTime: "07:35", dropTime: "14:25" },
      ],
      lat: 28.5921,
      lng: 77.046,
      stop: "Sector 12 Metro",
    },
    {
      name: "Route 02 - Janakpuri & Vikaspuri",
      vehicle: "DL-1PC-5190",
      driver: "Satish Chauhan",
      phone: "+91-9810098200",
      fee: 1400,
      stops: [
        { name: "Janakpuri District Centre", pickupTime: "07:10", dropTime: "14:50" },
        { name: "Vikaspuri PVR", pickupTime: "07:25", dropTime: "14:35" },
      ],
      lat: 28.6289,
      lng: 77.0785,
      stop: "Janakpuri District Centre",
    },
    {
      name: "Route 03 - Palam & Vasant Kunj",
      vehicle: "DL-1PC-6304",
      driver: "Rajendra Prasad",
      phone: "+91-9810098300",
      fee: 1600,
      stops: [
        { name: "Palam Flyover", pickupTime: "07:15", dropTime: "14:45" },
        { name: "Mahipalpur Chowk", pickupTime: "07:30", dropTime: "14:30" },
      ],
      lat: 28.5494,
      lng: 77.12,
      stop: "Palam Flyover",
    },
  ];
  const busRoutes: Array<{ id: string; fee: number; stop: string }> = [];
  for (const r of routeSeeds) {
    const br = await prisma.busRoute.upsert({
      where: { schoolId_routeName: { schoolId: school.id, routeName: r.name } },
      update: { monthlyFee: r.fee, isActive: true },
      create: {
        schoolId: school.id,
        routeName: r.name,
        vehicleNumber: r.vehicle,
        driverName: r.driver,
        driverPhone: r.phone,
        monthlyFee: r.fee,
        stops: r.stops,
        latitude: r.lat,
        longitude: r.lng,
        speed: 30,
        currentStop: r.stop,
        tripStatus: "IN_TRANSIT",
        gpsUpdatedAt: new Date(),
        isActive: true,
      },
    });
    busRoutes.push({ id: br.id, fee: r.fee, stop: r.stop });
  }

  // Hostel Rooms (4 rooms) + 5 Hostel Students (indices 0, 20, 21, 25, 26)
  const roomSeeds = [
    { block: "Sarojini Bhawan", room: "201", cap: 4 },
    { block: "Sarojini Bhawan", room: "202", cap: 4 },
    { block: "Tagore Bhawan", room: "104", cap: 4 },
    { block: "Tagore Bhawan", room: "105", cap: 4 },
  ];
  const hostelRooms: string[] = [];
  for (const rm of roomSeeds) {
    const hr = await prisma.hostelRoom.upsert({
      where: {
        schoolId_blockName_roomNumber: { schoolId: school.id, blockName: rm.block, roomNumber: rm.room },
      },
      update: {},
      create: {
        schoolId: school.id,
        blockName: rm.block,
        roomNumber: rm.room,
        capacity: rm.cap,
        occupiedBeds: 0,
        wardenName: "Suresh Tiwari",
      },
    });
    hostelRooms.push(hr.id);
  }

  const hostellerIndices = [0, 20, 21, 25, 26]; // Riya + 4 senior students
  const hostellerSet = new Set(hostellerIndices);
  for (let h = 0; h < hostellerIndices.length; h++) {
    const stu = createdStudents[hostellerIndices[h]];
    if (!stu) continue;
    await prisma.studentTransport.deleteMany({ where: { schoolId: school.id, studentId: stu.id } });
    await prisma.hostelAllocation.upsert({
      where: { schoolId_studentId: { schoolId: school.id, studentId: stu.id } },
      update: {},
      create: {
        schoolId: school.id,
        roomId: hostelRooms[h % hostelRooms.length],
        studentId: stu.id,
        bedNumber: `B${(h % 4) + 1}`,
        outpassStatus: "IN_HOSTEL",
      },
    });
  }
  for (const rId of hostelRooms) {
    const count = await prisma.hostelAllocation.count({ where: { schoolId: school.id, roomId: rId } });
    await prisma.hostelRoom.update({ where: { id: rId }, data: { occupiedBeds: count } });
  }

  // Day-Scholar Transport Assignments (exclude hostellers!)
  const transportStudentIndices = [1, 2, 5, 6, 7, 10, 11, 15, 16, 17];
  for (let t = 0; t < transportStudentIndices.length; t++) {
    const idx = transportStudentIndices[t];
    if (hostellerSet.has(idx)) continue;
    const stu = createdStudents[idx];
    const br = busRoutes[t % busRoutes.length];
    if (!stu || !br) continue;
    await prisma.studentTransport.upsert({
      where: { studentId: stu.id },
      update: {},
      create: {
        schoolId: school.id,
        studentId: stu.id,
        routeId: br.id,
        stopName: br.stop,
        pickupTime: "07:25",
        monthlyFee: br.fee,
      },
    });
  }

  // 13. Library Books (8) & Book Issues (4)
  const books = [
    { isbn: "978-8174506344", title: "NCERT Mathematics Class 10", author: "NCERT", category: "Textbook", total: 25 },
    { isbn: "978-8173711466", title: "Wings of Fire", author: "A.P.J. Abdul Kalam", category: "Biography", total: 10 },
    { isbn: "978-0132350884", title: "Introduction to Python & AI", author: "CampusPress", category: "Computer Science", total: 12 },
    { isbn: "978-8174507204", title: "NCERT Science Class 10", author: "NCERT", category: "Textbook", total: 30 },
    { isbn: "978-0143452126", title: "The Discovery of India", author: "Jawaharlal Nehru", category: "History", total: 8 },
    { isbn: "978-8129135728", title: "Objective Physics Vol 1", author: "D.C. Pandey", category: "Reference", total: 14 },
    { isbn: "978-9351768913", title: "Organic Chemistry Principles", author: "M.S. Chouhan", category: "Reference", total: 10 },
    { isbn: "978-0099590088", title: "Sapiens: A Brief History", author: "Yuval Noah Harari", category: "General", total: 6 },
  ];
  const createdBooks: string[] = [];
  for (const bk of books) {
    const rec = await prisma.libraryBook.upsert({
      where: { schoolId_isbn: { schoolId: school.id, isbn: bk.isbn } },
      update: {},
      create: {
        schoolId: school.id,
        isbn: bk.isbn,
        title: bk.title,
        author: bk.author,
        category: bk.category,
        totalCopies: bk.total,
        availableCopies: bk.total,
      },
    });
    createdBooks.push(rec.id);
  }

  if ((await prisma.libraryIssue.count({ where: { schoolId: school.id } })) === 0 && createdBooks.length >= 4) {
    for (let i = 0; i < 4; i++) {
      const dueDate = new Date(Date.now() + (i === 1 ? -5 : 10) * 86400000);
      await prisma.libraryIssue.create({
        data: {
          schoolId: school.id,
          bookId: createdBooks[i],
          borrowerUserId: createdStudents[i].userId,
          dueDate,
          status: LibraryIssueStatus.ISSUED,
        },
      });
      await prisma.libraryBook.update({
        where: { id: createdBooks[i] },
        data: { availableCopies: { decrement: 1 } },
      });
    }
  }

  // 14. Exam Term, Schedules & Marks for all 10 Class-10 Students across 5 Subjects
  const term1 = await prisma.examTerm.upsert({
    where: {
      schoolId_academicYearId_name: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        name: "Term 1 (Half Yearly)",
      },
    },
    update: { isPublished: true },
    create: {
      schoolId: school.id,
      academicYearId: academicYear.id,
      name: "Term 1 (Half Yearly)",
      startDate: new Date("2026-09-10"),
      endDate: new Date("2026-09-25"),
      isPublished: true,
    },
  });

  const examSubjectCodes = ["MATH-101", "SCI-102", "ENG-103", "SST-104", "CS-105"];
  const class10Students = createdStudents.filter((s) => s.className === "Class 10");
  for (let subIdx = 0; subIdx < examSubjectCodes.length; subIdx++) {
    const code = examSubjectCodes[subIdx];
    const sched = await prisma.examSchedule.upsert({
      where: {
        schoolId_examTermId_classLevelId_subjectId: {
          schoolId: school.id,
          examTermId: term1.id,
          classLevelId: classMap["Class 10"],
          subjectId: subjectMap[code],
        },
      },
      update: {},
      create: {
        schoolId: school.id,
        examTermId: term1.id,
        classLevelId: classMap["Class 10"],
        subjectId: subjectMap[code],
        examDate: new Date(`2026-09-${12 + subIdx}`),
        maxMarks: 100,
        passMarks: 33,
        theoryMaxMarks: 80,
        practicalMaxMarks: 20,
      },
    });

    for (let sIdx = 0; sIdx < class10Students.length; sIdx++) {
      const stu = class10Students[sIdx];
      const theory = 58 + ((sIdx * 7 + subIdx * 5) % 21); // 58–78 out of 80
      const practical = 15 + ((sIdx + subIdx) % 5); // 15–19 out of 20
      const total = theory + practical;
      await prisma.examMark.upsert({
        where: {
          schoolId_examScheduleId_studentId: {
            schoolId: school.id,
            examScheduleId: sched.id,
            studentId: stu.id,
          },
        },
        update: {},
        create: {
          schoolId: school.id,
          examScheduleId: sched.id,
          studentId: stu.id,
          theoryMarks: theory,
          practicalMarks: practical,
          totalMarks: total,
          grade: calcCbseGrade(total),
          enteredById: teacherStaffList[subIdx]?.userId ?? markerUserId,
        },
      });
    }
  }

  // 15. Payroll Runs (Nov 2026 PAID for all 18 staff) + School Expenses
  for (const st of allStaffForPayroll) {
    const allowances = Math.round(st.salary * 0.1);
    const deductions = Math.round(st.salary * 0.05);
    const netPay = st.salary + allowances - deductions;
    await prisma.payrollRun.upsert({
      where: {
        schoolId_staffId_month: { schoolId: school.id, staffId: st.id, month: "2026-11" },
      },
      update: {},
      create: {
        schoolId: school.id,
        staffId: st.id,
        month: "2026-11",
        basicSalary: st.salary,
        allowances,
        deductions,
        netPay,
        unpaidLeaveDays: 0,
        status: PayrollStatus.PAID,
        paidAt: new Date("2026-12-01T10:00:00.000Z"),
      },
    });
  }

  if ((await prisma.schoolExpense.count({ where: { schoolId: school.id } })) < 4) {
    await prisma.schoolExpense.createMany({
      data: [
        {
          schoolId: school.id,
          title: "Campus Electricity & Solar Grid",
          category: ExpenseCategory.UTILITIES,
          amount: 14200,
          expenseDate: new Date("2026-12-02"),
          vendor: "BSES Rajdhani Power",
          recordedById: accountantUserId,
        },
        {
          schoolId: school.id,
          title: "School Bus Diesel & Servicing (3 Buses)",
          category: ExpenseCategory.TRANSPORT,
          amount: 18500,
          expenseDate: new Date("2026-12-06"),
          vendor: "IndianOil Dwarka",
          recordedById: accountantUserId,
        },
        {
          schoolId: school.id,
          title: "Physics & Chemistry Lab Reagents",
          category: ExpenseCategory.SUPPLIES,
          amount: 6400,
          expenseDate: new Date("2026-12-10"),
          vendor: "Borosil Edu Supplies",
          recordedById: accountantUserId,
        },
        {
          schoolId: school.id,
          title: "Smart Classroom Projector Maintenance",
          category: ExpenseCategory.MAINTENANCE,
          amount: 4800,
          expenseDate: new Date("2026-12-14"),
          vendor: "TechCare India",
          recordedById: accountantUserId,
        },
      ],
    });
  }

  // 16. Notices, Syllabus Topics, Events, Gate Passes
  if ((await prisma.notice.count({ where: { schoolId: school.id } })) < 3) {
    await prisma.notice.createMany({
      data: [
        {
          schoolId: school.id,
          title: "Winter Timing & Annual Sports Meet 2026",
          content: "School assembly begins at 08:00 AM. Sports finals are scheduled for next Friday.",
          isPinned: true,
          publishedById: adminUser.id,
        },
        {
          schoolId: school.id,
          title: "Pre-Board Practical Schedule (Classes 10 & 12)",
          content: "Physics, Chemistry & CS practical files must be submitted to the concerned HOD by Wednesday.",
          isPinned: false,
          publishedById: adminUser.id,
        },
        {
          schoolId: school.id,
          title: "PTA Meeting & Report Card Distribution",
          content: "Parents are requested to attend PTM on Saturday between 09:30 AM and 01:00 PM.",
          isPinned: false,
          publishedById: librarianUserId,
        },
      ],
    });
  }

  if ((await prisma.syllabusTopic.count({ where: { schoolId: school.id } })) === 0) {
    await prisma.syllabusTopic.createMany({
      data: [
        { schoolId: school.id, sectionId: sectionMap["Class 10-A"], subjectName: "Mathematics", title: "Ch 1: Real Numbers", isCompleted: true },
        { schoolId: school.id, sectionId: sectionMap["Class 10-A"], subjectName: "Mathematics", title: "Ch 4: Quadratic Equations", isCompleted: true },
        { schoolId: school.id, sectionId: sectionMap["Class 10-A"], subjectName: "Mathematics", title: "Ch 8: Introduction to Trigonometry", isCompleted: false },
        { schoolId: school.id, sectionId: sectionMap["Class 10-A"], subjectName: "Science", title: "Ch 1: Chemical Reactions", isCompleted: true },
        { schoolId: school.id, sectionId: sectionMap["Class 10-A"], subjectName: "Science", title: "Ch 10: Light - Reflection & Refraction", isCompleted: false },
        { schoolId: school.id, sectionId: sectionMap["Class 10-A"], subjectName: "Computer Science", title: "Python Functions & File Handling", isCompleted: true },
      ],
    });
  }

  const gatePassSeeds = [
    { code: "GP-SUNRISE1", idx: 0, purpose: "Dental Checkup", status: "APPROVED" as const },
    { code: "GP-SUNRISE2", idx: 1, purpose: "Inter-School Olympiad", status: "APPROVED" as const },
    { code: "GP-SUNRISE3", idx: 5, purpose: "Family Function Early Leave", status: "PENDING" as const },
  ];
  for (const gp of gatePassSeeds) {
    const stu = createdStudents[gp.idx];
    if (!stu) continue;
    await prisma.gatePass.upsert({
      where: { passCode: gp.code },
      update: {},
      create: {
        schoolId: school.id,
        passCode: gp.code,
        type: "EARLY_LEAVE",
        studentId: stu.id,
        purpose: gp.purpose,
        requestedById: primaryParentUser.id,
        validUntil: new Date(Date.now() + 86400000 * 7),
        status: gp.status,
      },
    });
  }

  console.log(
    `Sunrise live demo ready: ${createdStudents.length} students across ${sectionConfigs.length} sections, ${teacherStaffList.length} teachers + ${opsStaffSeeds.length} staff.`
  );
}

main()
  .catch((e) => {
    console.error("Sunrise seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
