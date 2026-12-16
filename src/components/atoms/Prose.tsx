import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { extractHeadings, plainText, renderedLevel, shallowestLevel, slugifyHeading } from "@/lib/editorial/site";

interface ProseProps {
  /** Markdown sin HTML crudo (la plataforma y el build lo garantizan). */
  markdown: string;
  /** Nivel HTML del título más alto del cuerpo. 2 por defecto; la página ya tiene su `h1`. */
  baseLevel?: number;
  className?: string;
}

interface HastNode {
  type?: string;
  value?: string;
  children?: HastNode[];
}

const nodeText = (node: HastNode | undefined): string =>
  !node ? "" : node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(nodeText).join("");

const isExternal = (href: string) => /^https?:\/\//i.test(href);

/**
 * Markdown a React sin `dangerouslySetInnerHTML` y con HTML ignorado. Los enlaces externos llevan
 * `rel="noopener noreferrer"`; los títulos se bajan para que la página conserve un único `h1`.
 * Las imágenes del cuerpo no se renderizan: las imágenes de una publicación vienen del snapshot
 * (portada, logo, foto) con sus dimensiones y texto alternativo verificados.
 */
export function Prose({ markdown, baseLevel = 2, className = "" }: ProseProps) {
  const shallowest = shallowestLevel(extractHeadings(markdown)) ?? 1;
  const used = new Map<string, number>();

  const heading = (level: number) => {
    const Tag = `h${renderedLevel(level, shallowest, baseLevel)}` as "h2";
    const Heading = ({ node, children }: { node?: HastNode; children?: ReactNode }) => {
      const base = slugifyHeading(plainText(nodeText(node)));
      const seen = used.get(base) ?? 0;
      used.set(base, seen + 1);
      return <Tag id={seen ? `${base}-${seen + 1}` : base}>{children}</Tag>;
    };
    return Heading;
  };

  const components: Components = {
    h1: heading(1),
    h2: heading(2),
    h3: heading(3),
    h4: heading(4),
    h5: heading(5),
    h6: heading(6),
    a: ({ href = "", children }) =>
      isExternal(href) ? (
        <a href={href} rel="noopener noreferrer">
          {children}
        </a>
      ) : (
        <a href={href}>{children}</a>
      ),
    img: () => null,
  };

  return (
    <div className={`prose-ax ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
