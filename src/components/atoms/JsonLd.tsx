import { jsonLdString } from "@/lib/editorial/seo";

/** Datos estructurados en un `<script>`; escapa `<` como indica la guía de JSON-LD de Next. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
