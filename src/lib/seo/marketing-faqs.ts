export interface MarketingFaqItem {
  q: string;
  a: string;
}

export const HOME_FAQS: readonly MarketingFaqItem[] = [
  {
    q: "How fast can our school go live with existing Excel student lists?",
    a: "Within 24 hours. Download our formatted .xlsx template, paste your student, staff, or fee rows (up to 2,000 rows per upload), and upload. Valid rows save instantly while any errors are exported into a Failed Rows Excel report.",
  },
  {
    q: "Do we get our own school branding on the login page?",
    a: "Yes. Your portal (yourschool.campuscore.website) displays your official school logo, custom campus background photo, and primary brand color.",
  },
  {
    q: "Do you provide training for our teachers, clerks, and accountant?",
    a: "Yes. Every plan includes dedicated live onboarding and staff training sessions for your office clerks, fee accountant, and teachers.",
  },
  {
    q: "How safe is our school's student and financial data?",
    a: "Every school operates in a strictly isolated tenant workspace with automated daily backups, AES-256-GCM encryption, and immutable audit logs.",
  },
];

export const FEATURES_FAQS: readonly MarketingFaqItem[] = [
  {
    q: "Who uses CampusCore?",
    a: "CampusCore is built for Indian CBSE, ICSE, and State Board schools as well as colleges and educational trusts. Dedicated portals serve principals, school admins, accountants, teachers, students, parents, hostel wardens, and gatekeepers.",
  },
  {
    q: "Which roles get portal access in CampusCore?",
    a: "CampusCore includes seven role-based portals: School Admin, Accountant, Teacher, Student, Parent, Warden, and Gatekeeper. Each role sees only the modules and permissions assigned to it.",
  },
  {
    q: "How are school fees paid online and reconciled?",
    a: "Parents pay tuition and school fees from home via UPI or Cards with instant email and PDF receipts, while the fee counter records Cash, Cheque, and Counter UPI into a daily Accountant Daybook. Online parent payments settle directly into the school's own payment gateway and bank account with ₹0 CampusCore platform markup.",
  },
  {
    q: "How do parents view daily attendance, homework, and receipts?",
    a: "Through the Parent Portal, families receive automated absent alerts when teachers mark classroom attendance, check homework updates and bus route details, pay fees online, download official receipts, and switch between multiple children under one login.",
  },
  {
    q: "How fast can a school migrate student records from Excel?",
    a: "Schools can go live within 24 hours. Download formatted .xlsx templates for Students, Staff, Classes, Fees, Library, Hostel, or Transport, upload up to 2,000 rows per batch, and download a Failed Rows Report for any errors while valid rows save immediately.",
  },
  {
    q: "Does CampusCore support NEP 2020 report cards, online quizzes, and certificates?",
    a: "Yes. Schools can publish print-ready NEP 2020 Report Cards with automatic CBSE/ICSE 8-point grading, College SGPA/CGPA transcripts, timed online MCQ quizzes, and QR-verifiable Transfer, Bonafide, and Character certificates.",
  },
  {
    q: "How is school data protected and backed up?",
    a: "Every school runs in an isolated tenant workspace scoped by school_id on its own white-label subdomain, with AES-256-GCM field encryption, Email OTP 2FA, immutable audit logs, automated daily backups, and 1-click Excel/CSV exports.",
  },
];
