"use client";

import { useEffect, useRef, useState } from "react";

import { CartPlusIcon, CheckIcon } from "@/components/ui/icons";
import { useAddToCartFeedback } from "@/features/cart/hooks/use-add-to-cart-feedback";
import { flyToCart } from "@/features/cart/lib/fly-to-cart";
import { useCartActions, useCartBusy } from "@/features/cart/store/cart.store";
import { useI18n } from "@/i18n/i18n-provider";
import { cn } from "@/lib/utils/cn";

import { defaultVariant, productImage, type Product } from "../types";

/** How long the "added" state stays before the button resets. */
const ADDED_FEEDBACK_MS = 1600;

/**
 * Add-to-cart straight from a product card: one unit of the variant the card is
 * showing (the default one — its price is the price on the card).
 *
 * Look: a square-ish key that matches the card's hard edges, with a cart-plus
 * glyph so it reads as "add", not "open the cart".
 *  - Desktop: quiet outline at rest; hovering the *card* tints it accent, so the
 *    action announces itself only when the shopper is looking at that product.
 *    Hovering the button fills it and slides out a short label to the left.
 *  - Phone (no hover): already tinted accent, so it is findable without hover.
 *  - Both: press shrinks it, then it turns green with a check while the photo
 *    flies into the cart (`flyToCart`).
 *
 * An invisible `before:` ring grows the touch target to ~48px while the key
 * itself stays small enough not to crowd a price in a two-column phone grid.
 *
 * It is a client island beside the card's `<Link>`, never inside it: a button
 * nested in an anchor is invalid HTML and its click would also navigate.
 */
export function QuickAddButton({ product, className }: { product: Product; className?: string }) {
  const { t } = useI18n();
  const { add } = useCartActions();
  const cartBusy = useCartBusy();
  const runAdd = useAddToCartFeedback();
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const variant = defaultVariant(product);
  const label = t.quickAddToCart.replace("{product}", product.name);

  const handleClick = async (button: HTMLButtonElement) => {
    // The card photo is the bubble's starting point; the button is the fallback.
    const photo = button
      .closest("[data-product-card]")
      ?.querySelector<HTMLElement>("[data-product-card-image]");
    flyToCart(photo ?? button, {
      image: photo ? undefined : productImage(product),
      variantId: variant?.id,
    });

    setAdding(true);
    try {
      await runAdd(product.name, variant?.id ?? null, async () => {
        const mutation = await add(product, 1);
        if (mutation && mutation.result.status !== "rejected") {
          setAdded(true);
          clearTimeout(resetTimer.current);
          resetTimer.current = setTimeout(() => setAdded(false), ADDED_FEEDBACK_MS);
        }
        return mutation;
      });
    } finally {
      setAdding(false);
    }
  };

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={!variant || (cartBusy && !added)}
      onClick={(event) => void handleClick(event.currentTarget)}
      className={cn(
        "group/quick flex h-9 min-w-9 cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-md border-[1.5px] px-2 text-[11.5px] font-black tracking-[0.4px] [-webkit-tap-highlight-color:transparent]",
        // Invisible, larger hit area for thumbs — the key itself stays compact.
        "before:absolute before:-inset-1.5 before:content-['']",
        "transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out",
        "active:scale-90 active:duration-75",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "disabled:cursor-wait",
        added
          ? "border-stock bg-stock text-white"
          : cn(
              // Phone: tinted from the start (there is no hover to reveal it).
              "border-accent/35 bg-accent/8 text-accent",
              // Desktop rest: a quiet outline that stays out of the price's way…
              "md:border-line-strong md:bg-white md:text-ink-strong",
              // …tinted while the shopper is on this card…
              "md:group-hover/card:border-accent md:group-hover/card:text-accent",
              // …filled when the pointer is on the button itself.
              "hover:border-accent hover:bg-accent hover:text-white hover:shadow-[0_6px_16px_oklch(55%_0.18_25/0.32)] md:hover:border-accent md:hover:bg-accent md:hover:text-white",
            ),
        className,
      )}
    >
      {/* The label slides out on hover (desktop only), growing the key leftwards
          over the free space beside the price. */}
      <span
        aria-hidden
        className="hidden max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-[max-width,opacity] duration-250 ease-out md:inline group-hover/quick:max-w-20 group-hover/quick:opacity-100"
      >
        {added ? t.quickAdded : t.quickAddShort}
      </span>
      {added ? (
        <CheckIcon className="size-4 motion-safe:animate-cart-pop" aria-hidden />
      ) : (
        <CartPlusIcon
          className={cn(
            "size-[18px] flex-none",
            adding
              ? "motion-safe:animate-pulse"
              : "motion-safe:group-hover/quick:animate-cart-wiggle",
          )}
          aria-hidden
        />
      )}
    </button>
  );
}
