import { DEFAULT_SORT, sortParams, type ProductQuery } from "./filters";

/**
 * How a `ProductQuery` maps onto the backend's `GET /products` params, shared
 * by the server-rendered first page and the batches the browser appends while
 * the visitor scrolls. One mapping, so a lazily loaded batch can never answer a
 * slightly different question than the page it is appended to.
 *
 * No React, no network, no `server-only`: the server service and the browser
 * repository both import it.
 */

/** Cards per request — the first paint and every appended batch alike. */
export const PRODUCT_PAGE_SIZE = 12;

/** `draft` and `archived` products exist for the admin, not the storefront. */
export const PUBLIC_PRODUCT_STATUS = "active";

/**
 * The filter half of the query, shared by the listing and its facets — the two
 * must be asked the same question or the counts beside each option would not
 * match the products shown.
 */
export function productFilterParams(query: ProductQuery) {
  return {
    search: query.q || undefined,
    category: query.category || undefined,
    includeSubCategories: query.category ? true : undefined,
    brand: query.brands.join(",") || undefined,
    values: query.values.join(",") || undefined,
    priceRanges: query.priceRanges.join(",") || undefined,
    inStock: query.inStock || undefined,
    status: PUBLIC_PRODUCT_STATUS,
  };
}

export function productPageParams(query: ProductQuery, page: number = query.page) {
  const { sortBy, sortOrder } = sortParams(query.sort ?? DEFAULT_SORT);

  return {
    ...productFilterParams(query),
    sortBy,
    sortOrder,
    page,
    limit: PRODUCT_PAGE_SIZE,
  };
}
