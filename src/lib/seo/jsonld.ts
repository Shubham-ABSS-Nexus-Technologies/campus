import { SITE_URL } from "@/lib/seo";
import type { MarketingFaqItem } from "./marketing-faqs";

const CAMPUSCORE_FEATURES = [
  "Bulk Excel Import (up to 2,000 rows per upload) with error reports",
  "White-Label Institution Subdomain & Custom Login Branding",
  "Daily Attendance, Timetables, Substitutions, Homework & Syllabus",
  "Parent UPI & Card Fee Checkout, Counter Daybook & Tally Prime XML Export",
  "CBSE 8-Point Grading, NEP 2020 Report Cards & College SGPA/CGPA Transcripts",
  "Online MCQ Quizzes & AI Circular/Question Tools",
  "QR-Verifiable Transfer, Bonafide & Digital ID Cards",
  "Library Circulation, Bus Transport Routes, Hostel & Gatekeeper QR Verification",
  "Campus Placement Drives (TPO) & Lab Practical Slot Booking",
  "AES-256-GCM Field Encryption, Audit Logs & Campus Backups",
];

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "CampusCore",
    url: SITE_URL,
    logo: `${SITE_URL}/images/campuscore-logo.svg`,
    email: "support@campuscore.website",
    description:
      "Multi-tenant School and College ERP with role-based portals, admissions, attendance, fee daybook, exams, and campus operations.",
  };
}

export function buildSoftwareApplicationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "CampusCore",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    url: SITE_URL,
    description:
      "Branded School and College ERP portal for fees, attendance, exams, admissions, parent updates, and campus operations.",
    featureList: CAMPUSCORE_FEATURES,
  };
}

export function buildWebPageJsonLd({
  name,
  description,
  path,
}: {
  name: string;
  description: string;
  path: string;
}) {
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name,
    description,
    url,
  };
}

export function buildFaqPageJsonLd(items: readonly MarketingFaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
