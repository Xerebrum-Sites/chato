import Link from "next/link";
import { Prose } from "@/components/atoms/Prose";
import { extractHeadings, tableOfContents } from "@/lib/editorial/site";
import type { LegalDocument, LegalText } from "@/lib/editorial/types";
import {
  LEGAL_MESSAGES,
  legalLanguages,
  legalVersions,
  type LegalLocale,
  type LegalMessages,
} from "@/lib/legal";
import { LegalVersions } from "./LegalVersions";

const DATE_LOCALE: Record<LegalLocale, string> = { es: "es-AR", en: "en-US" };

function formatDate(isoDate: string, locale: LegalLocale): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(DATE_LOCALE[locale], {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function LegalBody({
  text,
  locale,
  messages,
}: {
  text: LegalText;
  locale: LegalLocale;
  messages: LegalMessages;
}) {
  const contents = tableOfContents(extractHeadings(text.body_md));
  return (
    <>
      <p className="mb-8 text-sm text-gray-500">
        {messages.updated}:{" "}
        <strong className="text-gray-700">{formatDate(text.updated_on, locale)}</strong>
      </p>
      {contents.length > 0 && (
        <nav
          aria-label={messages.contents}
          className="mb-12 rounded-2xl border border-gray-100 bg-gray-50 p-6"
        >
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-gray-500">
            {messages.contents}
          </p>
          <ol className="space-y-2">
            {contents.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="text-sm text-gray-600 transition-colors hover:text-violet-600"
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <Prose markdown={text.body_md} />
    </>
  );
}

export function LegalPage({ document, locale }: { document: LegalDocument; locale: LegalLocale }) {
  const messages = LEGAL_MESSAGES[locale];
  const versions = legalVersions(document, locale);
  const languages = legalLanguages(document);

  return (
    <div lang={locale} className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 border-b border-gray-100 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/actros-logo.svg?v=1" alt="Axtroos" className="h-9 w-auto" />
          </Link>
          <Link href="/" className="text-sm text-gray-500 transition-colors hover:text-violet-600">
            ← {messages.back}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-8 border-b border-gray-100 pb-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-violet-600">
            Legal
          </p>
          <h1 className="text-4xl font-black text-gray-900">
            {versions[0]?.title ?? messages.title[document]}
          </h1>
          {languages.length > 1 && (
            <ul className="mt-4 flex gap-4 text-sm">
              {languages.map((language) => (
                <li key={language.locale} lang={language.locale}>
                  {language.locale === locale ? (
                    <span aria-current="page" className="font-semibold text-gray-900">
                      {LEGAL_MESSAGES[language.locale].language}
                    </span>
                  ) : (
                    <Link
                      href={language.path}
                      hrefLang={language.locale}
                      className="text-violet-700 hover:underline"
                    >
                      {LEGAL_MESSAGES[language.locale].language}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {versions.length > 0 ? (
          <LegalVersions
            groupLabel={messages.chooseVersion}
            note={messages.versionNote}
            versions={versions.map((text) => ({
              audience: text.audience,
              label: messages.audience[text.audience],
              content: <LegalBody text={text} locale={locale} messages={messages} />,
            }))}
          />
        ) : (
          <p className="text-gray-600">{messages.missing}</p>
        )}

        <div className="mt-16 border-t border-gray-100 pt-8 text-center">
          <Link
            href="/"
            className="inline-block text-sm font-medium text-violet-600 transition-colors hover:text-violet-700"
          >
            ← {messages.back}
          </Link>
        </div>
      </main>
    </div>
  );
}
