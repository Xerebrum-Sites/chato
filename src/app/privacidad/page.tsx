import { LegalPage } from "@/components/organisms/LegalPage";
import { legalMetadata } from "@/lib/legal";

export const metadata = legalMetadata("privacy", "es");

export default function PrivacidadPage() {
  return <LegalPage document="privacy" locale="es" />;
}
