"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

import { useI18n } from "@/i18n/i18n-provider";

import { toQueryString, withPage, type ProductQuery } from "../filters";
import { useInfiniteProducts } from "../hooks/use-infinite-products";
import { ProductCard } from "./product-card";
import { ProductCardSkeleton } from "./product-card-skeleton";
import { PRODUCT_GRID_CLASS, productCardChips } from "./product-grid";

/** One row on the widest grid. */
const SKELETON_COUNT = 4;

/**
 * The listing as one continuous grid: the server-rendered first page arrives
 * as `children`, and the following pages are fetched ahead of the visitor and
 * appended to the same grid — no page numbers, no "load more" to press.
 *
 * The "もっと見る" link below the grid is the fallback, not the mechanism: a
 * plain `?page=N+1` link that crawlers follow (`rel="next"`) and that still
 * works if the observer never fires. With the prefetch running it sits far
 * below the viewport and is replaced before anyone reaches it.
 */
export function InfiniteProductGrid({
  query,
  listKey,
  initialSlugs,
  totalPages,
  children,
}: {
  query: ProductQuery;
  listKey: string;
  initialSlugs: string[];
  totalPages: number;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { products, status, hasMore, nextPage, sentinelRef, loadMore } = useInfiniteProducts({
    query,
    listKey,
    initialSlugs,
    totalPages,
  });

  const handleLoadMore = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    void loadMore();
  };

  return (
    <>
      <div className={PRODUCT_GRID_CLASS} aria-busy={status === "loading"}>
        {children}
        {products.map((product) => (
          <ProductCard key={product.slug} product={product} t={t} chips={productCardChips(product)} />
        ))}
        {status === "loading"
          ? Array.from({ length: SKELETON_COUNT }, (_, index) => <ProductCardSkeleton key={index} />)
          : null}
      </div>

      <div ref={sentinelRef} aria-hidden />

      {hasMore && status === "error" ? (
        <div className="mt-8 flex flex-col items-center gap-3 text-center">
          <p className="text-[13px] text-ink-muted">{t.listLoadError}</p>
          <button
            type="button"
            onClick={() => void loadMore()}
            className="cursor-pointer rounded-full border border-line-strong px-5 py-2 text-[13px] font-bold transition-colors hover:border-accent hover:text-accent"
          >
            {t.listRetry}
          </button>
        </div>
      ) : null}

      {hasMore && status === "idle" ? (
        <div className="mt-8 flex justify-center">
          <Link
            href={`/products${toQueryString(withPage(query, nextPage))}`}
            rel="next"
            scroll={false}
            onClick={handleLoadMore}
            className="rounded-full border border-line-strong px-6 py-2.5 text-[13px] font-bold transition-colors hover:border-accent hover:text-accent"
          >
            {t.listLoadMore}
          </Link>
        </div>
      ) : null}
    </>
  );
}
