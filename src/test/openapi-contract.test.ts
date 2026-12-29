import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  addressInputSchema,
  profileUpdateSchema,
} from "@/features/account/api/account.schema";
import {
  authTokenSchema,
  googleLoginRequestSchema,
  loginRequestSchema,
  registerRequestSchema,
} from "@/features/auth/api/auth.schema";
import {
  addCartItemRequestSchema,
  addToCartResultSchema,
  cartMutationResultSchema,
  cartSchema,
  checkoutOrderSchema,
  checkoutPreviewRequestSchema,
  checkoutPreviewSchema,
  placeOrderRequestSchema,
  stripeCheckoutRequestSchema,
  stripeCheckoutResultSchema,
  stripeSessionStatusSchema,
  updateCartItemRequestSchema,
} from "@/features/cart/api/cart.schema";
import {
  accountContactRequestSchema,
  contactRequestSchema,
} from "@/features/contact/api/contact.schema";

import {
  BACKEND_PATH,
  backendCopyExists,
  requestDrift,
  responseDrift,
  SNAPSHOT_PATH,
} from "./openapi-contract";

/**
 * Only the endpoints whose response the backend documents can be checked: cart, checkout
 * and auth. Product, category, article… responses have no schema in the OpenAPI document.
 */
const RESPONSES: Array<[name: string, schema: z.ZodType, component: string]> = [
  ["cart", cartSchema, "PublicCartDto"],
  ["add-to-cart result", addToCartResultSchema, "AddToCartResultDto"],
  ["cart mutation", cartMutationResultSchema, "CartMutationResultDto"],
  ["checkout preview", checkoutPreviewSchema, "CheckoutSummaryDto"],
  ["order", checkoutOrderSchema, "Order"],
  ["Stripe checkout result", stripeCheckoutResultSchema, "StripeCheckoutResultDto"],
  ["Stripe session status", stripeSessionStatusSchema, "StripeSessionStatusDto"],
  ["auth token", authTokenSchema, "AuthResponseDto"],
];

const REQUESTS: Array<[name: string, schema: z.ZodType, component: string]> = [
  ["add cart item", addCartItemRequestSchema, "AddCartItemDto"],
  ["update cart item", updateCartItemRequestSchema, "UpdateCartItemDto"],
  ["checkout preview", checkoutPreviewRequestSchema, "CheckoutPreviewDto"],
  ["place order", placeOrderRequestSchema, "PlaceOrderDto"],
  ["Stripe checkout", stripeCheckoutRequestSchema, "StripeCheckoutDto"],
  ["login", loginRequestSchema, "ClientLoginDto"],
  ["register", registerRequestSchema, "RegisterDto"],
  ["Google login", googleLoginRequestSchema, "GoogleLoginDto"],
  ["saved address", addressInputSchema, "CreateAddressDto"],
  ["profile update", profileUpdateSchema, "UpdateProfileDto"],
  ["contact message", contactRequestSchema, "CreateContactMessageDto"],
  ["contact message (signed in)", accountContactRequestSchema, "CreateAccountContactMessageDto"],
];

/**
 * Differences that are known and harmless, each with the reason. Anything not listed here
 * fails the test.
 */
const ACCEPTED: Record<string, string> = {
  // `CheckoutSummaryDto.paymentMethods` is typed with the whole PaymentMethod enum, but
  // `CheckoutService.availablePaymentMethods` only ever returns `cod` and `stripe`.
  'CheckoutSummaryDto.paymentMethods[]: the backend may send "stripe_terminal", which the other side rejects':
    "counter-only method, never offered at online checkout",
  'CheckoutSummaryDto.paymentMethods[]: the backend may send "cash", which the other side rejects':
    "counter-only method, never offered at online checkout",
};

const unexpected = (problems: string[]) => problems.filter((problem) => !(problem in ACCEPTED));

describe("storefront schemas against the backend OpenAPI contract", () => {
  it.each(RESPONSES)("reads the %s response the backend documents", (_name, schema, component) => {
    expect(unexpected(responseDrift(schema, component))).toEqual([]);
  });

  it.each(REQUESTS)("sends a %s body the backend accepts", (_name, schema, component) => {
    expect(unexpected(requestDrift(schema, component))).toEqual([]);
  });

  it.skipIf(!backendCopyExists())(
    "tests against the backend's current document (run `npm run sync:openapi` if this fails)",
    () => {
      expect(readFileSync(SNAPSHOT_PATH, "utf8")).toBe(readFileSync(BACKEND_PATH, "utf8"));
    },
  );
});

describe("the comparison itself", () => {
  const cart = z.object({ id: z.string(), status: z.enum(["active", "converted"]) });

  it("reports a field the client requires and the backend does not return", () => {
    expect(responseDrift(cart.extend({ currency: z.string() }), "PublicCartDto")).toEqual([
      "PublicCartDto.currency: the client requires it, the backend does not return it",
    ]);
  });

  it("does not report an optional field the backend lacks", () => {
    expect(responseDrift(cart.extend({ currency: z.string().optional() }), "PublicCartDto")).toEqual(
      [],
    );
  });

  it("reports an enum value the backend may send and the client rejects", () => {
    expect(responseDrift(z.object({ status: z.enum(["active"]) }), "PublicCartDto")).toEqual([
      'PublicCartDto.status: the backend may send "converted", which the other side rejects',
    ]);
  });

  it("reports a request field the backend would reject, and one it requires", () => {
    const body = z.object({ quantity: z.number(), giftWrap: z.boolean() });

    expect(requestDrift(body, "AddCartItemDto")).toEqual([
      "AddCartItemDto.giftWrap: the client sends it, the backend does not accept it",
      "AddCartItemDto.variantId: the backend requires it, the client never sends it",
    ]);
  });

  it("looks inside nested objects and arrays", () => {
    const preview = z.object({ items: z.array(z.object({ id: z.string(), weight: z.number() })) });

    expect(responseDrift(preview, "CheckoutSummaryDto")).toEqual([
      "CheckoutSummaryDto.items[].weight: the client requires it, the backend does not return it",
    ]);
  });
});
