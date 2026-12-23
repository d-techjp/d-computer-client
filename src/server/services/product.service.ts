import "server-only";

import {
  EMPTY_FACETS,
  productFacetsSchema,
  type ProductFacets,
} from "@/features/products/api/facet.schema";
import {
  productDescriptionSchema,
  productListSchema,
  productSchema,
} from "@/features/products/api/product.schema";
import type { ProductQuery, SortOption } from "@/features/products/filters";
import {
  PUBLIC_PRODUCT_STATUS,
  productFilterParams,
  productPageParams,
} from "@/features/products/listing-params";
import type { Product } from "@/features/products/types";
import { ApiError } from "@/lib/api/errors";
import { backendFetch } from "@/server/lib/backend-fetch";

/**
 * The single place that talks to the backend's `/products` endpoints. Route
 * handlers and Server Components both go through here, so a query-param
 * mapping can never drift between the internal BFF route and a
 * server-rendered page.
 *
 * `status: "active"` is applied by default everywhere: `draft` and
 * `archived` products exist for the admin, not the storefront.
 */

export type ListProductsOptions = {
  search?: string;
  limit?: number;
  isFeatured?: boolean;
};

export async function listProducts(options: ListProductsOptions = {}): Promise<Product[]> {
  const data = await backendFetch<unknown>("/products", {
    search: options.search,
    limit: options.limit,
    isFeatured: options.isFeatured,
    status: PUBLIC_PRODUCT_STATUS,
  });

  return productListSchema.parse(data).items;
}

export type ProductListing = {
  products: Product[];
  /** Products matching the current query, before paging. */
  total: number;
  totalPages: number;
  page: number;
};

export async function listProductPage(query: ProductQuery): Promise<ProductListing> {
  const data = await backendFetch<unknown>("/products", productPageParams(query));

  const parsed = productListSchema.parse(data);

  return {
    products: parsed.items,
    total: parsed.meta.total,
    totalPages: parsed.meta.totalPages,
    page: parsed.meta.page,
  };
}

/**
 * Refinement groups with product counts for the same filters as the listing.
 * The sidebar is an aid, not the content: if this call fails the page still
 * renders its products, just without filter groups.
 */
export async function getProductFacets(query: ProductQuery): Promise<ProductFacets> {
  try {
    const data = await backendFetch<unknown>("/products/facets", productFilterParams(query));
    return productFacetsSchema.parse(data);
  } catch (error) {
    if (error instanceof ApiError) return EMPTY_FACETS;
    throw error;
  }
}

export async function getProduct(slug: string): Promise<Product | null> {
  try {
    const data = await backendFetch<unknown>(`/products/slug/${encodeURIComponent(slug)}`);
    return productSchema.parse(data);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Rich-text HTML for the detail page's description section. Keyed by product
 * *id*, so it can only be fetched once `getProduct` has resolved the slug —
 * an unavoidable second hop given the endpoint's shape.
 *
 * A product with no description yet is the normal case, not an error: the
 * endpoint answers with an empty string, and a 404 is folded into the same
 * "nothing to render" result.
 */
export async function getProductDescription(id: string): Promise<string> {
  try {
    const data = await backendFetch<unknown>(
      `/products/${encodeURIComponent(id)}/description`,
    );
    return productDescriptionSchema.parse(data).content.trim();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return "";
    throw error;
  }
}

export type { SortOption };
