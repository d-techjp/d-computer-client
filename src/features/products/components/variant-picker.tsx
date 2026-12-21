"use client";

import { useId, type ReactNode } from "react";

import { CheckIcon } from "@/components/ui/icons";
import { useI18n } from "@/i18n/i18n-provider";
import { formatPrice } from "@/lib/format/currency";
import { cn } from "@/lib/utils/cn";

import { isVariantInStock, variantLabel, type Product, type ProductVariant } from "../types";
import { buildOptionSections, valueIdOf } from "../variant-options";

type VariantPickerProps = {
  product: Product;
  selectedVariant: ProductVariant | null;
  onSelect: (variantId: string) => void;
  /** 取り寄せ品 ticked: no price, and no stock state since every unit is ordered in. */
  onRequest: boolean;
};

type Tile = { key: string; label: string; target: ProductVariant; active: boolean };

/** One section per option (GPU, RAM, SSD…), plus one for variants without options. */
export function VariantPicker({
  product,
  selectedVariant,
  onSelect,
  onRequest,
}: VariantPickerProps) {
  const { t } = useI18n();
  const { sections, unlisted } = buildOptionSections(product, selectedVariant);
  // The backend names an unnamed variant after the product. Next to variants
  // called "RTX 5070" that long name is just the standard one.
  const unnamed = unlisted.filter((variant) => variant.name === product.name);
  const labelOf = (variant: ProductVariant) =>
    unnamed.length === 1 && unnamed[0].id === variant.id && variant.optionValues.length === 0
      ? t.detailVariantStandard
      : variantLabel(variant);

  return (
    <div className="mb-7 flex flex-col gap-5">
      {unlisted.length > 0 ? (
        <TileSection
          title={t.detailVariant}
          tiles={unlisted.map((variant) => ({
            key: variant.id,
            label: labelOf(variant),
            target: variant,
            active: variant.id === selectedVariant?.id,
          }))}
          onRequest={onRequest}
          onSelect={onSelect}
        />
      ) : null}
      {sections.map((section) => (
        <TileSection
          key={section.optionId}
          title={section.name}
          tiles={section.choices.map((choice) => ({
            key: choice.valueId,
            label: choice.label,
            target: choice.target,
            active: valueIdOf(selectedVariant, section.optionId) === choice.valueId,
          }))}
          onRequest={onRequest}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

/** Past this many characters a label no longer fits a quarter-width tile. */
const LONG_LABEL = 16;

function TileSection({
  title,
  tiles,
  onRequest,
  onSelect,
}: {
  title: string;
  tiles: Tile[];
  onRequest: boolean;
  onSelect: (variantId: string) => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  // Repeating one identical price on every tile says nothing.
  const showPrices = !onRequest && new Set(tiles.map((tile) => tile.target.price)).size > 1;
  const wide = tiles.some((tile) => tile.label.length > LONG_LABEL);

  const noteOf = ({ target }: Tile): ReactNode => {
    if (!target.isActive) return t.badgeNotForSale;
    if (!onRequest && !isVariantInStock(target)) return t.badgeOutOfStock;
    return showPrices ? formatPrice(target.price) : null;
  };

  return (
    <div>
      <h2 id={titleId} className="mb-2 text-sm font-bold">
        {title}
      </h2>
      <div
        role="group"
        aria-labelledby={titleId}
        className={cn("grid gap-2", wide ? "grid-cols-2" : "grid-cols-3 sm:grid-cols-4")}
      >
        {tiles.map((tile) => (
          <VariantTile
            key={tile.key}
            label={tile.label}
            note={noteOf(tile)}
            active={tile.active}
            disabled={!tile.target.isActive}
            muted={!tile.target.isActive || (!onRequest && !isVariantInStock(tile.target))}
            onClick={() => onSelect(tile.target.id)}
          />
        ))}
      </div>
    </div>
  );
}

function VariantTile({
  label,
  note,
  active,
  disabled,
  muted,
  onClick,
}: {
  label: string;
  note: ReactNode;
  active: boolean;
  disabled: boolean;
  /** Sold out: greyed but still selectable, to show the restock estimate and contact block. */
  muted: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={label}
      className={cn(
        "relative flex min-h-12 min-w-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border px-2.5 py-2 text-center transition-[border-color,background-color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-55",
        active
          ? "border-accent bg-accent/5 ring-1 ring-accent ring-inset"
          : "border-line bg-white enabled:hover:border-accent/60 enabled:hover:shadow-sm",
        muted && !active && "bg-mist-soft",
      )}
    >
      <span
        className={cn(
          "line-clamp-2 text-[13px] leading-snug font-bold break-words",
          active ? "text-ink-strong" : muted ? "text-ink-faint" : "text-ink-body",
        )}
      >
        {label}
      </span>
      {note ? (
        <span
          className={cn(
            "mt-0.5 text-[11.5px] leading-snug font-semibold tabular-nums",
            muted ? "text-ink-faint" : active ? "text-accent" : "text-ink-muted",
          )}
        >
          {note}
        </span>
      ) : null}
      {active ? (
        <span
          aria-hidden
          className="absolute top-0 right-0 flex h-[18px] w-5 items-center justify-center rounded-bl-lg bg-accent text-white"
        >
          <CheckIcon className="size-2.5" />
        </span>
      ) : null}
    </button>
  );
}
