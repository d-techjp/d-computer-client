import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils/cn";

/**
 * The badges on a product photo. One component so the card and the detail page
 * speak the same visual language, and so a new badge is a new `tone`, not
 * another copy-pasted <span>.
 *
 * Colour carries the meaning (see the badge tokens in `globals.css`): red is a
 * markdown, gold the shop's pick, blue second-hand, grey a state that replaces
 * buying. A shopper scanning a grid sorts cards by hue before reading anything.
 */
const badgeVariants = cva(
  "relative inline-flex items-baseline gap-0.5 font-bold leading-none whitespace-nowrap",
  {
    variants: {
      tone: {
        sale: "bg-accent text-white",
        featured: "bg-gold text-ink-strong",
        used: "bg-azure-soft text-azure",
        /** Sold out, 取り寄せ品, not for sale. */
        state: "bg-ink-muted text-white",
      },
      size: {
        sm: "px-2 py-1.5 text-[10.5px] md:px-3 md:py-[7px] md:text-xs",
        md: "px-3 py-2 text-[13px]",
      },
      /**
       * `left` / `right`: a ribbon hung over the top edge of a card, with the
       * corner on that side folded back behind the card. Unset: a plain chip.
       */
      ribbon: {
        left: "rounded-tr-md rounded-b-md shadow-[0_2px_4px_oklch(15%_0.01_260/0.18)]",
        right:
          "rounded-tl-md rounded-b-md shadow-[0_2px_4px_oklch(15%_0.01_260/0.12)]",
        none: "rounded-md",
      },
    },
    defaultVariants: { tone: "state", size: "sm", ribbon: "none" },
  },
);

/** The fold is the badge's own hue in shadow, so each tone names its dark shade. */
const FOLD_COLOR = {
  sale: "border-b-accent-deep",
  featured: "border-b-gold-deep",
  used: "border-b-azure-deep",
  state: "border-b-ink-strong",
} as const;

export type ProductBadgeProps = VariantProps<typeof badgeVariants> & {
  children: ReactNode;
  className?: string;
};

export function ProductBadge({
  tone,
  size,
  ribbon,
  className,
  children,
}: ProductBadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, size, ribbon }), className)}>
      {ribbon === "left" || ribbon === "right" ? (
        // A zero-size box whose bottom border is the visible triangle: it fills
        // the gap between the ribbon's overhang and the card's top edge.
        <span
          aria-hidden
          className={cn(
            "absolute top-0 size-0 border-b-[6px]",
            FOLD_COLOR[tone ?? "state"],
            ribbon === "left"
              ? "right-full border-l-[6px] border-l-transparent"
              : "left-full border-r-[6px] border-r-transparent",
          )}
        />
      ) : null}
      {children}
    </span>
  );
}

/** The figure in a badge ("8" in 8%OFF), set larger so it is what the eye lands on. */
export function BadgeFigure({ children }: { children: ReactNode }) {
  return (
    <span className="text-[1.3em] font-black tabular-nums">{children}</span>
  );
}
