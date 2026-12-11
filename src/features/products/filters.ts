/**
 * The shared vocabulary of the catalogue listing: what can be filtered, how
 * the whole selection round-trips through the URL, and how it maps onto the
 * backend's query params.
 *
 * It lives outside `server/` on purpose. The service filters with it, the
 * sidebar renders from it, and the route handler validates with it — one
 * definition, so a filter can never mean one thing to the UI and another to
 * the data layer. Nothing here touches React or the network, which keeps it
 * importable from a Server Component and a Client Component alike.
 *
 * Category is single-select and carried as a *slug*, which keeps
 * `/products?category=laptop` readable and indexable. The refinement groups —
 * brand, the category's attributes, price range — are multi-select: values in
 * one group widen the result (OR), separate groups narrow it (AND). The option
 * lists and their product counts come from the backend's `/products/facets`.
 */

/** A price range as the backend spells it: `min-max`, open-ended as `min-`. */
const PRICE_RANGE_PATTERN = /^\d{1,9}-\d{0,9}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Keeps a hand-edited URL from turning into an oversized backend query. */
const MAX_VALUES_PER_GROUP = 30;

export type PriceBound = { min: number; max: number | null };

/** `null` for anything that is not a well-formed, non-empty range. */
export function parsePriceRange(key: string): PriceBound | null {
  if (!PRICE_RANGE_PATTERN.test(key)) return null;

  const [minPart, maxPart] = key.split("-");
  const min = Number(minPart);
  const max = maxPart === "" ? null : Number(maxPart);

  return max !== null && max <= min ? null : { min, max };
}

export const SORT_OPTIONS = ["featured", "price-asc", "price-desc", "name"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];
export const DEFAULT_SORT: SortOption = "featured";

/** What the backend's `sortBy`/`sortOrder` pair should be for a given UI sort. */
export function sortParams(sort: SortOption): { sortBy: string; sortOrder: "ASC" | "DESC" } {
  switch (sort) {
    case "price-asc":
      return { sortBy: "minPrice", sortOrder: "ASC" };
    case "price-desc":
      return { sortBy: "minPrice", sortOrder: "DESC" };
    case "name":
      return { sortBy: "name", sortOrder: "ASC" };
    case "featured":
      return { sortBy: "createdAt", sortOrder: "DESC" };
  }
}

export type ProductQuery = {
  /** Free-text term, shared with the header search endpoint. */
  q: string;
  category: string;
  /** Brand slugs. */
  brands: string[];
  /** Attribute value ids — the category's refinements. */
  values: string[];
  /** Price range keys, see `parsePriceRange`. */
  priceRanges: string[];
  inStock: boolean;
  sort: SortOption;
  page: number;
};

export const EMPTY_QUERY: ProductQuery = {
  q: "",
  category: "",
  brands: [],
  values: [],
  priceRanges: [],
  inStock: false,
  sort: DEFAULT_SORT,
  page: 1,
};

/* --------------------------------- URL ----------------------------------- */

/** Shape Next hands to a page as `searchParams`, and what `URLSearchParams` yields. */
export type RawSearchParams = Record<string, string | string[] | undefined>;

function readParam(params: RawSearchParams, key: string): string | undefined {
  const raw = params[key];
  return (Array.isArray(raw) ? raw[0] : raw)?.trim();
}

/** A comma-separated param as a de-duplicated list of the values that pass `isValid`. */
function readList(
  params: RawSearchParams,
  key: string,
  isValid: (value: string) => boolean = Boolean,
): string[] {
  const values = (readParam(params, key) ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(isValid);

  return [...new Set(values)].slice(0, MAX_VALUES_PER_GROUP);
}

/**
 * Turns untrusted query-string input into a `ProductQuery`. A malformed price
 * range, attribute id or sort value is dropped rather than rejected: a
 * hand-edited or stale URL should still render the catalogue, not a 400.
 */
export function parseProductQuery(params: RawSearchParams): ProductQuery {
  const q = readParam(params, "q")?.slice(0, 100) ?? "";

  const sortParam = readParam(params, "sort");
  const sort = (SORT_OPTIONS as readonly string[]).includes(sortParam ?? "")
    ? (sortParam as SortOption)
    : DEFAULT_SORT;

  const pageParam = Number(readParam(params, "page"));
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  return {
    q,
    category: readParam(params, "category") ?? "",
    brands: readList(params, "brand"),
    values: readList(params, "attr", (value) => UUID_PATTERN.test(value)),
    priceRanges: readList(params, "price", (value) => parsePriceRange(value) !== null),
    inStock: readParam(params, "inStock") === "1",
    sort,
    page,
  };
}

export function toSearchParams(query: ProductQuery): URLSearchParams {
  const params = new URLSearchParams();

  if (query.q) params.set("q", query.q);
  if (query.category) params.set("category", query.category);
  if (query.brands.length > 0) params.set("brand", query.brands.join(","));
  if (query.values.length > 0) params.set("attr", query.values.join(","));
  if (query.priceRanges.length > 0) params.set("price", query.priceRanges.join(","));
  if (query.inStock) params.set("inStock", "1");
  // The default sort is implied by its absence, keeping the common URL clean.
  if (query.sort !== DEFAULT_SORT) params.set("sort", query.sort);
  if (query.page > 1) params.set("page", String(query.page));

  return params;
}

/** `""` or `"?category=…&price=mid"`, ready to append to a pathname. */
export function toQueryString(query: ProductQuery): string {
  const params = toSearchParams(query).toString();
  return params ? `?${params}` : "";
}

/**
 * A deep link into the listing pre-filtered to one category — what every
 * category entry point outside `/products` (home rail, promo cards) points at.
 * Built through `toQueryString` so those links can never drift from the param
 * names the page parses. Takes the category's *slug*, not its id.
 */
export function categoryHref(categorySlug: string): string {
  return `/products${toQueryString({ ...EMPTY_QUERY, category: categorySlug })}`;
}

/* ------------------------------- mutation -------------------------------- */

function toggled(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/**
 * Selecting the same category again clears it. Attribute values belong to a
 * category's refinements, so they do not survive a change of category.
 */
export function setCategory(query: ProductQuery, categorySlug: string): ProductQuery {
  return {
    ...query,
    category: query.category === categorySlug ? "" : categorySlug,
    values: [],
    page: 1,
  };
}

export function toggleBrand(query: ProductQuery, brandSlug: string): ProductQuery {
  return { ...query, brands: toggled(query.brands, brandSlug), page: 1 };
}

export function toggleValue(query: ProductQuery, valueId: string): ProductQuery {
  return { ...query, values: toggled(query.values, valueId), page: 1 };
}

export function togglePriceRange(query: ProductQuery, key: string): ProductQuery {
  return { ...query, priceRanges: toggled(query.priceRanges, key), page: 1 };
}

export function setInStock(query: ProductQuery, inStock: boolean): ProductQuery {
  return { ...query, inStock, page: 1 };
}

export function clearFilters(query: ProductQuery): ProductQuery {
  return { ...EMPTY_QUERY, q: query.q, sort: query.sort };
}

export function withSort(query: ProductQuery, sort: SortOption): ProductQuery {
  return { ...query, sort, page: 1 };
}

export function withPage(query: ProductQuery, page: number): ProductQuery {
  return { ...query, page };
}

export type FilterKey = "category" | "brand" | "attr" | "price" | "inStock";

/** Every active selection, flattened — the source for the "active filter" chips. */
export function activeFilterEntries(
  query: ProductQuery,
): Array<{ key: FilterKey; value: string }> {
  const entries: Array<{ key: FilterKey; value: string }> = [];

  if (query.category) entries.push({ key: "category", value: query.category });
  for (const value of query.brands) entries.push({ key: "brand", value });
  for (const value of query.values) entries.push({ key: "attr", value });
  for (const value of query.priceRanges) entries.push({ key: "price", value });
  if (query.inStock) entries.push({ key: "inStock", value: "1" });

  return entries;
}

export function activeFilterCount(query: ProductQuery): number {
  return activeFilterEntries(query).length;
}
