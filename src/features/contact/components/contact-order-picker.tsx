"use client";

import { OrderStatusBadge } from "@/features/account/components/order-status-badge";
import { purchasedItems } from "@/features/account/lib/format";
import type { CheckoutOrder } from "@/features/cart/api/cart.schema";
import { useI18n } from "@/i18n/i18n-provider";
import { formatPrice } from "@/lib/format/currency";
import { formatDate } from "@/lib/format/date";
import { interpolate } from "@/lib/format/interpolate";
import { cn } from "@/lib/utils/cn";

/**
 * The shopper's latest orders as a short tappable list — with only three, every
 * option is visible at once and nobody has to open a dropdown to find "the one
 * I just bought". Tapping the chosen order again clears it: attaching an order
 * is optional.
 */
export function ContactOrderPicker({
  orders,
  value,
  onChange,
  disabled,
}: {
  orders: CheckoutOrder[];
  /** Selected order id; `""` = none */
  value: string;
  onChange: (orderId: string) => void;
  disabled: boolean;
}) {
  const { t } = useI18n();
  const c = t.contactPage;

  return (
    <fieldset className="flex flex-col gap-1.5" disabled={disabled}>
      <legend className="mb-1.5 text-[13px] font-semibold text-ink-body">{c.order}</legend>
      <ul className="flex flex-col gap-2">
        {orders.map((order) => {
          const selected = order.id === value;
          const items = purchasedItems(order);
          const others = items.length - 1;
          return (
            <li key={order.id}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(selected ? "" : order.id)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-3 rounded-md border bg-white px-3.5 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:bg-mist",
                  selected
                    ? "border-accent ring-2 ring-accent/20"
                    : "border-line-strong hover:border-ink-muted",
                )}
              >
                {/* The radio dot is decoration: `aria-pressed` carries the state. */}
                <span
                  aria-hidden
                  className={cn(
                    "flex size-4 flex-none items-center justify-center rounded-full border",
                    selected ? "border-accent" : "border-line-strong",
                  )}
                >
                  {selected ? <span className="size-2 rounded-full bg-accent" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[13px] font-bold tabular-nums">{order.code}</span>
                    <OrderStatusBadge status={order.status} />
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-ink-muted">
                    {items[0]?.productName}
                    {others > 0 ? ` ${interpolate(c.orderMoreItems, { count: others })}` : ""}
                  </span>
                </span>
                <span className="flex-none text-right">
                  <span className="block text-[13px] font-bold tabular-nums">
                    {formatPrice(order.total)}
                  </span>
                  <span className="block text-[11.5px] text-ink-faint tabular-nums">
                    {formatDate(order.createdAt)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-[11.5px] leading-5 text-ink-faint">{c.orderHint}</p>
    </fieldset>
  );
}
