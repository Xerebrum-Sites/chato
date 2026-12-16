import { ChevronRight } from "lucide-react";
import type { Crumb } from "@/lib/editorial/seo";

/** Migas de pan. La última es la página actual y no es un enlace. */
export function Breadcrumbs({ crumbs, label }: { crumbs: Crumb[]; label: string }) {
  return (
    <nav aria-label={label} className="mb-6 text-sm text-gray-600">
      <ol className="flex flex-wrap items-center gap-1.5">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={`${crumb.name}-${index}`} className="flex items-center gap-1.5">
              {crumb.path && !last ? (
                <a href={crumb.path} className="font-medium text-violet-700 underline-offset-2 hover:underline">
                  {crumb.name}
                </a>
              ) : (
                <span aria-current={last ? "page" : undefined} className="text-gray-700">
                  {crumb.name}
                </span>
              )}
              {!last && <ChevronRight className="h-3.5 w-3.5 text-gray-400" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
