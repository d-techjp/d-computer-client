import Link from "next/link";

import type { Category } from "@/features/catalog/types";
import { categoryHref } from "@/features/products/filters";

/**
 * Direct children of the selected category, shown as wrapping pills next to
 * the page heading. Wrapping (not a horizontal scroller) keeps every option
 * visible on phones, while staying small enough not to compete with the grid.
 */
export function CategoryRail({
  categories,
}: {
  categories: Category[];
}) {
  if (categories.length === 0) return null;

  return (
    <nav aria-label="Subcategories" className="flex flex-wrap gap-2">
      {categories.map((category) => (
        <Link
          key={category.id}
          href={categoryHref(category.slug)}
          className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12.5px] font-bold transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {category.name}
        </Link>
      ))}
    </nav>
  );
}
