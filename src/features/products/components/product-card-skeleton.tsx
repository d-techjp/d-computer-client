/**
 * Placeholder in the exact footprint of a `ProductCard`, shown only if the
 * visitor outruns the prefetch. Same box, same image ratio, so nothing jumps
 * when the real cards replace it.
 */
export function ProductCardSkeleton() {
  return (
    <div className="h-full pt-1.5" aria-hidden>
      <div className="flex h-full flex-col border border-line-soft bg-white">
        <div className="aspect-square animate-pulse border-b border-line-soft bg-mist-soft" />
        <div className="flex flex-1 flex-col gap-2.5 p-2.5 md:p-3.5">
          <div className="h-2.5 w-16 animate-pulse rounded-full bg-mist-soft" />
          <div className="h-4 w-full animate-pulse rounded bg-mist-soft" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-mist-soft" />
          <div className="mt-auto h-5 w-24 animate-pulse rounded bg-mist-soft" />
        </div>
      </div>
    </div>
  );
}
