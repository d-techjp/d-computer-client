import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { ProductBrowser } from "@/features/products/components/product-browser";
import { CategoryRail } from "@/features/products/components/category-rail";
import { InfiniteProductGrid } from "@/features/products/components/infinite-product-grid";
import { ProductGridItems } from "@/features/products/components/product-grid";
import {
  categoryHref,
  parseProductQuery,
  toQueryString,
  withPage,
  type RawSearchParams,
} from "@/features/products/filters";
import { breadcrumbJsonLd } from "@/features/products/lib/product-json-ld";
import { listingSeo } from "@/features/products/seo";
import { getDictionary } from "@/i18n/get-dictionary";
import { listCategories } from "@/server/services/catalog.service";
import { getProductFacets, listProductPage } from "@/server/services/product.service";

// Filtering, sorting and paging all resolve against the live backend — this
// page must never be frozen into a static HTML file at build time.
export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<RawSearchParams>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const rawSearchParams = await searchParams;

  const query = parseProductQuery(rawSearchParams);
  const [t, categories] = await Promise.all([getDictionary(), listCategories()]);
  const category = categories.find((item) => item.slug === query.category) ?? null;
  // See `listingSeo`: category landing pages are indexed, filter permutations are not.
  const { canonical, indexable } = listingSeo(query);

  return {
    title: category?.name ?? t.listTitle,
    description: category?.description || t.listDesc,
    alternates: { canonical },
    ...(indexable ? {} : { robots: { index: false, follow: true } }),
  };
}

/**
 * The catalogue listing. A Server Component that reads the filter state
 * straight out of `searchParams`, so the first paint already shows the
 * filtered, sorted, paginated result — no client fetch, no spinner, and a
 * shared link renders exactly what the sender saw.
 */
export default async function ProductsPage({ searchParams }: PageProps) {
  const rawSearchParams = await searchParams;

  const query = parseProductQuery(rawSearchParams);

  const [t, listing, facets, categories] = await Promise.all([
    getDictionary(),
    listProductPage(query),
    getProductFacets(query),
    listCategories(),
  ]);

  const selectedCategory = categories.find((category) => category.slug === query.category) ?? null;
  const categoryRail = categories
    .filter((category) => category.parentId === (selectedCategory?.id ?? null))
    .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name));
  const pageTitle = selectedCategory?.name ?? t.listTitle;
  // The appended batches belong to the filters and sort, not to the page number.
  const listKey = toQueryString(withPage(query, 1));

  return (
    <div className="shell py-6 md:py-7">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t.navItems[0], path: "/" },
          { name: t.listTitle, path: "/products" },
          ...(selectedCategory
            ? [{ name: selectedCategory.name, path: categoryHref(selectedCategory.slug) }]
            : []),
        ])}
      />
      <nav aria-label="Breadcrumb" className="mb-3 text-[12.5px] text-ink-muted">
        <Link href={"/"} className="transition-colors hover:text-accent">
          {t.navItems[0]}
        </Link>
        <span className="mx-2 text-ink-faint" aria-hidden>
          /
        </span>
        <span className="font-semibold text-ink-body">{pageTitle}</span>
      </nav>

      {/* One compact row: the product grid is the point of this page, so the
          heading and subcategory shortcuts share a line instead of stacking
          into a hero that pushes the first products below the fold. */}
      <header className="mb-5 flex flex-col gap-3 md:mb-6 md:flex-row md:flex-wrap md:items-center md:gap-x-6">
        <h1 className="text-[22px] leading-tight font-black md:text-[26px]">{pageTitle}</h1>
        <CategoryRail categories={categoryRail} />
      </header>

      <ProductBrowser
        query={query}
        categories={categories}
        facets={facets}
        total={listing.total}
      >
        {listing.products.length > 0 ? (
          <InfiniteProductGrid
            // A new filter, sort or start page is a new list: remount, drop the batches.
            key={toQueryString(query)}
            query={query}
            listKey={listKey}
            initialSlugs={listing.products.map((product) => product.slug)}
            totalPages={listing.totalPages}
          >
            <ProductGridItems products={listing.products} t={t} />
          </InfiniteProductGrid>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-strong px-6 py-16 text-center">
            <p className="mb-2 text-base font-bold">{t.listEmptyTitle}</p>
            <p className="text-[13.5px] text-ink-muted">{t.listEmptyDesc}</p>
          </div>
        )}
      </ProductBrowser>
    </div>
  );
}
