"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { fetchProductPage } from "../api/product.repository";
import type { ProductQuery } from "../filters";
import type { Product } from "../types";
import { cameBackThroughHistory, readSnapshot, writeSnapshot } from "./listing-snapshot";

/**
 * How far below the viewport the next batch starts loading — roughly two to
 * three rows of cards. By the time the visitor gets there the cards are
 * already in the DOM, so the list simply keeps going.
 */
const PREFETCH_MARGIN = "0px 0px 1600px 0px";

type Status = "idle" | "loading" | "error";

type ListState = {
  /** Cards appended after the server-rendered page. */
  products: Product[];
  nextPage: number;
  totalPages: number;
  status: Status;
};

type Options = {
  query: ProductQuery;
  /** The query without its page — what the appended batches belong to. */
  listKey: string;
  /** Slugs already on the server-rendered page. */
  initialSlugs: string[];
  totalPages: number;
};

export function useInfiniteProducts({ query, listKey, initialSlugs, totalPages }: Options) {
  const [state, setState] = useState<ListState>({
    products: [],
    nextPage: query.page + 1,
    totalPages,
    status: "idle",
  });
  const sentinelRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef<AbortController | null>(null);
  const stateRef = useRef(state);
  const scrollYRef = useRef(0);
  const pendingScrollY = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const hasMore = state.nextPage <= state.totalPages;

  const loadMore = useCallback(async () => {
    const current = stateRef.current;
    if (inFlight.current || current.nextPage > current.totalPages) return;

    const controller = new AbortController();
    inFlight.current = controller;
    setState((previous) => ({ ...previous, status: "loading" }));

    try {
      const page = await fetchProductPage(query, current.nextPage, controller.signal);
      setState((previous) => {
        // Sorted by newest first, a product published mid-scroll shifts every
        // later page by one; dropping repeats keeps keys unique and the grid honest.
        const seen = new Set([...initialSlugs, ...previous.products.map((item) => item.slug)]);
        const fresh = page.products.filter((item) => !seen.has(item.slug));
        return {
          products: [...previous.products, ...fresh],
          nextPage: previous.nextPage + 1,
          totalPages: page.totalPages,
          status: "idle",
        };
      });
    } catch {
      if (!controller.signal.aborted) {
        setState((previous) => ({ ...previous, status: "error" }));
      }
    } finally {
      if (inFlight.current === controller) inFlight.current = null;
    }
  }, [initialSlugs, query]);

  // Back from a product page: put back what was on screen, then the scroll.
  useEffect(() => {
    const snapshot = readSnapshot(listKey, query.page);
    if (!snapshot || !cameBackThroughHistory()) return;

    pendingScrollY.current = snapshot.scrollY;
    // Restoring after hydration on purpose: the server never sees sessionStorage,
    // so seeding `useState` with it would mismatch the server HTML.
    queueMicrotask(() =>
      setState({
        products: snapshot.products,
        nextPage: snapshot.nextPage,
        totalPages: snapshot.totalPages,
        status: "idle",
      }),
    );
  }, [listKey, query.page]);

  useLayoutEffect(() => {
    if (pendingScrollY.current === null) return;
    window.scrollTo({ top: pendingScrollY.current, behavior: "instant" });
    pendingScrollY.current = null;
  }, [state.products]);

  // Remember the place on the way out. The scroll is tracked as it happens:
  // by unmount time the next page may already have reset it.
  useEffect(() => {
    const onScroll = () => {
      scrollYRef.current = window.scrollY;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      inFlight.current?.abort();
      const { products, nextPage, totalPages: pages } = stateRef.current;
      writeSnapshot(
        products.length > 0
          ? {
              key: listKey,
              startPage: query.page,
              products,
              nextPage,
              totalPages: pages,
              scrollY: scrollYRef.current,
              savedAt: Date.now(),
            }
          : null,
      );
    };
  }, [listKey, query.page]);

  // A fresh observer each time a batch settles: if the sentinel is still
  // within the margin (a tall screen, a fast flick), it fires straight away
  // and the next batch follows without waiting for another scroll event.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || state.status !== "idle") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: PREFETCH_MARGIN },
    );
    observer.observe(node);

    return () => observer.disconnect();
  }, [hasMore, loadMore, state.status]);

  return {
    products: state.products,
    status: state.status,
    hasMore,
    nextPage: state.nextPage,
    sentinelRef,
    loadMore,
  };
}
