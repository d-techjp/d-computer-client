import { DEFAULT_SORT, activeFilterEntries, categoryHref, type ProductQuery } from "./filters";

/**
 * Which listing URLs search engines should index, and what each one's canonical is.
 *
 * - `/products` and `/products?category=<slug>` are landing pages worth ranking: "gaming PC",
 *   "laptop"… are the searches a category page answers.
 * - Everything else (brand/price/attribute filters, a sort order, a search term, page 2+) is a
 *   permutation of one of those. It stays out of the index and points its canonical at the
 *   landing page it refines, so the site is not drowned in near-duplicate result pages.
 */
export function listingSeo(query: ProductQuery): { canonical: string; indexable: boolean } {
  const canonical = query.category ? categoryHref(query.category) : "/products";
  const refinements = activeFilterEntries(query).filter((entry) => entry.key !== "category");
  const indexable =
    refinements.length === 0 && query.sort === DEFAULT_SORT && query.q === "" && query.page <= 1;

  return { canonical, indexable };
}
