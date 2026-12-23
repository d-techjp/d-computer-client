import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { productListSchema } from "@/features/products/api/product.schema";
import { PUBLIC_PRODUCT_STATUS } from "@/features/products/listing-params";
import { backendFetch } from "@/server/lib/backend-fetch";

/**
 * Route handlers act as the app's BFF: the browser never talks to the real
 * backend directly (so it never needs that origin's CORS policy), and query
 * params are validated before they reach it.
 *
 * Two callers: the header's search dropdown (`search` + `limit`) and the
 * listing's lazily appended batches (the full `productPageParams` set). In
 * production nginx sends `/api/v1/*` straight to the backend, so this handler
 * only serves local dev — it must accept exactly what the backend accepts.
 * `status` is never taken from the caller.
 */
const csv = z.string().trim().max(2000).optional();

const querySchema = z.object({
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  category: z.string().trim().max(200).optional(),
  includeSubCategories: z.enum(["true"]).optional(),
  brand: csv,
  values: csv,
  priceRanges: csv,
  inStock: z.enum(["true"]).optional(),
  sortBy: z.enum(["createdAt", "minPrice", "name"]).optional(),
  sortOrder: z.enum(["ASC", "DESC"]).optional(),
});

export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));

  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_query", message: "Invalid query parameters" },
      { status: 400 },
    );
  }

  const data = await backendFetch<unknown>("/products", {
    ...parsed.data,
    status: PUBLIC_PRODUCT_STATUS,
  });

  return NextResponse.json(productListSchema.parse(data));
}
