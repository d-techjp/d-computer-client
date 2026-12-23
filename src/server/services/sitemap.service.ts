import "server-only";

import { z } from "zod";

import { PUBLIC_PRODUCT_STATUS } from "@/features/products/listing-params";
import { backendFetch } from "@/server/lib/backend-fetch";

/** The backend caps `limit` at 100. */
const PAGE_SIZE = 100;
/** Stops a runaway loop if `totalPages` is ever wrong; 5,000 URLs per kind is far above the catalogue. */
const MAX_PAGES = 50;

/** Only what a sitemap entry needs, so a change elsewhere in the payload cannot break the sitemap. */
const slugPageSchema = z.object({
  items: z.array(z.object({ slug: z.string(), updatedAt: z.string().optional() })),
  meta: z.object({ totalPages: z.number() }),
});

export type SitemapEntry = { slug: string; updatedAt?: string };

async function listAllSlugs(
  path: string,
  params: Record<string, string | number>,
): Promise<SitemapEntry[]> {
  const entries: SitemapEntry[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const data = await backendFetch<unknown>(path, { ...params, page, limit: PAGE_SIZE });
    const parsed = slugPageSchema.parse(data);
    entries.push(...parsed.items);
    if (page >= parsed.meta.totalPages) break;
  }
  return entries;
}

export const listProductSitemapEntries = () =>
  listAllSlugs("/products", { status: PUBLIC_PRODUCT_STATUS });

export const listArticleSitemapEntries = () => listAllSlugs("/articles", {});
