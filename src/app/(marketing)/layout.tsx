import { Navbar } from "@/components/organisms/Navbar";
import { Footer } from "@/components/organisms/Footer";
import { getSectionLinks } from "@/lib/editorial/store";

/**
 * Layout compartido por todas las páginas comerciales (home, producto, modos,
 * casos de uso, precios, herramientas, contacto). Aporta el mega menú y el
 * footer para las páginas comerciales.
 *
 * Las páginas legales viven fuera de este grupo y conservan su header propio.
 * Blog, novedades y casos de éxito se enlazan solo si el snapshot trae contenido.
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const editorialLinks = getSectionLinks();
  return (
    <>
      <Navbar extraLinks={editorialLinks} />
      <main>{children}</main>
      <Footer extraLinks={editorialLinks} />
    </>
  );
}
