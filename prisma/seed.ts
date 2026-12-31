import {
  PrismaClient,
  Role,
  BoardType,
  Gender,
  DayOfWeek,
  SubjectType,
} from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { ROLE_PRESETS_25 } from "../src/lib/role-presets";
import { encryptField } from "../src/lib/crypto";

const prisma = new PrismaClient();

async function upsertSuperAdminUser(data: {
  email: string;
  name: string;
  passwordHash: string;
  phone?: string;
}) {
  const existing = await prisma.user.findFirst({
    where: { email: data.email, schoolId: null },
    select: { id: true },
  });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        passwordHash: data.passwordHash,
        role: Role.SUPER_ADMIN,
        schoolId: null,
        isActive: true,
      },
    });
  }
  return prisma.user.create({
    data: {
      email: data.email,
      name: data.name,
      passwordHash: data.passwordHash,
      role: Role.SUPER_ADMIN,
      schoolId: null,
      isActive: true,
      ...(data.phone ? { phone: data.phone } : {}),
    },
  });
}

async function main() {
  console.log("Seeding CampusCore for Sunrise Public School...");
  const passwordHash = await hashPassword("Password@123");

  // 1. Platform Super Admin (schoolId = null)
  await upsertSuperAdminUser({
    email: "superadmin@campus.com",
    name: "Aarav Mehta (Super Admin)",
    passwordHash,
    phone: "+91-9800000001",
  });

  // 2. Demo School: Sunrise Public School (slug: sunrise)
  const school = await prisma.school.upsert({
    where: { slug: "sunrise" },
    update: {
      name: "Sunrise Public School",
      isActive: true,
      institutionType: "SCHOOL",
      hasHostel: false,
      hasTransport: true,
      hasCourseRegistration: false,
      hasPlacements: false,
      hasOnlineExam: true,
      hasClubs: true,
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
      institutionType: "SCHOOL",
      hasHostel: false,
      hasTransport: true,
      hasCourseRegistration: false,
      hasPlacements: false,
      hasOnlineExam: true,
      hasClubs: true,
      enabledModules: [
        "ACADEMICS",
        "ADMISSIONS",
        "ATTENDANCE",
        "FEES",
        "EXAMS",
        "COMMUNICATION",
        "TRANSPORT",
        "AI_ASSISTANT",
      ],
    },
  });

  // 3. Academic Year 2026-27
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

  // 4. Classes Nursery to Class 12
  const classNames = [
    { name: "Nursery", order: -2 },
    { name: "LKG", order: -1 },
    { name: "UKG", order: 0 },
    ...Array.from({ length: 12 }, (_, i) => ({ name: `Class ${i + 1}`, order: i + 1 })),
  ];

  const classes: Record<string, string> = {};
  for (const c of classNames) {
    const rec = await prisma.classLevel.upsert({
      where: { schoolId_name: { schoolId: school.id, name: c.name } },
      update: {},
      create: {
        schoolId: school.id,
        name: c.name,
        displayOrder: c.order,
      },
    });
    classes[c.name] = rec.id;
  }

  // 5. Demo Users for Remaining 6 Roles
  await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "admin@sunrise.com" } },
    update: { passwordHash },
    create: {
      schoolId: school.id,
      email: "admin@sunrise.com",
      name: "Dr. Sunita Sharma (Principal)",
      passwordHash,
      role: Role.SCHOOL_ADMIN,
      phone: "+91-9811100001",
    },
  });

  const teacherUser = await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "teacher@sunrise.com" } },
    update: { passwordHash },
    create: {
      schoolId: school.id,
      email: "teacher@sunrise.com",
      name: "Rajesh Verma",
      passwordHash,
      role: Role.TEACHER,
      phone: "+91-9811100002",
    },
  });

  const teacherStaff = await prisma.staffProfile.upsert({
    where: { userId: teacherUser.id },
    update: {},
    create: {
      schoolId: school.id,
      userId: teacherUser.id,
      employeeCode: "SR-TCH-001",
      designation: "PGT Mathematics",
      department: "Mathematics",
      qualification: "M.Sc., B.Ed.",
      joiningDate: new Date("2022-04-01"),
    },
  });

  await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "accountant@sunrise.com" } },
    update: { passwordHash },
    create: {
      schoolId: school.id,
      email: "accountant@sunrise.com",
      name: "Vikram Malhotra",
      passwordHash,
      role: Role.ACCOUNTANT,
      phone: "+91-9811100003",
    },
  });

  await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "gatekeeper@sunrise.com" } },
    update: { passwordHash },
    create: {
      schoolId: school.id,
      email: "gatekeeper@sunrise.com",
      name: "Ramesh Singh",
      passwordHash,
      role: Role.GATEKEEPER,
      phone: "+91-9811100004",
    },
  });

  // 6. Sections A and B for Class 10
  const section10A = await prisma.section.upsert({
    where: {
      schoolId_academicYearId_classLevelId_name: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        classLevelId: classes["Class 10"],
        name: "A",
      },
    },
    update: {},
    create: {
      schoolId: school.id,
      academicYearId: academicYear.id,
      classLevelId: classes["Class 10"],
      name: "A",
      capacity: 40,
      classTeacherId: teacherStaff.id,
    },
  });

  const section10B = await prisma.section.upsert({
    where: {
      schoolId_academicYearId_classLevelId_name: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        classLevelId: classes["Class 10"],
        name: "B",
      },
    },
    update: {},
    create: {
      schoolId: school.id,
      academicYearId: academicYear.id,
      classLevelId: classes["Class 10"],
      name: "B",
      capacity: 40,
    },
  });

  // 7. 5 Subjects & Timetable
  const subjectData = [
    { name: "Mathematics", code: "MATH-101", type: SubjectType.CORE },
    { name: "Science", code: "SCI-102", type: SubjectType.CORE },
    { name: "English", code: "ENG-103", type: SubjectType.CORE },
    { name: "Social Studies", code: "SST-104", type: SubjectType.CORE },
    { name: "Computer Science", code: "CS-105", type: SubjectType.ELECTIVE },
  ];

  const subjects: Record<string, string> = {};
  for (const s of subjectData) {
    const sub = await prisma.subject.upsert({
      where: { schoolId_code: { schoolId: school.id, code: s.code } },
      update: {},
      create: { schoolId: school.id, ...s },
    });
    subjects[s.code] = sub.id;

    await prisma.classSubject.upsert({
      where: {
        schoolId_classLevelId_subjectId: {
          schoolId: school.id,
          classLevelId: classes["Class 10"],
          subjectId: sub.id,
        },
      },
      update: {},
      create: {
        schoolId: school.id,
        classLevelId: classes["Class 10"],
        subjectId: sub.id,
        teacherId: teacherStaff.id,
        maxMarks: 100,
        passMarks: 33,
      },
    });
  }

  const days: DayOfWeek[] = [
    DayOfWeek.MONDAY,
    DayOfWeek.TUESDAY,
    DayOfWeek.WEDNESDAY,
    DayOfWeek.THURSDAY,
    DayOfWeek.FRIDAY,
  ];
  for (const day of days) {
    await prisma.timetableSlot.upsert({
      where: {
        schoolId_sectionId_dayOfWeek_periodNumber: {
          schoolId: school.id,
          sectionId: section10A.id,
          dayOfWeek: day,
          periodNumber: 1,
        },
      },
      update: {},
      create: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        sectionId: section10A.id,
        subjectId: subjects["MATH-101"],
        teacherId: teacherStaff.id,
        dayOfWeek: day,
        periodNumber: 1,
        startTime: "08:30",
        endTime: "09:15",
        room: "Room 204",
      },
    });
  }

  // 8. Parent User & 10 Students (5 in Section A, 5 in Section B)
  const parentUser = await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "parent@sunrise.com" } },
    update: { passwordHash },
    create: {
      schoolId: school.id,
      email: "parent@sunrise.com",
      name: "Anil Kapoor",
      passwordHash,
      role: Role.PARENT,
      phone: "+91-9811100005",
    },
  });

  const parentProfile = await prisma.parentProfile.upsert({
    where: { userId: parentUser.id },
    update: {},
    create: {
      schoolId: school.id,
      userId: parentUser.id,
      occupation: "Software Architect",
      address: "Plot 42, Sector 12, Dwarka, New Delhi",
    },
  });

  const demoStudents = [
    { email: "student@sunrise.com", firstName: "Riya", lastName: "Kapoor", gender: Gender.FEMALE, roll: 1, adm: "SR-2026-001", sec: section10A.id, linkParent: true },
    { email: "arjun.nair@sunrise.com", firstName: "Arjun", lastName: "Nair", gender: Gender.MALE, roll: 2, adm: "SR-2026-002", sec: section10A.id, linkParent: false },
    { email: "diya.patel@sunrise.com", firstName: "Diya", lastName: "Patel", gender: Gender.FEMALE, roll: 3, adm: "SR-2026-003", sec: section10A.id, linkParent: false },
    { email: "kabir.singh@sunrise.com", firstName: "Kabir", lastName: "Singh", gender: Gender.MALE, roll: 4, adm: "SR-2026-004", sec: section10A.id, linkParent: false },
    { email: "ananya.roy@sunrise.com", firstName: "Ananya", lastName: "Roy", gender: Gender.FEMALE, roll: 5, adm: "SR-2026-005", sec: section10A.id, linkParent: false },
    { email: "rohan.kapoor@sunrise.com", firstName: "Rohan", lastName: "Kapoor", gender: Gender.MALE, roll: 1, adm: "SR-2026-006", sec: section10B.id, linkParent: true },
    { email: "sneha.iyer@sunrise.com", firstName: "Sneha", lastName: "Iyer", gender: Gender.FEMALE, roll: 2, adm: "SR-2026-007", sec: section10B.id, linkParent: false },
    { email: "vihaan.joshi@sunrise.com", firstName: "Vihaan", lastName: "Joshi", gender: Gender.MALE, roll: 3, adm: "SR-2026-008", sec: section10B.id, linkParent: false },
    { email: "tara.menon@sunrise.com", firstName: "Tara", lastName: "Menon", gender: Gender.FEMALE, roll: 4, adm: "SR-2026-009", sec: section10B.id, linkParent: false },
    { email: "dev.malik@sunrise.com", firstName: "Dev", lastName: "Malik", gender: Gender.MALE, roll: 5, adm: "SR-2026-010", sec: section10B.id, linkParent: false },
  ];

  for (const s of demoStudents) {
    const stuUser = await prisma.user.upsert({
      where: { schoolId_email: { schoolId: school.id, email: s.email } },
      update: { passwordHash },
      create: {
        schoolId: school.id,
        email: s.email,
        name: `${s.firstName} ${s.lastName}`,
        passwordHash,
        role: Role.STUDENT,
      },
    });

    const stuProfile = await prisma.studentProfile.upsert({
      where: { userId: stuUser.id },
      update: {},
      create: {
        schoolId: school.id,
        userId: stuUser.id,
        academicYearId: academicYear.id,
        sectionId: s.sec,
        admissionNumber: s.adm,
        rollNumber: s.roll,
        firstName: s.firstName,
        lastName: s.lastName,
        dob: new Date("2011-05-14"),
        gender: s.gender,
        bloodGroup: "O+",
        siblingGroupId: s.linkParent ? "KAPOOR-SIBLINGS" : null,
        address: "Dwarka, New Delhi",
      },
    });

    if (s.linkParent) {
      await prisma.studentParent.upsert({
        where: {
          studentId_parentId: { studentId: stuProfile.id, parentId: parentProfile.id },
        },
        update: {},
        create: {
          schoolId: school.id,
          studentId: stuProfile.id,
          parentId: parentProfile.id,
          isPrimary: true,
        },
      });
    }
  }

  // 9. Sample Fee Heads
  const feeHeads = [
    { name: "Tuition Fee", description: "Quarterly academic tuition fee", isOptional: false },
    { name: "Transport Fee", description: "School bus route fee", isOptional: true },
    { name: "Computer & Science Lab Fee", description: "Laboratory maintenance", isOptional: false },
    { name: "Annual Development Fee", description: "Yearly infrastructure & library", isOptional: false },
  ];
  for (const fh of feeHeads) {
    await prisma.feeHead.upsert({
      where: { schoolId_name: { schoolId: school.id, name: fh.name } },
      update: {},
      create: { schoolId: school.id, ...fh },
    });
  }

  // 10. Sample Admission Enquiry & Bus Route
  const existingEnquiry = await prisma.admissionEnquiry.findFirst({
    where: { schoolId: school.id, studentName: "Vivaan Joshi" },
  });
  if (!existingEnquiry) {
    await prisma.admissionEnquiry.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        applyingForClassId: classes["Class 1"],
        studentName: "Vivaan Joshi",
        dob: new Date("2020-08-22"),
        gender: Gender.MALE,
        parentName: "Neha Joshi",
        parentPhone: "+91-9899123456",
        parentEmail: "neha.joshi@example.com",
        previousSchool: "Little Steps Preschool",
      },
    });
  }

  await prisma.busRoute.upsert({
    where: { schoolId_routeName: { schoolId: school.id, routeName: "Route 01 - Dwarka Express" } },
    update: {},
    create: {
      schoolId: school.id,
      routeName: "Route 01 - Dwarka Express",
      vehicleNumber: "DL-1PC-4829",
      driverName: "Mahesh Yadav",
      driverPhone: "+91-9810098100",
      stops: [
        { name: "Sector 6 Market", pickupTime: "07:20", dropTime: "14:40" },
        { name: "Sector 12 Metro", pickupTime: "07:35", dropTime: "14:25" },
      ],
    },
  });

  // 11. Sample Fee Invoices (1 Pending, 1 Paid) for Riya Kapoor (student@sunrise.com)
  const riya = await prisma.studentProfile.findFirst({
    where: { schoolId: school.id, admissionNumber: "SR-2026-001" },
  });
  const tuitionHead = await prisma.feeHead.findFirst({
    where: { schoolId: school.id, name: "Tuition Fee" },
  });
  const adminUser = await prisma.user.findUnique({
    where: { schoolId_email: { schoolId: school.id, email: "admin@sunrise.com" } },
  });

  if (riya && tuitionHead) {
    await prisma.feeInvoice.upsert({
      where: { schoolId_invoiceNumber: { schoolId: school.id, invoiceNumber: "INV-2026-00001" } },
      update: {},
      create: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        studentId: riya.id,
        invoiceNumber: "INV-2026-00001",
        title: "Q1 Tuition Fee (Apr–Jun 2026)",
        dueDate: new Date("2026-04-10"),
        baseAmount: 15000,
        discountAmount: 0,
        totalAmount: 15000,
        paidAmount: 0,
        items: {
          create: { schoolId: school.id, feeHeadId: tuitionHead.id, amount: 15000 },
        },
      },
    });
  }

  // 12. Sample Published Exam Term, Schedules & Marks for NEP 2020 Report Card
  const term1 = await prisma.examTerm.upsert({
    where: { schoolId_academicYearId_name: { schoolId: school.id, academicYearId: academicYear.id, name: "Term 1 (Half Yearly)" } },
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

  if (riya) {
    const sampleMarks = [
      { code: "MATH-101", theory: 74, practical: 19, grade: "A1" },
      { code: "SCI-102", theory: 70, practical: 18, grade: "A2" },
      { code: "ENG-103", theory: 68, practical: 19, grade: "A2" },
    ];
    for (const sm of sampleMarks) {
      const sched = await prisma.examSchedule.upsert({
        where: {
          schoolId_examTermId_classLevelId_subjectId: {
            schoolId: school.id,
            examTermId: term1.id,
            classLevelId: classes["Class 10"],
            subjectId: subjects[sm.code],
          },
        },
        update: {},
        create: {
          schoolId: school.id,
          examTermId: term1.id,
          classLevelId: classes["Class 10"],
          subjectId: subjects[sm.code],
          examDate: new Date("2026-09-12"),
          maxMarks: 100,
          passMarks: 33,
          theoryMaxMarks: 80,
          practicalMaxMarks: 20,
        },
      });

      await prisma.examMark.upsert({
        where: {
          schoolId_examScheduleId_studentId: {
            schoolId: school.id,
            examScheduleId: sched.id,
            studentId: riya.id,
          },
        },
        update: {},
        create: {
          schoolId: school.id,
          examScheduleId: sched.id,
          studentId: riya.id,
          theoryMarks: sm.theory,
          practicalMarks: sm.practical,
          totalMarks: sm.theory + sm.practical,
          grade: sm.grade,
          enteredById: teacherUser.id,
        },
      });
    }
  }

  // 13. Sample Homework, Notice & Gate Pass
  const existingHw = await prisma.homework.findFirst({
    where: { schoolId: school.id, title: "Quadratic Equations — Exercise 4.2" },
  });
  if (!existingHw) {
    await prisma.homework.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        sectionId: section10A.id,
        subjectId: subjects["MATH-101"],
        teacherId: teacherStaff.id,
        title: "Quadratic Equations — Exercise 4.2",
        description: "Solve Q1 to Q10 in your Mathematics notebook and show all factorization steps.",
        dueDate: new Date("2026-12-15"),
      },
    });
  }

  if (adminUser) {
    const existingNotice = await prisma.notice.findFirst({
      where: { schoolId: school.id, title: "Winter Uniform & Annual Sports Day" },
    });
    if (!existingNotice) {
      await prisma.notice.create({
        data: {
          schoolId: school.id,
          title: "Winter Uniform & Annual Sports Day",
          content: "Students must wear full winter uniform from Monday. Annual Sports Day trials begin next week.",
          isPinned: true,
          publishedById: adminUser.id,
        },
      });
    }
  }

  if (riya) {
    await prisma.gatePass.upsert({
      where: { passCode: "GP-SUNRISE1" },
      update: {},
      create: {
        schoolId: school.id,
        passCode: "GP-SUNRISE1",
        type: "EARLY_LEAVE",
        studentId: riya.id,
        purpose: "Dental Checkup",
        requestedById: parentUser.id,
        validUntil: new Date(Date.now() + 86400000 * 7),
        status: "APPROVED",
      },
    });
  }

  // 14. Step 5 Seed: Additional Staff, Library Books, Expenses & Helpdesk Tickets
  const secTeacherUser = await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "science.teacher@sunrise.com" } },
    update: { passwordHash },
    create: {
      schoolId: school.id,
      email: "science.teacher@sunrise.com",
      name: "Priya Nair",
      passwordHash,
      role: Role.TEACHER,
      phone: "+91-9811100099",
    },
  });

  await prisma.staffProfile.upsert({
    where: { userId: secTeacherUser.id },
    update: {},
    create: {
      schoolId: school.id,
      userId: secTeacherUser.id,
      employeeCode: "SR-TCH-002",
      designation: "TGT Science",
      department: "Science",
      qualification: "M.Sc. Physics, B.Ed.",
      joiningDate: new Date("2023-06-01"),
    },
  });

  const libraryBooks = [
    { isbn: "978-8174506344", title: "NCERT Mathematics Class 10", author: "NCERT", category: "Textbook", totalCopies: 25, availableCopies: 24 },
    { isbn: "978-8173711466", title: "Wings of Fire", author: "A.P.J. Abdul Kalam", category: "Biography", totalCopies: 10, availableCopies: 10 },
    { isbn: "978-0132350884", title: "Introduction to Python & AI", author: "CampusPress", category: "Computer Science", totalCopies: 12, availableCopies: 12 },
  ];
  for (const b of libraryBooks) {
    await prisma.libraryBook.upsert({
      where: { schoolId_isbn: { schoolId: school.id, isbn: b.isbn } },
      update: {},
      create: { schoolId: school.id, ...b },
    });
  }

  if (adminUser) {
    const expCount = await prisma.schoolExpense.count({ where: { schoolId: school.id } });
    if (expCount === 0) {
      await prisma.schoolExpense.createMany({
        data: [
          {
            schoolId: school.id,
            title: "Campus Electricity & Solar Grid",
            category: "UTILITIES",
            amount: 4200,
            expenseDate: new Date("2026-12-01"),
            vendor: "BSES Rajdhani Power",
            recordedById: adminUser.id,
          },
          {
            schoolId: school.id,
            title: "Chemistry Lab Glassware",
            category: "SUPPLIES",
            amount: 3100,
            expenseDate: new Date("2026-12-03"),
            vendor: "Borosil Edu Supplies",
            recordedById: adminUser.id,
          },
        ],
      });
    }

    const ticketCount = await prisma.helpdeskTicket.count({ where: { schoolId: school.id } });
    if (ticketCount === 0) {
      await prisma.helpdeskTicket.create({
        data: {
          schoolId: school.id,
          createdById: parentUser.id,
          assignedToId: adminUser.id,
          subject: "Bus Route 01 Pickup Time Clarification",
          description: "Requesting confirmation of winter pickup time at Sector 12 Metro stop.",
          category: "TRANSPORT",
          priority: "MEDIUM",
          status: "OPEN",
        },
      });
    }
  }

  // 15. Step 6 Seed: 4 Realistic School Demo Leads
  const leadCount = await prisma.demoLead.count();
  if (leadCount === 0) {
    await prisma.demoLead.createMany({
      data: [
        {
          schoolName: "Delhi Heritage Public School",
          contactName: "Meenakshi Verma",
          designation: "Principal",
          phone: "+91-9811223344",
          email: "principal@delhiheritage.edu.in",
          city: "New Delhi",
          board: BoardType.CBSE,
          studentCount: 1250,
          status: "NEW",
          notes: "Interested in NEP 2020 report cards & UPI fee collection.",
        },
        {
          schoolName: "St. Xavier's High School",
          contactName: "Fr. Joseph D'Souza",
          designation: "Director",
          phone: "+91-9820112233",
          email: "director@stxavierspune.org",
          city: "Pune",
          board: BoardType.ICSE,
          studentCount: 1800,
          status: "DEMO_SCHEDULED",
          notes: "Demo scheduled for Friday 11:00 AM with Accounts & IT team.",
        },
        {
          schoolName: "Vidya Mandir Academy",
          contactName: "Suresh Agarwal",
          designation: "Trustee",
          phone: "+91-9829001122",
          email: "suresh@vidyamandirjaipur.in",
          city: "Jaipur",
          board: BoardType.CBSE,
          studentCount: 850,
          status: "CONTACTED",
          notes: "Requested Growth plan quote for 850 students.",
        },
        {
          schoolName: "Lotus Valley International",
          contactName: "Kavita Rao",
          designation: "Vice Principal",
          phone: "+91-9845009988",
          email: "kavita@lotusvalleyblr.edu.in",
          city: "Bengaluru",
          board: BoardType.IB,
          studentCount: 620,
          status: "NEW",
          notes: "Looking for QR gate pass & transport tracking.",
        },
      ],
    });
  }

  // 16. Step 8 Seed: Sunrise Education Group (2 Branches), 25 Role Presets & Ops Records
  const org = await prisma.organization.upsert({
    where: { slug: "sunrise-group" },
    update: {},
    create: {
      name: "Sunrise Education Group",
      slug: "sunrise-group",
    },
  });

  await prisma.school.update({
    where: { id: school.id },
    data: {
      organizationId: org.id,
      biometricApiKey: "bio_sunrise_demo_2026",
    },
  });

  const branchWest = await prisma.school.upsert({
    where: { slug: "sunrise-west" },
    update: { organizationId: org.id },
    create: {
      organizationId: org.id,
      name: "Sunrise Public School (West Campus)",
      slug: "sunrise-west",
      board: BoardType.CBSE,
      email: "west@sunrise.com",
      phone: "+91-11-45678955",
      city: "Gurugram",
      state: "Haryana",
      subscriptionPlan: "ENTERPRISE",
    },
  });

  await prisma.user.upsert({
    where: { schoolId_email: { schoolId: branchWest.id, email: "admin@sunrise-west.com" } },
    update: { schoolId: branchWest.id, role: Role.SCHOOL_ADMIN, isActive: true },
    create: {
      schoolId: branchWest.id,
      name: "Meera Kapoor (West Campus)",
      email: "admin@sunrise-west.com",
      phone: "+91-9811000099",
      passwordHash,
      role: Role.SCHOOL_ADMIN,
    },
  });

  // Seed all 25 RoleDefinitions for main branch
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

  // Multi-role assignment for Teacher (HoD + Class Teacher) & Principal
  if (adminUser && roleMap["PRINCIPAL"]) {
    await prisma.userRoleAssignment.upsert({
      where: { userId_roleDefId: { userId: adminUser.id, roleDefId: roleMap["PRINCIPAL"] } },
      update: {},
      create: {
        schoolId: school.id,
        userId: adminUser.id,
        roleDefId: roleMap["PRINCIPAL"],
        branchId: school.id,
        isPrimary: true,
      },
    });
  }

  if (roleMap["HOD"] && roleMap["CLASS_TEACHER"]) {
    await prisma.userRoleAssignment.upsert({
      where: { userId_roleDefId: { userId: teacherUser.id, roleDefId: roleMap["HOD"] } },
      update: {},
      create: {
        schoolId: school.id,
        userId: teacherUser.id,
        roleDefId: roleMap["HOD"],
        departmentName: "Mathematics",
        isPrimary: true,
      },
    });
    await prisma.userRoleAssignment.upsert({
      where: { userId_roleDefId: { userId: teacherUser.id, roleDefId: roleMap["CLASS_TEACHER"] } },
      update: {},
      create: {
        schoolId: school.id,
        userId: teacherUser.id,
        roleDefId: roleMap["CLASS_TEACHER"],
        sectionId: section10A.id,
        isPrimary: false,
      },
    });
  }

  // Sample Users for Key New Roles (Chairman, Warden, Nurse, Receptionist, Librarian, Driver, Lab Assistant)
  const newRoleUsers = [
    { email: "chairman@sunrise.com", name: "Shri R.K. Bansal (Chairman)", baseRole: Role.SCHOOL_ADMIN, roleCode: "OWNER_CHAIRMAN" },
    { email: "warden@sunrise.com", name: "Suresh Tiwari (Hostel Warden)", baseRole: Role.TEACHER, roleCode: "WARDEN" },
    { email: "nurse@sunrise.com", name: "Sister Anita Roy (Nurse)", baseRole: Role.TEACHER, roleCode: "NURSE" },
    { email: "receptionist@sunrise.com", name: "Pooja Malhotra (Front Desk)", baseRole: Role.ACCOUNTANT, roleCode: "RECEPTIONIST" },
    { email: "librarian@sunrise.com", name: "Alok Sen (Librarian)", baseRole: Role.TEACHER, roleCode: "LIBRARIAN" },
    { email: "driver@sunrise.com", name: "Mahesh Yadav (Bus Driver)", baseRole: Role.GATEKEEPER, roleCode: "DRIVER" },
    { email: "lab@sunrise.com", name: "Deepak Kumar (Lab Assistant)", baseRole: Role.TEACHER, roleCode: "LAB_ASSISTANT" },
  ];

  for (const nu of newRoleUsers) {
    const u = await prisma.user.upsert({
      where: { schoolId_email: { schoolId: school.id, email: nu.email } },
      update: { passwordHash },
      create: {
        schoolId: school.id,
        email: nu.email,
        name: nu.name,
        passwordHash,
        role: nu.baseRole,
      },
    });
    if (roleMap[nu.roleCode]) {
      await prisma.userRoleAssignment.upsert({
        where: { userId_roleDefId: { userId: u.id, roleDefId: roleMap[nu.roleCode] } },
        update: {},
        create: {
          schoolId: school.id,
          userId: u.id,
          roleDefId: roleMap[nu.roleCode],
          branchId: nu.roleCode === "OWNER_CHAIRMAN" ? branchWest.id : school.id,
          isPrimary: true,
        },
      });
    }
  }

  // Sample Operational Records (Front Desk, Hostel, Labs, Infirmary)
  if ((await prisma.visitorLog.count({ where: { schoolId: school.id } })) === 0) {
    await prisma.visitorLog.create({
      data: {
        schoolId: school.id,
        visitorName: "Rajeev Khanna",
        phone: "+91-9811554433",
        purpose: "Class 6 Admission Enquiry",
        personToMeet: "Admission Officer",
        type: "VISITOR",
      },
    });
  }

  const hostelRoom = await prisma.hostelRoom.upsert({
    where: { schoolId_blockName_roomNumber: { schoolId: school.id, blockName: "Tagore Bhawan", roomNumber: "104" } },
    update: {},
    create: {
      schoolId: school.id,
      blockName: "Tagore Bhawan",
      roomNumber: "104",
      capacity: 4,
      occupiedBeds: 1,
      wardenName: "Suresh Tiwari",
    },
  });

  if (riya) {
    await prisma.hostelAllocation.upsert({
      where: { schoolId_studentId: { schoolId: school.id, studentId: riya.id } },
      update: {},
      create: {
        schoolId: school.id,
        roomId: hostelRoom.id,
        studentId: riya.id,
        bedNumber: "B2",
      },
    });
  }

  if ((await prisma.labAsset.count({ where: { schoolId: school.id } })) === 0) {
    await prisma.labAsset.createMany({
      data: [
        { schoolId: school.id, labName: "Physics Lab", itemName: "Optical Bench Set", quantity: 12, condition: "GOOD" },
        { schoolId: school.id, labName: "Chemistry Lab", itemName: "Digital Titration Burettes", quantity: 20, condition: "GOOD" },
        { schoolId: school.id, labName: "Computer Lab", itemName: "Workstation PCs", quantity: 35, condition: "GOOD" },
      ],
    });
    await prisma.labBooking.create({
      data: {
        schoolId: school.id,
        labName: "Physics Lab",
        className: "Class 10-A",
        teacherName: "Priya Nair",
        slotDate: new Date(),
        slotTime: "10:15 - 11:00",
        topic: "Refraction through Glass Prism",
      },
    });
  }

  if (riya && (await prisma.medicalRecord.count({ where: { schoolId: school.id } })) === 0) {
    await prisma.medicalRecord.create({
      data: {
        schoolId: school.id,
        studentId: riya.id,
        symptoms: "Mild headache during morning assembly",
        treatment: "Rested 20 mins in infirmary, hydrated",
        notesEncrypted: encryptField("BP normal, no fever. Parent informed via SMS."),
        parentNotified: true,
        recordedById: teacherUser.id,
      },
    });
  }

  // 17. Step 9 Seed: Bus GPS, LMS Course (3 chapters/lessons) & Live Proctored Online Exam
  await prisma.busRoute.updateMany({
    where: { schoolId: school.id, routeName: "Route 01 - Dwarka Express" },
    data: {
      latitude: 28.5921,
      longitude: 77.046,
      speed: 32,
      currentStop: "Sector 12 Metro",
      tripStatus: "IN_TRANSIT",
      gpsUpdatedAt: new Date(),
    },
  });

  if ((await prisma.lmsCourse.count({ where: { schoolId: school.id } })) === 0) {
    const course = await prisma.lmsCourse.create({
      data: {
        schoolId: school.id,
        classLevelId: classes["Class 10"],
        subjectId: subjects["MATH-101"],
        teacherId: teacherUser.id,
        title: "Class 10 Mathematics — CBSE Board Prep",
        description: "Chapter-wise NCERT notes, formula sheets, and solved examples.",
      },
    });
    const chapters = [
      { title: "Chapter 1: Real Numbers", lessonTitle: "Euclid's Division Lemma (PDF Notes)", type: "PDF" },
      { title: "Chapter 2: Polynomials", lessonTitle: "Zeroes of a Polynomial (Video Lecture)", type: "VIDEO" },
      { title: "Chapter 4: Quadratic Equations", lessonTitle: "Discriminant & Roots Summary", type: "TEXT" },
    ];
    for (let i = 0; i < chapters.length; i++) {
      const ch = await prisma.lmsChapter.create({
        data: { schoolId: school.id, courseId: course.id, title: chapters[i].title, orderIndex: i + 1 },
      });
      await prisma.lmsLesson.create({
        data: {
          schoolId: school.id,
          chapterId: ch.id,
          title: chapters[i].lessonTitle,
          contentType: chapters[i].type,
          contentUrl: chapters[i].type === "TEXT" ? null : "https://ncert.nic.in/textbook.php",
          bodyText: chapters[i].type === "TEXT" ? "b^2 - 4ac > 0 gives two distinct real roots." : null,
          orderIndex: 1,
        },
      });
    }
  }

  if ((await prisma.onlineExam.count({ where: { schoolId: school.id } })) === 0) {
    const exam = await prisma.onlineExam.create({
      data: {
        schoolId: school.id,
        classLevelId: classes["Class 10"],
        subjectId: subjects["MATH-101"],
        teacherId: teacherUser.id,
        title: "Quadratic Equations — Proctored Quiz",
        durationMinutes: 15,
        totalMarks: 6,
        proctoringEnabled: true,
      },
    });
    await prisma.onlineQuestion.createMany({
      data: [
        {
          schoolId: school.id,
          examId: exam.id,
          type: "MCQ",
          prompt: "What is the discriminant of x^2 - 5x + 6 = 0?",
          options: ["1", "-1", "25", "49"],
          correctOptionIndex: 0,
          marks: 2,
          orderIndex: 1,
        },
        {
          schoolId: school.id,
          examId: exam.id,
          type: "MCQ",
          prompt: "How many real roots does x^2 + 4 = 0 have?",
          options: ["2", "1", "0", "Infinite"],
          correctOptionIndex: 2,
          marks: 2,
          orderIndex: 2,
        },
        {
          schoolId: school.id,
          examId: exam.id,
          type: "MCQ",
          prompt: "If one root of 2x^2 + kx - 6 = 0 is 2, find k.",
          options: ["-1", "1", "2", "-2"],
          correctOptionIndex: 0,
          marks: 2,
          orderIndex: 3,
        },
      ],
    });
  }

  // Demo College Tenant: Horizon Institute of Technology (slug: horizon)
  const college = await prisma.school.upsert({
    where: { slug: "horizon" },
    update: {
      name: "Horizon Institute of Technology",
      isActive: true,
      institutionType: "COLLEGE",
      hasHostel: true,
      hasTransport: false,
      hasCourseRegistration: true,
      hasPlacements: true,
      hasOnlineExam: true,
      hasClubs: true,
    },
    create: {
      name: "Horizon Institute of Technology",
      slug: "horizon",
      board: BoardType.STATE_BOARD,
      affiliationNo: "AICTE-1-984210",
      email: "registrar@horizon.edu",
      phone: "+91-80-41239800",
      address: "Knowledge Park Phase II, Whitefield",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560066",
      subscriptionPlan: "ENTERPRISE",
      institutionType: "COLLEGE",
      hasHostel: true,
      hasTransport: false,
      hasCourseRegistration: true,
      hasPlacements: true,
      hasOnlineExam: true,
      hasClubs: true,
      enabledModules: [
        "ACADEMICS",
        "ADMISSIONS",
        "ATTENDANCE",
        "FEES",
        "EXAMS",
        "COMMUNICATION",
        "LIBRARY",
        "AI_ASSISTANT",
      ],
    },
  });

  const collegeYear = await prisma.academicYear.upsert({
    where: { schoolId_name: { schoolId: college.id, name: "2026-2027" } },
    update: { isCurrent: true },
    create: {
      schoolId: college.id,
      name: "2026-2027",
      startDate: new Date("2026-07-01"),
      endDate: new Date("2027-05-31"),
      isCurrent: true,
    },
  });

  const collegeProgram = await prisma.classLevel.upsert({
    where: { schoolId_name: { schoolId: college.id, name: "B.Tech CSE" } },
    update: {},
    create: {
      schoolId: college.id,
      name: "B.Tech CSE",
      displayOrder: 1,
    },
  });

  const collegeSection = await prisma.section.upsert({
    where: {
      schoolId_academicYearId_classLevelId_name: {
        schoolId: college.id,
        academicYearId: collegeYear.id,
        classLevelId: collegeProgram.id,
        name: "Sem 4 - A",
      },
    },
    update: {},
    create: {
      schoolId: college.id,
      academicYearId: collegeYear.id,
      classLevelId: collegeProgram.id,
      name: "Sem 4 - A",
    },
  });

  await prisma.user.upsert({
    where: { schoolId_email: { schoolId: college.id, email: "admin@horizon.edu" } },
    update: { passwordHash },
    create: {
      email: "admin@horizon.edu",
      name: "Dr. Vikram Rao (Dean)",
      passwordHash,
      role: Role.SCHOOL_ADMIN,
      schoolId: college.id,
      phone: "+91-9800000101",
    },
  });

  const collegeStudentUser = await prisma.user.upsert({
    where: { schoolId_email: { schoolId: college.id, email: "student@horizon.edu" } },
    update: { passwordHash },
    create: {
      email: "student@horizon.edu",
      name: "Rohan Kulkarni",
      passwordHash,
      role: Role.STUDENT,
      schoolId: college.id,
      phone: "+91-9800000102",
    },
  });

  await prisma.studentProfile.upsert({
    where: {
      schoolId_admissionNumber: {
        schoolId: college.id,
        admissionNumber: "HIT-2024-042",
      },
    },
    update: { userId: collegeStudentUser.id, sectionId: collegeSection.id },
    create: {
      schoolId: college.id,
      userId: collegeStudentUser.id,
      academicYearId: collegeYear.id,
      sectionId: collegeSection.id,
      admissionNumber: "HIT-2024-042",
      rollNumber: 42,
      firstName: "Rohan",
      lastName: "Kulkarni",
      dob: new Date("2005-08-19"),
      gender: Gender.MALE,
      bloodGroup: "B+",
    },
  });

  // 14. Demo College Tenant: Apex Institute of Technology (slug: apex) with all 15 Role Accounts
  const apexPasswordHash = await hashPassword("Campus@123");
  const apex = await prisma.school.upsert({
    where: { slug: "apex" },
    update: {
      name: "Apex Institute of Technology",
      isActive: true,
      institutionType: "COLLEGE",
      hasHostel: true,
      hasTransport: true,
      hasCourseRegistration: true,
      hasPlacements: true,
      hasOnlineExam: true,
      hasClubs: true,
      hasLibrary: true,
    },
    create: {
      slug: "apex",
      name: "Apex Institute of Technology",
      board: BoardType.CBSE,
      city: "Bengaluru",
      state: "Karnataka",
      phone: "+91-80-4000-2025",
      email: "info@apex.edu",
      isActive: true,
      institutionType: "COLLEGE",
      hasHostel: true,
      hasTransport: true,
      hasCourseRegistration: true,
      hasPlacements: true,
      hasOnlineExam: true,
      hasClubs: true,
      hasLibrary: true,
    },
  });

  const apexYear = await prisma.academicYear.upsert({
    where: { schoolId_name: { schoolId: apex.id, name: "2025-26" } },
    update: { isCurrent: true },
    create: {
      schoolId: apex.id,
      name: "2025-26",
      startDate: new Date("2025-07-01"),
      endDate: new Date("2026-05-31"),
      isCurrent: true,
    },
  });

  const apexClass = await prisma.classLevel.upsert({
    where: { schoolId_name: { schoolId: apex.id, name: "B.Tech CSE" } },
    update: {},
    create: { schoolId: apex.id, name: "B.Tech CSE", displayOrder: 1 },
  });

  const apexSection = await prisma.section.upsert({
    where: {
      schoolId_academicYearId_classLevelId_name: {
        schoolId: apex.id,
        academicYearId: apexYear.id,
        classLevelId: apexClass.id,
        name: "Sem 4 - A",
      },
    },
    update: {},
    create: {
      schoolId: apex.id,
      academicYearId: apexYear.id,
      classLevelId: apexClass.id,
      name: "Sem 4 - A",
    },
  });

  const apexRoleMap = new Map<string, string>();
  for (const preset of ROLE_PRESETS_25) {
    const rd = await prisma.roleDefinition.upsert({
      where: { schoolId_code: { schoolId: apex.id, code: preset.code } },
      update: {
        displayName: preset.displayName,
        permissions: preset.permissions,
        isEnabled: true,
      },
      create: {
        schoolId: apex.id,
        code: preset.code,
        displayName: preset.displayName,
        tier: preset.tier,
        scope: preset.scope,
        permissions: preset.permissions,
        isEnabled: true,
      },
    });
    apexRoleMap.set(preset.code, rd.id);
  }

  const apexAccounts: Array<{
    email: string;
    name: string;
    role: Role;
    roleCode: string;
    targetUrl: string;
  }> = [
    { email: "director@apex.edu", name: "Dr. Arvind Nair (Director)", role: Role.SCHOOL_ADMIN, roleCode: "CEO_DIRECTOR", targetUrl: "/ops/group-overview" },
    { email: "principal@apex.edu", name: "Prof. Meera Krishnan (Principal)", role: Role.SCHOOL_ADMIN, roleCode: "PRINCIPAL", targetUrl: "/admin" },
    { email: "hr@apex.edu", name: "Kavita Sharma (HR Manager)", role: Role.SCHOOL_ADMIN, roleCode: "HR_MANAGER", targetUrl: "/ops/hr" },
    { email: "tpo@apex.edu", name: "Rajesh Verma (TPO)", role: Role.SCHOOL_ADMIN, roleCode: "TPO", targetUrl: "/ops/placements" },
    { email: "reception@apex.edu", name: "Sneha Iyer (Front Desk)", role: Role.TEACHER, roleCode: "RECEPTIONIST", targetUrl: "/ops/front-desk" },
    { email: "accountant@apex.edu", name: "Suresh Bansal (Accountant)", role: Role.ACCOUNTANT, roleCode: "ACCOUNTANT", targetUrl: "/accountant" },
    { email: "librarian@apex.edu", name: "Ananya Das (Librarian)", role: Role.TEACHER, roleCode: "LIBRARIAN", targetUrl: "/admin/library" },
    { email: "warden@apex.edu", name: "Ramesh Thakur (Hostel Warden)", role: Role.TEACHER, roleCode: "WARDEN", targetUrl: "/ops/hostel" },
    { email: "lab@apex.edu", name: "Deepak Joshi (Lab Assistant)", role: Role.TEACHER, roleCode: "LAB_ASSISTANT", targetUrl: "/ops/labs" },
    { email: "nurse@apex.edu", name: "Sister Priya Menon (Infirmary)", role: Role.TEACHER, roleCode: "NURSE", targetUrl: "/ops/infirmary" },
    { email: "driver@apex.edu", name: "Manoj Yadav (Bus Driver)", role: Role.TEACHER, roleCode: "DRIVER", targetUrl: "/ops/driver" },
    { email: "gatekeeper@apex.edu", name: "Vikram Singh (Security Guard)", role: Role.GATEKEEPER, roleCode: "SECURITY_SUPPORT", targetUrl: "/gatekeeper" },
    { email: "teacher@apex.edu", name: "Dr. Siddharth Rao (Faculty)", role: Role.TEACHER, roleCode: "CLASS_TEACHER", targetUrl: "/teacher" },
    { email: "student@apex.edu", name: "Aryan Kapoor (Student)", role: Role.STUDENT, roleCode: "STUDENT", targetUrl: "/student" },
    { email: "parent@apex.edu", name: "Sanjay Kapoor (Parent)", role: Role.PARENT, roleCode: "PARENT", targetUrl: "/parent" },
  ];

  const apexUserByEmail = new Map<string, string>();
  for (const acc of apexAccounts) {
    const u = await prisma.user.upsert({
      where: { schoolId_email: { schoolId: apex.id, email: acc.email } },
      update: { passwordHash: apexPasswordHash, role: acc.role, schoolId: apex.id, isActive: true, name: acc.name },
      create: {
        email: acc.email,
        name: acc.name,
        passwordHash: apexPasswordHash,
        role: acc.role,
        schoolId: apex.id,
        isActive: true,
      },
    });
    apexUserByEmail.set(acc.email, u.id);

    const rdId = apexRoleMap.get(acc.roleCode);
    if (rdId) {
      await prisma.userRoleAssignment.upsert({
        where: { userId_roleDefId: { userId: u.id, roleDefId: rdId } },
        update: { isPrimary: true, branchId: apex.id },
        create: { schoolId: apex.id, userId: u.id, roleDefId: rdId, branchId: apex.id, isPrimary: true },
      });
    }
  }

  const apexTeacherId = apexUserByEmail.get("teacher@apex.edu")!;
  await prisma.staffProfile.upsert({
    where: { userId: apexTeacherId },
    update: {},
    create: {
      schoolId: apex.id,
      userId: apexTeacherId,
      employeeCode: "APX-FAC-001",
      designation: "Assistant Professor",
      department: "Computer Science",
      joiningDate: new Date("2022-08-01"),
      salaryEncrypted: encryptField("65000"),
    },
  });

  const apexStudentUserId = apexUserByEmail.get("student@apex.edu")!;
  const apexStudent = await prisma.studentProfile.upsert({
    where: { schoolId_admissionNumber: { schoolId: apex.id, admissionNumber: "APX-2025-001" } },
    update: { userId: apexStudentUserId, sectionId: apexSection.id },
    create: {
      schoolId: apex.id,
      userId: apexStudentUserId,
      academicYearId: apexYear.id,
      sectionId: apexSection.id,
      admissionNumber: "APX-2025-001",
      rollNumber: 1,
      firstName: "Aryan",
      lastName: "Kapoor",
      dob: new Date("2005-05-12"),
      gender: Gender.MALE,
      bloodGroup: "O+",
    },
  });

  const apexParentUserId = apexUserByEmail.get("parent@apex.edu")!;
  const apexParent = await prisma.parentProfile.upsert({
    where: { userId: apexParentUserId },
    update: {},
    create: {
      schoolId: apex.id,
      userId: apexParentUserId,
      occupation: "Business",
    },
  });

  await prisma.studentParent.upsert({
    where: { studentId_parentId: { studentId: apexStudent.id, parentId: apexParent.id } },
    update: { isPrimary: true },
    create: { schoolId: apex.id, studentId: apexStudent.id, parentId: apexParent.id, isPrimary: true },
  });

  const existingApexDrive = await prisma.placementDrive.findFirst({ where: { schoolId: apex.id } });
  if (!existingApexDrive) {
    const drive = await prisma.placementDrive.create({
      data: {
        schoolId: apex.id,
        companyName: "Infosys",
        roleTitle: "Systems Engineer",
        packageText: "6.5 LPA",
        eligibility: "CGPA >= 6.5, No active backlogs",
        deadline: new Date(Date.now() + 21 * 86400000),
        isActive: true,
      },
    });
    await prisma.placementApplication.create({
      data: {
        schoolId: apex.id,
        driveId: drive.id,
        studentId: apexStudent.id,
        status: "APPLIED",
      },
    });
  }

  console.log("\n=== APEX COLLEGE DEMO ACCOUNTS (Tenant: apex.campuscore.website | Password: Campus@123) ===");
  console.table(
    apexAccounts.map((a) => ({
      Email: a.email,
      Role: a.roleCode,
      Password: "Campus@123",
      Dashboard: a.targetUrl,
    }))
  );

  // 15. Guaranteed Platform Admin & Sunrise Demo Accounts (Password: Admin@1234)
  const adminDemoHash = await hashPassword("Admin@1234");

  await upsertSuperAdminUser({
    email: "superadmin@campuscore.website",
    name: "CampusCore Super Admin",
    passwordHash: adminDemoHash,
  });

  await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "admin@sunrise.edu" } },
    update: { passwordHash: adminDemoHash, role: Role.SCHOOL_ADMIN, schoolId: school.id, isActive: true },
    create: {
      email: "admin@sunrise.edu",
      name: "Sunrise Principal",
      passwordHash: adminDemoHash,
      role: Role.SCHOOL_ADMIN,
      schoolId: school.id,
      isActive: true,
    },
  });

  const sunriseTeacherEdu = await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "teacher@sunrise.edu" } },
    update: { passwordHash: adminDemoHash, role: Role.TEACHER, schoolId: school.id, isActive: true },
    create: {
      email: "teacher@sunrise.edu",
      name: "Sunrise Faculty",
      passwordHash: adminDemoHash,
      role: Role.TEACHER,
      schoolId: school.id,
      isActive: true,
    },
  });

  await prisma.staffProfile.upsert({
    where: { userId: sunriseTeacherEdu.id },
    update: {},
    create: {
      schoolId: school.id,
      userId: sunriseTeacherEdu.id,
      employeeCode: "SR-FAC-EDU-01",
      designation: "Senior Teacher",
      department: "Academics",
      joiningDate: new Date("2024-04-01"),
      salaryEncrypted: encryptField("45000"),
    },
  });

  const sunriseStudentEdu = await prisma.user.upsert({
    where: { schoolId_email: { schoolId: school.id, email: "student@sunrise.edu" } },
    update: { passwordHash: adminDemoHash, role: Role.STUDENT, schoolId: school.id, isActive: true },
    create: {
      email: "student@sunrise.edu",
      name: "Sunrise Student",
      passwordHash: adminDemoHash,
      role: Role.STUDENT,
      schoolId: school.id,
      isActive: true,
    },
  });

  await prisma.studentProfile.upsert({
    where: { schoolId_admissionNumber: { schoolId: school.id, admissionNumber: "SR-2026-EDU-01" } },
    update: { userId: sunriseStudentEdu.id, sectionId: section10A.id },
    create: {
      schoolId: school.id,
      userId: sunriseStudentEdu.id,
      academicYearId: academicYear.id,
      sectionId: section10A.id,
      admissionNumber: "SR-2026-EDU-01",
      rollNumber: 99,
      firstName: "Sunrise",
      lastName: "Student",
      dob: new Date("2010-06-15"),
      gender: Gender.OTHER,
    },
  });

  console.log("\n=== GUARANTEED LOGIN ACCOUNTS ===");
  console.table([
    { Portal: "https://admin.campuscore.website/login", Email: "superadmin@campuscore.website", Password: "Admin@1234", Role: "SUPER_ADMIN" },
    { Portal: "https://sunrise.campuscore.website/login", Email: "admin@sunrise.edu", Password: "Admin@1234", Role: "SCHOOL_ADMIN" },
    { Portal: "https://sunrise.campuscore.website/login", Email: "teacher@sunrise.edu", Password: "Admin@1234", Role: "TEACHER" },
    { Portal: "https://sunrise.campuscore.website/login", Email: "student@sunrise.edu", Password: "Admin@1234", Role: "STUDENT" },
  ]);

  console.log("Seed completed successfully for Sunrise Public School, Horizon Institute & Apex College!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
