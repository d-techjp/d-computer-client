import { describe, expect, it } from "vitest";

import type { StripeSessionStatus } from "@/features/cart/api/cart.schema";

import { classifyStripeSession, type StripeSessionOutcome } from "./stripe-session-result";

type Status = StripeSessionStatus["status"];
type PaymentStatus = StripeSessionStatus["paymentStatus"];

const session = (status: Status, paymentStatus: PaymentStatus): StripeSessionStatus => ({
  orderCode: "DH20261224-ABC123",
  total: 12800,
  status,
  paymentStatus,
});

describe("classifyStripeSession", () => {
  it.each<[Status, PaymentStatus, StripeSessionOutcome, string]>([
    ["pending", "paid", "paid", "the webhook settled the order"],
    ["completed", "paid", "paid", "a later order state still counts as paid"],
    ["awaiting_payment", "unpaid", "pending", "the webhook has not arrived yet"],
    ["awaiting_payment", "failed", "failed", "the payment was declined"],
    ["cancelled", "unpaid", "failed", "the session expired unpaid"],
    ["cancelled", "failed", "failed", "an asynchronous payment failed"],
    ["cancelled", "paid", "refunded", "out of stock when the money arrived, refund under way"],
    ["cancelled", "refunded", "refunded", "the automatic refund went through"],
    ["refunded", "refunded", "refunded", "refunded later by the shop"],
  ])("%s + %s is %s: %s", (status, paymentStatus, outcome) => {
    expect(classifyStripeSession(session(status, paymentStatus))).toBe(outcome);
  });

  it("never tells a shopper whose order was cancelled that they have paid", () => {
    const paymentStatuses: PaymentStatus[] = ["unpaid", "paid", "refunded", "failed"];

    for (const paymentStatus of paymentStatuses) {
      expect(classifyStripeSession(session("cancelled", paymentStatus))).not.toBe("paid");
    }
  });
});
