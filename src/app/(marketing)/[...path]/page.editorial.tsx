import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/editorial/seo";
import { pathToSegments, segmentsToPath } from "@/lib/editorial/site";
import { getSeoContext, getSite } from "@/lib/editorial/store";
import { EditorialView } from "./views";

/**
 * Todas las páginas editoriales (blog, novedades, casos, categorías, autores y su paginación)
 * salen de esta única ruta, a partir del `path` de cada recurso del snapshot.
 *
 * El archivo lleva la extensión `.editorial.tsx`: `next.config.ts` solo la registra cuando el
 * snapshot trae contenido, porque con `output: "export"` una ruta dinámica sin parámetros es un
 * error de build. Sin contenido, esta ruta no existe y el sitio queda como antes.
 */
export const dynamicParams = false;

type Params = { params: Promise<{ path: string[] }> };

export function generateStaticParams() {
  return getSite().pages.map((page) => ({ path: pathToSegments(page.path) }));
}

async function resolve({ params }: Params) {
  const { path } = await params;
  const site = getSite();
  const page = site.byPath.get(segmentsToPath(path));
  if (!page) notFound();
  return { site, page };
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const { site, page } = await resolve(props);
  return pageMetadata(site, page, getSeoContext());
}

export default async function EditorialPage(props: Params) {
  const { site, page } = await resolve(props);
  return <EditorialView site={site} page={page} ctx={getSeoContext()} />;
}
