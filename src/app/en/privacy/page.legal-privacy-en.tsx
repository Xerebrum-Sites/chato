import { LegalPage } from "@/components/organisms/LegalPage";
import { legalMetadata } from "@/lib/legal";

export const metadata = legalMetadata("privacy", "en");

export default function PrivacyPage() {
  return <LegalPage document="privacy" locale="en" />;
}
