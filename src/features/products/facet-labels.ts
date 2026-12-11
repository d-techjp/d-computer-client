import type { Dictionary } from "@/i18n/get-dictionary";
import { formatPrice } from "@/lib/format/currency";
import { interpolate } from "@/lib/format/interpolate";

import type { PriceBound } from "./filters";

/**
 * Display string for a price range. Derived from its bounds so the label and
 * the filter can never disagree. The upper bound is exclusive, which is what
 * 未満 says; a mid range reads `¥50,000〜¥100,000` like any shop's price band.
 */
export function priceRangeLabel({ min, max }: PriceBound, t: Dictionary): string {
  if (max === null) return interpolate(t.priceOver, { min: formatPrice(min) });
  if (min === 0) return interpolate(t.priceUnder, { max: formatPrice(max) });

  return interpolate(t.priceRange, { min: formatPrice(min), max: formatPrice(max) });
}
