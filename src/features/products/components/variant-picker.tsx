"use client";

import { useI18n } from "@/i18n/i18n-provider";
import { formatPrice } from "@/lib/format/currency";
import { cn } from "@/lib/utils/cn";

import { isVariantInStock, variantLabel, type Product, type ProductVariant } from "../types";

type VariantPickerProps = {
  product: Product;
  selectedVariant: ProductVariant | null;
  onSelect: (variantId: string) => void;
  /** 取り寄せ品 ticked: no variant shows its price either. */
  hidePrices: boolean;
};

/**
 * A grid of small equal tiles rather than cards: a PC can have ten GPU
 * variants, and the price, SKU and stock of the selected one are already shown
 * above. A tile only carries what tells the variants apart.
 */
export function VariantPicker({
  product,
  selectedVariant,
  onSelect,
  hidePrices,
}: VariantPickerProps) {
  const { t } = useI18n();
  // Repeating one identical price on every tile says nothing.
  const showPrices =
    !hidePrices && new Set(product.variants.map((variant) => variant.price)).size > 1;
  // The backend names an unnamed variant after the product. Next to variants
  // called "RTX 5070" that long name is just the standard one.
  const unnamed = product.variants.filter((variant) => variant.name === product.name);
  const labelOf = (variant: ProductVariant) =>
    unnamed.length === 1 && unnamed[0].id === variant.id && variant.optionValues.length === 0
      ? t.detailVariantStandard
      : variantLabel(variant);

  return (
    <div className="mb-6">
      <div className="mb-2.5 flex items-baseline gap-2.5">
        <h2 id="variant-picker-title" className="flex-none text-sm font-bold">
          {t.detailVariant}
        </h2>
        {selectedVariant ? (
          <span className="min-w-0 truncate text-[13px] text-ink-muted">
            {labelOf(selectedVariant)}
          </span>
        ) : null}
      </div>
      <div
        role="group"
        aria-labelledby="variant-picker-title"
        className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2"
      >
        {product.variants.map((variant) => (
          <VariantTile
            key={variant.id}
            variant={variant}
            label={labelOf(variant)}
            active={variant.id === selectedVariant?.id}
            showPrice={showPrices}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

function VariantTile({
  variant,
  label,
  active,
  showPrice,
  onSelect,
}: {
  variant: ProductVariant;
  label: string;
  active: boolean;
  showPrice: boolean;
  onSelect: (variantId: string) => void;
}) {
  const { t } = useI18n();
  const notForSale = !variant.isActive;
  const outOfStock = !notForSale && !isVariantInStock(variant);
  const unavailable = notForSale ? t.badgeNotForSale : outOfStock ? t.badgeOutOfStock : null;
  // One line under the name: "sold out" matters more than a price nobody can pay.
  const note = unavailable ?? (showPrice ? formatPrice(variant.price) : null);

  return (
    <button
      type="button"
      onClick={() => onSelect(variant.id)}
      // A sold-out variant stays selectable: selecting it shows the restock
      // estimate and how to contact the shop.
      disabled={notForSale}
      aria-pressed={active}
      title={label}
      className={cn(
        "flex min-h-11 min-w-0 cursor-pointer flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-55",
        active
          ? "border-accent bg-accent/8 ring-1 ring-accent ring-inset"
          : "border-line-soft bg-white hover:border-accent",
        unavailable && !active && "bg-mist-soft",
      )}
    >
      <span
        className={cn(
          "line-clamp-2 text-[13px] leading-snug font-bold break-words",
          unavailable ? "text-ink-faint" : "text-ink-body",
        )}
      >
        {label}
      </span>
      {note ? (
        <span
          className={cn(
            "mt-0.5 text-[11.5px] leading-snug font-semibold tabular-nums",
            unavailable ? "text-ink-faint" : active ? "text-accent" : "text-ink-muted",
          )}
        >
          {note}
        </span>
      ) : null}
    </button>
  );
}
