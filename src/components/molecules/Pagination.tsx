import { ArrowLeft, ArrowRight } from "lucide-react";
import { pagePath } from "@/lib/editorial/site";
import type { Messages } from "@/lib/editorial/messages";

interface PaginationProps {
  basePath: string;
  page: number;
  pages: number;
  messages: Messages;
}

/** Anterior / siguiente con la posición actual. No se muestra si hay una sola página. */
export function Pagination({ basePath, page, pages, messages }: PaginationProps) {
  if (pages <= 1) return null;
  const link = "inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-violet-700 hover:border-violet-300 hover:bg-violet-50";
  return (
    <nav aria-label={messages.pagination} className="mt-12 flex items-center justify-between gap-4">
      {page > 1 ? (
        <a href={pagePath(basePath, page - 1)} rel="prev" className={link}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {messages.previous}
        </a>
      ) : (
        <span />
      )}
      <span className="text-sm text-gray-600" aria-current="page">
        {messages.pageOf(page, pages)}
      </span>
      {page < pages ? (
        <a href={pagePath(basePath, page + 1)} rel="next" className={link}>
          {messages.next}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
      ) : (
        <span />
      )}
    </nav>
  );
}
