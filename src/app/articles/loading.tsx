/**
 * Shown the moment a visitor navigates here, while the server reads the listing from the
 * backend. Without it the previous page just sits there until the data arrives, which
 * reads as "the click did nothing".
 */
export default function Loading() {
  return (
    <div className="shell py-6 md:py-7" aria-busy="true">
      <div className="mb-6 h-7 w-40 animate-pulse rounded bg-line-soft" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="aspect-[3/4] animate-pulse rounded-2xl bg-line-soft" />
        ))}
      </div>
    </div>
  );
}
