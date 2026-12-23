import type { MetadataRoute } from "next";

import { categoryHref } from "@/features/products/filters";
import { absoluteUrl } from "@/lib/site-url";
import { listCategories } from "@/server/services/catalog.service";
import {
  listArticleSitemapEntries,
  listProductSitemapEntries,
  type SitemapEntry,
} from "@/server/services/sitemap.service";

// Built from the live catalogue on each request: the backend is not reachable while CI
// builds the image, and a product added today should be discoverable today.
export const dynamic = "force-dynamic";

const STATIC_PATHS = ["/", "/products", "/articles", "/contact-us"];

function entries(basePath: string, items: SitemapEntry[]): MetadataRoute.Sitemap {
  return items.map((item) => ({
    url: absoluteUrl(`${basePath}/${item.slug}`),
    ...(item.updatedAt ? { lastModified: item.updatedAt } : {}),
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products, articles] = await Promise.all([
    listCategories(),
    listProductSitemapEntries(),
    listArticleSitemapEntries(),
  ]);

  return [
    ...STATIC_PATHS.map((path) => ({ url: absoluteUrl(path) })),
    // Category landing pages; the same URLs `listingSeo` marks as indexable.
    ...categories.map((category) => ({ url: absoluteUrl(categoryHref(category.slug)) })),
    ...entries("/products", products),
    ...entries("/articles", articles),
  ];
}
