import type { Metadata } from "next";
import { BookDemoClient } from "@/components/saas/BookDemoClient";
import { buildPublicMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Book a Free School ERP Demo | CampusCore",
  description:
    "Schedule a 15-minute guided walkthrough of your branded school ERP portal with free Excel data migration and dedicated staff onboarding.",
  path: "/book-demo",
});

export default function BookDemoPage() {
  return <BookDemoClient />;
}
