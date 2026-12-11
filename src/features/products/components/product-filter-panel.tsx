"use client";

import { useI18n } from "@/i18n/i18n-provider";
import { cn } from "@/lib/utils/cn";

import type { ProductFacets } from "../api/facet.schema";
import { priceRangeLabel } from "../facet-labels";
import { activeFilterCount, type ProductQuery } from "../filters";
import { FacetOptionList } from "./facet-option-list";
import { FilterGroup, FilterOption } from "./filter-controls";

export type FilterHandlers = {
  onToggleBrand: (brandSlug: string) => void;
  onToggleValue: (valueId: string) => void;
  onTogglePrice: (rangeKey: string) => void;
  onToggleInStock: () => void;
  onClear: () => void;
};

/**
 * The filter sidebar. Pure presentation over `query` + `facets`: filter values
 * live in the *URL*, making a filtered view shareable, bookmarkable and
 * restorable with the back button.
 *
 * Which groups and options exist — and the product count beside each — comes
 * from the backend's facets for the current listing. Whether a box is ticked
 * comes from `query`, which is updated optimistically, so a click registers
 * before the server has answered with the new counts.
 */
export function ProductFilterPanel({
  query,
  facets,
  onToggleBrand,
  onToggleValue,
  onTogglePrice,
  onToggleInStock,
  onClear,
  /** The mobile drawer supplies its own title bar, so it turns this off. */
  showHeading = true,
  className,
}: FilterHandlers & {
  query: ProductQuery;
  facets: ProductFacets;
  showHeading?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const active = activeFilterCount(query);
  const hasBrands = facets.brands.length > 0;

  return (
    <div className={cn("text-ink", className)}>
      {showHeading ? (
        <div className="flex items-baseline justify-between gap-3 pb-1">
          <h2 className="text-[15px] font-black">{t.filterTitle}</h2>
          {active > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className="cursor-pointer text-[12.5px] font-semibold text-ink-muted underline-offset-2 transition-colors hover:text-accent hover:underline"
            >
              {t.filterClear}
            </button>
          ) : null}
        </div>
      ) : null}

      {hasBrands ? (
        <FilterGroup title={t.filterGroups.brand} first={!showHeading}>
          <FacetOptionList
            options={facets.brands.map((brand) => ({
              value: brand.slug,
              label: brand.label,
              count: brand.count,
            }))}
            selected={query.brands}
            onToggle={onToggleBrand}
            searchPlaceholder={t.filterBrandSearch}
          />
        </FilterGroup>
      ) : null}

      {facets.priceRanges.length > 0 ? (
        <FilterGroup title={t.filterGroups.price} first={!showHeading && !hasBrands}>
          {facets.priceRanges.map((range) => (
            <FilterOption
              key={range.key}
              label={priceRangeLabel(range, t)}
              count={range.count}
              checked={query.priceRanges.includes(range.key)}
              onChange={() => onTogglePrice(range.key)}
            />
          ))}
        </FilterGroup>
      ) : null}

      {facets.attributes.map((attribute) => (
        <FilterGroup key={attribute.id} title={attribute.name}>
          <FacetOptionList
            options={attribute.values.map((value) => ({
              value: value.id,
              label: value.label,
              count: value.count,
            }))}
            selected={query.values}
            onToggle={onToggleValue}
          />
        </FilterGroup>
      ))}

      <FilterGroup
        title={t.filterGroups.stock}
        first={!showHeading && !hasBrands && facets.priceRanges.length === 0}
      >
        <FilterOption
          label={t.filterInStock}
          checked={query.inStock}
          onChange={onToggleInStock}
        />
      </FilterGroup>
    </div>
  );
}
