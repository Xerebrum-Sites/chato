import type { Metadata } from "next";
import { LEGAL_PATHS } from "./editorial/contract.mjs";
import { getSite } from "./editorial/store";
import type { LegalAudience, LegalDocument, LegalText } from "./editorial/types";

/**
 * Textos legales del snapshot (spec 0002). El texto se edita en el backoffice, nunca acá: este
 * archivo solo tiene los rótulos de la página. Solo se usa en componentes de servidor.
 */

export type LegalLocale = "es" | "en";

const paths = LEGAL_PATHS as Record<LegalDocument, Record<LegalLocale, string>>;

export interface LegalMessages {
  language: string;
  back: string;
  updated: string;
  contents: string;
  chooseVersion: string;
  audience: Record<LegalAudience, string>;
  versionNote: string;
  missing: string;
  title: Record<LegalDocument, string>;
  description: Record<LegalDocument, string>;
}

export const LEGAL_MESSAGES: Record<LegalLocale, LegalMessages> = {
  es: {
    language: "Español",
    back: "Volver al inicio",
    updated: "Última actualización",
    contents: "Contenido",
    chooseVersion: "Versión del documento",
    audience: { ar: "Argentina", intl: "Fuera de Argentina" },
    versionNote:
      "Te mostramos la versión según el país desde el que navegás. Se aplica la que corresponde al país de tu contratación.",
    missing: "El texto no está disponible en este momento.",
    title: { terms: "Términos y Condiciones", privacy: "Política de Privacidad" },
    description: {
      terms:
        "Términos y condiciones de uso de Axtroos: cuentas, suscripción y facturación, uso aceptable, inteligencia artificial, integraciones y responsabilidad.",
      privacy:
        "Política de privacidad de Axtroos. Conocé cómo recopilamos, usamos y protegemos tus datos.",
    },
  },
  en: {
    language: "English",
    back: "Back to home",
    updated: "Last updated",
    contents: "Contents",
    chooseVersion: "Document version",
    audience: { ar: "Argentina", intl: "Outside Argentina" },
    versionNote:
      "We show the version for the country you are browsing from. The one that applies is the one for the country of your contract.",
    missing: "This text is not available right now.",
    title: { terms: "Terms and Conditions", privacy: "Privacy Policy" },
    description: {
      terms:
        "Axtroos terms and conditions of use: accounts, subscription and billing, acceptable use, artificial intelligence, integrations and liability.",
      privacy: "Axtroos privacy policy. Learn how we collect, use and protect your data.",
    },
  },
};

const published = (): LegalText[] => getSite().snapshot.legal ?? [];

/** Las versiones publicadas de un documento en un idioma: primero Argentina. */
export function legalVersions(document: LegalDocument, locale: LegalLocale): LegalText[] {
  return published()
    .filter((text) => text.document === document && text.locale === locale)
    .sort((a, b) => a.audience.localeCompare(b.audience))
    .map((text) => ({ ...text, body_md: withLiveLinks(text.body_md) }));
}

/** Idiomas en los que el documento está publicado, con su ruta. */
export function legalLanguages(document: LegalDocument): { locale: LegalLocale; path: string }[] {
  return (Object.keys(LEGAL_MESSAGES) as LegalLocale[])
    .filter((locale) => published().some((t) => t.document === document && t.locale === locale))
    .map((locale) => ({ locale, path: paths[document][locale] }));
}

/** Rutas de las traducciones publicadas; las de español ya son páginas fijas del sitio. */
export function translatedLegalPaths(): string[] {
  return (Object.keys(paths) as LegalDocument[]).flatMap((document) =>
    legalLanguages(document)
      .filter(({ locale }) => locale !== "es")
      .map(({ path }) => path),
  );
}

/** Un texto puede enlazar a otro cuya traducción no se publicó: ese enlace va al español. */
function withLiveLinks(markdown: string): string {
  const live = translatedLegalPaths();
  return (Object.keys(paths) as LegalDocument[]).reduce(
    (text, document) =>
      live.includes(paths[document].en)
        ? text
        : text.replaceAll(`](${paths[document].en})`, `](${paths[document].es})`),
    markdown,
  );
}

export function legalMetadata(document: LegalDocument, locale: LegalLocale): Metadata {
  const languages = legalLanguages(document);
  const messages = LEGAL_MESSAGES[locale];
  return {
    title: messages.title[document],
    description: messages.description[document],
    alternates: {
      canonical: paths[document][locale],
      ...(languages.length > 1
        ? { languages: Object.fromEntries(languages.map((l) => [l.locale, l.path])) }
        : {}),
    },
  };
}
