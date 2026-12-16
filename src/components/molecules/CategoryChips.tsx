import type { Category } from "@/lib/editorial/types";

/** Categorías con página propia, como enlaces. Sin categorías no renderiza nada. */
export function CategoryChips({ categories, className = "" }: { categories: Category[]; className?: string }) {
  if (!categories.length) return null;
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {categories.map((category) => (
        <li key={category.id}>
          <a
            href={category.path}
            className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-100"
          >
            {category.name}
          </a>
        </li>
      ))}
    </ul>
  );
}
