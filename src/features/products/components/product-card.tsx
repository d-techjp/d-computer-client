import Image from "next/image";
import Link from "next/link";

import type { Dictionary } from "@/i18n/get-dictionary";
import { formatPrice } from "@/lib/format/currency";
import { cn } from "@/lib/utils/cn";

import { QuickAddButton } from "./quick-add-button";

import {
  discountPercent,
  displayCompareAtPrice,
  displayPrice,
  isInStock,
  productImage,
  restockLeadText,
  type Product,
} from "../types";

const SHORT_DESCRIPTION_MAX_LENGTH = 66;

function truncateShortDescription(value: string): string {
  const text = value.replace(/\s+/g, " ").trim();
  const characters = Array.from(text);

  return characters.length > SHORT_DESCRIPTION_MAX_LENGTH
    ? `${characters.slice(0, SHORT_DESCRIPTION_MAX_LENGTH).join("")}...`
    : text;
}

/**
 * Presentational and server-rendered. A `Link` gets crawlability, middle-click
 * and keyboard focus for free — and costs zero client JavaScript.
 *
 * `price` is shown with `compareAtPrice` (if higher) struck through beside it —
 * the backend does not carry a standing discount percentage, so the badge only
 * appears when a real markdown exists.
 *
 * A 取り寄せ品 product has no price to show: that label takes the price slot,
 * and the status line above the name — which would otherwise repeat the same
 * word — carries the restock estimate instead. So the card says each thing
 * once: *what it is* where the price was, *when it comes* where stock was.
 */
export function ProductCard({
  product,
  t,
  priority = false,
  chips,
}: {
  product: Product;
  t: Dictionary;
  priority?: boolean;
  /** Short spec pills (category / brand). Caller decides what's most useful in context. */
  chips?: string[];
}) {
  const onRequest = product.isPriceOnRequest;
  // No price shown means no markdown to advertise either.
  const discount = onRequest ? 0 : discountPercent(product);
  const outOfStock = !isInStock(product);
  const leadText = restockLeadText(product, {
    range: t.restockLeadRange,
    single: t.restockLeadSingle,
  });
  const status = cardStatus({ onRequest, outOfStock, leadText, t });
  // 取り寄せ品 and sold-out items cannot go in the cart; the card stays a plain link.
  const canQuickAdd = !onRequest && !outOfStock;
  const price = displayPrice(product);
  const compareAtPrice = displayCompareAtPrice(product);

  return (
    // The wrapper only exists to position the quick-add button over the card
    // without putting a <button> inside the <a>.
    <div data-product-card className="group/card relative h-full">
      <Link
        href={`/products/${product.slug}`}
        // `h-full` is what keeps a row of cards the same height. Grid and flex
        // both stretch the *cell*, but the card only grew to its own content,
        // so one two-line product name left its neighbours visibly short.
        className="group flex h-full flex-col overflow-hidden border border-line-soft bg-white transition-[border-color,box-shadow] duration-300 hover:border-line-strong hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <div
          data-product-card-image
          className="relative aspect-square overflow-hidden border-b border-line-soft bg-white"
        >
          <div className="absolute top-0 left-0 z-10 flex flex-col items-start gap-1.5">
            {product.isFeatured && !outOfStock && !onRequest ? (
              <span className="bg-ink-strong px-2 py-0.5 text-[9px] font-black tracking-[0.7px] text-white md:px-2.5 md:py-1 md:text-[10px]">
                HOT
              </span>
            ) : null}
            {discount > 0 ? (
              <span className="bg-accent px-2 py-0.5 text-[9px] font-black tracking-[0.6px] text-white md:px-2.5 md:py-1 md:text-[10px]">
                SALE {discount}%
              </span>
            ) : null}
          </div>

          <Image
            src={productImage(product)}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1400px) 25vw, 330px"
            className="object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </div>

        <div className="flex flex-1 flex-col p-2.5 md:p-3.5">
          <span
            className={cn(
              "mb-2 flex items-start gap-1.5 text-[9.5px] leading-tight font-bold md:mb-2.5 md:text-[10px]",
              status.textClass,
            )}
          >
            <span
              className={cn("mt-[0.3em] size-1.5 flex-none rounded-full", status.dotClass)}
              aria-hidden
            />
            {/* One line when it fits, a clean break between the two facts when not. */}
            <span className="flex flex-wrap gap-x-1.5">
              {status.parts.map((part) => (
                <span key={part}>{part}</span>
              ))}
            </span>
          </span>

          {/* Clamped so one unusually long name cannot stretch every card in
              the row to match it. `min-h` reserves both lines up front, which
              keeps the price rows on the same baseline across the row. */}
          <h3 className="mb-1.5 line-clamp-2 min-h-[2.75em] text-[12.5px] leading-snug font-extrabold transition-colors group-hover:text-accent md:text-[13.5px]">
            {product.name}
          </h3>
          {product.shortDescription ? (
            <p className="mb-2.5 hidden line-clamp-2 text-[11.5px] leading-normal text-ink-subtle md:block">
              {truncateShortDescription(product.shortDescription)}
            </p>
          ) : null}

          {chips && chips.length > 0 ? (
            <ul className="mb-2.5 hidden flex-wrap gap-1 md:flex">
              {chips.map((chip) => (
                <li
                  key={chip}
                  className="border-l-2 border-line-strong bg-mist-soft px-1.5 py-0.5 text-[9.5px] font-bold text-ink-muted"
                >
                  {chip}
                </li>
              ))}
            </ul>
          ) : null}

          <div
            className={cn(
              "mt-auto border-t border-line-soft pt-2",
              // With the quick-add key: reserve its width on the right, and on
              // phones make the row as tall as the key (pt-2 + 36px) with the
              // price centred beside it — otherwise the key pokes above the divider.
              canQuickAdd && "flex min-h-11 flex-col justify-center pr-11 md:block md:min-h-0 md:pr-12",
            )}
          >
            {onRequest ? (
              // Same size and weight as a price so rows of cards keep one baseline;
              // ink instead of the accent red, because this is not a number to compare.
              <span className="block text-[15px] leading-tight font-black text-ink-strong md:text-[17px]">
                {t.badgeOnRequest}
              </span>
            ) : (
              <span>
                {discount > 0 && compareAtPrice ? (
                  <span className="mb-1 block text-[10px] text-ink-faint line-through tabular-nums md:text-[11.5px]">
                    {formatPrice(compareAtPrice)}
                  </span>
                ) : null}
                <span className="block text-[15px] leading-tight font-black text-accent tabular-nums md:text-[17px]">
                  {formatPrice(price)}
                </span>
              </span>
            )}
            <span className="mt-2 hidden items-center gap-1.5 text-[9.5px] font-black tracking-[0.6px] text-ink-muted transition-colors group-hover:text-accent md:flex">
              VIEW PRODUCT <span className="text-[15px] leading-none" aria-hidden>→</span>
            </span>
          </div>
        </div>
      </Link>
      {canQuickAdd ? (
        // Bottom-right of the price row: the price is left-aligned, so this
        // corner is free on every card width.
        <QuickAddButton
          product={product}
          className="absolute right-2.5 bottom-2.5 z-10 md:right-3.5 md:bottom-3.5"
        />
      ) : null}
    </div>
  );
}

/**
 * The small status line above the name. Three cases, most specific first:
 * 取り寄せ品 shows *when* it can arrive (the label itself sits in the price
 * slot), sold out shows the fact plus the estimate when there is one, and
 * everything else is simply in stock.
 */
function cardStatus({
  onRequest,
  outOfStock,
  leadText,
  t,
}: {
  onRequest: boolean;
  outOfStock: boolean;
  leadText: string | null;
  t: Dictionary;
}): { parts: string[]; textClass: string; dotClass: string } {
  if (onRequest) {
    return {
      parts: [leadText ?? t.onRequestAsk],
      textClass: "text-ink-muted",
      dotClass: "bg-accent",
    };
  }
  if (outOfStock) {
    return {
      parts: leadText ? [t.badgeOutOfStock, leadText] : [t.badgeOutOfStock],
      textClass: "text-ink-muted",
      dotClass: "bg-ink-faint",
    };
  }
  return { parts: [t.detailInStock], textClass: "text-stock", dotClass: "bg-stock" };
}
