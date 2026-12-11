"use client";

import type { Category } from "@/features/catalog/types";
import type { Dictionary } from "@/i18n/get-dictionary";
import { useI18n } from "@/i18n/i18n-provider";
import { interpolate } from "@/lib/format/interpolate";

import type { ProductFacets } from "../api/facet.schema";
import { priceRangeLabel } from "../facet-labels";
import { activeFilterEntries, parsePriceRange, type FilterKey, type ProductQuery } from "../filters";
import type { FilterHandlers } from "./product-filter-panel";

/** The words on a chip. Falls back to the raw value for a brand the facets do not know. */
function chipLabel(
  key: FilterKey,
  value: string,
  categories: Category[],
  facets: ProductFacets,
  t: Dictionary,
): string | null {
  switch (key) {
    case "category":
      return categories.find((category) => category.slug === value)?.name ?? value;
    case "brand":
      return facets.brands.find((brand) => brand.slug === value)?.label ?? value;
    case "attr": {
      // A value outside this category's refinements filters nothing, so it gets no chip.
      const values = facets.attributes.flatMap((attribute) => attribute.values);
      return values.find((option) => option.id === value)?.label ?? null;
    }
    case "price": {
      const bound = parsePriceRange(value);
      return bound ? priceRangeLabel(bound, t) : null;
    }
    case "inStock":
      return t.filterInStock;
  }
}

/**
 * Chips for everything currently narrowing the list.
 *
 * On a phone the sidebar is behind a drawer, so without these the only clue
 * that a filter is on would be a short result list. Each chip removes exactly
 * one selection, which is far quicker than reopening the drawer to untick it.
 */
export function ActiveFilterChips({
  query,
  categories,
  facets,
  onSetCategory,
  onToggleBrand,
  onToggleValue,
  onTogglePrice,
  onToggleInStock,
  onClear,
}: FilterHandlers & {
  query: ProductQuery;
  categories: Category[];
  facets: ProductFacets;
  onSetCategory: (categorySlug: string) => void;
}) {
  const { t } = useI18n();

  const remove: Record<FilterKey, (value: string) => void> = {
    category: onSetCategory,
    brand: onToggleBrand,
    attr: onToggleValue,
    price: onTogglePrice,
    inStock: onToggleInStock,
  };

  const chips = activeFilterEntries(query).flatMap(({ key, value }) => {
    const label = chipLabel(key, value, categories, facets, t);
    return label === null ? [] : [{ key, value, label }];
  });

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 pt-4">
      <span className="text-[12.5px] text-ink-subtle">{t.filterActive}</span>

      {chips.map(({ key, value, label }) => (
        <button
          key={`${key}:${value}`}
          type="button"
          onClick={() => remove[key](value)}
          aria-label={interpolate(t.filterRemove, { label })}
          className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line-soft bg-mist-soft py-1 pr-2 pl-3 text-[12.5px] font-semibold transition-colors hover:border-accent hover:text-accent"
        >
          {label}
          <span aria-hidden className="text-[11px] text-ink-faint">
            ✕
          </span>
        </button>
      ))}

      <button
        type="button"
        onClick={onClear}
        className="cursor-pointer text-[12.5px] font-semibold text-ink-muted underline underline-offset-2 transition-colors hover:text-accent"
      >
        {t.filterClear}
      </button>
    </div>
  );
}
