import { LegalPage } from "@/components/organisms/LegalPage";
import { legalMetadata } from "@/lib/legal";

export const metadata = legalMetadata("terms", "es");

export default function TerminosPage() {
  return <LegalPage document="terms" locale="es" />;
}
