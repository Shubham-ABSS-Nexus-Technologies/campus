import { FeaturesPageClient } from "@/components/marketing/FeaturesPageClient";
import { buildFaqPageJsonLd, serializeJsonLd } from "@/lib/seo/jsonld";
import { FEATURES_FAQS } from "@/lib/seo/marketing-faqs";

export const metadata = {
  title: "Features | CampusCore School & College ERP",
  description:
    "Explore White-Label School Branding, Bulk Excel Import + Failed Rows Report, Fee Daybook, 30-Sec Attendance, NEP Report Cards, and Campus Security.",
};

export default function FeaturesPage() {
  const faqJsonLd = buildFaqPageJsonLd(FEATURES_FAQS);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />
      <FeaturesPageClient />
    </>
  );
}
