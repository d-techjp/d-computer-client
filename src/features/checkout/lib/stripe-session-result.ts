import type { StripeSessionStatus } from "@/features/cart/api/cart.schema";

export type StripeSessionOutcome = "paid" | "refunded" | "failed" | "pending";

/**
 * What a Stripe session's order means to the shopper returning from the payment page.
 * `pending` is the only outcome worth polling again: the webhook may not have landed yet.
 */
export function classifyStripeSession(session: StripeSessionStatus): StripeSessionOutcome {
  if (session.paymentStatus === "refunded") return "refunded";
  // Paid but cancelled = went out of stock mid-payment; the refund is on its way.
  if (session.status === "cancelled") return session.paymentStatus === "paid" ? "refunded" : "failed";
  if (session.paymentStatus === "paid") return "paid";
  if (session.paymentStatus === "failed") return "failed";
  return "pending";
}
