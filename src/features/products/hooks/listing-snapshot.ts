import type { Product } from "../types";

/**
 * What the visitor had on screen when they left the listing: the batches
 * appended beyond the server-rendered page and how far down they were.
 *
 * The page unmounts when a product is opened, so Back would otherwise rebuild
 * only the first twelve cards — and the browser, unable to scroll to a spot
 * that no longer exists, drops the visitor somewhere near the top. Infinite
 * scroll that forgets your place is worse than plain pagination.
 */
export type ListingSnapshot = {
  /** The query (without `page`) the batches belong to. */
  key: string;
  /** The server-rendered page they were appended to. */
  startPage: number;
  products: Product[];
  nextPage: number;
  totalPages: number;
  scrollY: number;
  savedAt: number;
};

const STORAGE_KEY = "dcs:product-listing";
/** Old enough and prices or stock may have moved on; start fresh instead. */
const MAX_AGE_MS = 30 * 60_000;
/** Back fires `popstate` just before the page re-mounts. */
const POPSTATE_WINDOW_MS = 3_000;

let lastPopStateAt = 0;
let documentEntryChecked = false;

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    lastPopStateAt = Date.now();
  });
}

/**
 * Only a Back/Forward return restores the snapshot. Arriving through a link
 * (the header menu, a category pill) is a fresh visit and starts at the top.
 *
 * Next's client navigations use `pushState`, so `popstate` marks a history
 * return within the app. The navigation-timing entry covers the one case it
 * cannot: coming back to a full page load (e.g. from an external site).
 */
export function cameBackThroughHistory(): boolean {
  const viaPopState = Date.now() - lastPopStateAt < POPSTATE_WINDOW_MS;
  if (documentEntryChecked) return viaPopState;

  documentEntryChecked = true;
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return viaPopState || entry?.type === "back_forward";
}

export function readSnapshot(key: string, startPage: number): ListingSnapshot | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const snapshot = JSON.parse(raw) as ListingSnapshot;
    const fresh = Date.now() - snapshot.savedAt < MAX_AGE_MS;
    return fresh && snapshot.key === key && snapshot.startPage === startPage ? snapshot : null;
  } catch {
    return null;
  }
}

export function writeSnapshot(snapshot: ListingSnapshot | null): void {
  try {
    if (snapshot) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode or a full quota: Back just starts from the first page.
  }
}
