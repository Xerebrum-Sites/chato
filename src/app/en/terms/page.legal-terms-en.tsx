import { LegalPage } from "@/components/organisms/LegalPage";
import { legalMetadata } from "@/lib/legal";

export const metadata = legalMetadata("terms", "en");

export default function TermsPage() {
  return <LegalPage document="terms" locale="en" />;
}
