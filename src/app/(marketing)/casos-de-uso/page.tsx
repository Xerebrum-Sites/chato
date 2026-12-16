import type { Metadata } from "next";
import { PageHero } from "@/components/organisms/PageHero";
import { IndustriesShowcase } from "@/components/organisms/IndustriesShowcase";
import { CtaSection } from "@/components/organisms/CtaSection";
import { URLS } from "@/lib/config";
import { TrialCopy } from "@/components/atoms/TrialCopy";
import { getMessages } from "@/lib/editorial/messages";
import { SECTION_PATHS } from "@/lib/editorial/site";
import { getSite } from "@/lib/editorial/store";

export const metadata: Metadata = {
  title: "Casos de uso — Axtroos para tu industria",
  description:
    "Moda, gastronomía, salud, servicios, belleza, educación, ecommerce, inmobiliaria y turismo: descubrí cómo Axtroos ordena la atención al cliente en tu rubro.",
  alternates: { canonical: "/casos-de-uso/" },
};

export default function CasosDeUsoPage() {
  const site = getSite();
  return (
    <>
      <PageHero
        badge="Industrias"
        badgeVariant="green"
        title={
          <>
            Cada industria conversa <span className="gradient-text">a su manera</span>
          </>
        }
        subtitle="Moda, gastronomía, salud, servicios y cada rubro tienen recorridos distintos. Axtroos organiza los canales y adapta la operación a lo que realmente pasa en tu negocio."
        primaryCta={{ label: <TrialCopy />, href: URLS.signIn }}
        secondaryCta={{ label: "Hablar con nosotros", href: "/contacto/" }}
        imageSrc="/images/brand/hero-industries-v1.webp"
        imageLabel="Ecosistema de industrias conectadas a una estación de trabajo de Axtroos: moda, gastronomía, salud, belleza, educación, ecommerce, inmobiliaria y turismo"
      />
      <IndustriesShowcase />
      {site.has.stories && (
        <p className="mx-auto max-w-7xl px-4 pb-16 text-center font-semibold sm:px-6 lg:px-8">
          <a href={SECTION_PATHS.stories} className="text-violet-700 underline-offset-2 hover:underline">
            {getMessages(site.snapshot.locale.code).story.fromUseCases}
          </a>
        </p>
      )}
      <CtaSection />
    </>
  );
}
