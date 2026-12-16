import type { Heading } from "@/lib/editorial/site";

/** Tabla de contenido con anclas; el que la usa decide si hay suficientes títulos. */
export function TableOfContents({ items, title }: { items: Heading[]; title: string }) {
  if (!items.length) return null;
  return (
    <nav aria-labelledby="toc-title" className="my-8 rounded-2xl border border-gray-200 bg-gray-50 p-5">
      <p id="toc-title" className="mb-3 text-sm font-bold uppercase tracking-wide text-gray-700">
        {title}
      </p>
      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-gray-700">
        {items.map((item) => (
          <li key={item.id}>
            <a href={`#${item.id}`} className="text-violet-700 hover:underline">
              {item.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
