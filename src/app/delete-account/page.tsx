import type { Metadata } from "next";
import { DeleteAccountClient } from "@/components/marketing/DeleteAccountClient";
import { buildPublicMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Account & Data Deletion Request | CampusCore",
  description:
    "Submit a verified account deactivation or personal data erasure request under India's DPDP Act, 2023 across CampusCore portals.",
  path: "/delete-account",
  noIndex: true,
});

export default function DeleteAccountPage() {
  return <DeleteAccountClient />;
}
