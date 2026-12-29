import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Product, ProductVariant } from "@/features/products/types";
import shopErrors from "@/i18n/dictionaries/ja-errors";
import { ApiError } from "@/lib/api/errors";

import type { Cart, CartItem, CartMutationResult } from "../api/cart.schema";

// The store persists to `localStorage`, which the node test environment does not have.
const storage = vi.hoisted(() => {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  return data;
});

vi.mock("../api/cart.repository", () => ({
  addCartItem: vi.fn(),
  clearCart: vi.fn(),
  createCart: vi.fn(),
  getCart: vi.fn(),
  removeCartItem: vi.fn(),
  updateCartItem: vi.fn(),
}));

import * as repository from "../api/cart.repository";
import { useCartStore } from "./cart.store";

const api = vi.mocked(repository);
const CART_ID = "cart-1";

const variant = { id: "v-1", name: "i5", sku: "PC-I5", price: 1000, stock: 5 } as ProductVariant;
const product = {
  id: "p-1",
  slug: "pc",
  name: "PC",
  thumbnail: null,
  variants: [{ ...variant, isDefault: true }],
} as Product;

function line(quantity: number, overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: "item-1",
    variantId: "v-1",
    productId: "p-1",
    slug: "pc",
    sku: "PC-I5",
    productName: "PC",
    variantName: "i5",
    image: null,
    unitPrice: 1000,
    compareAtPrice: null,
    priceChanged: false,
    quantity,
    lineTotal: 1000 * quantity,
    availableStock: 5,
    isAvailable: true,
    issues: [],
    ...overrides,
  };
}

function serverCart(items: CartItem[] = []): Cart {
  return {
    id: CART_ID,
    status: "active",
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0),
    hasBlockingIssues: false,
    items,
    updatedAt: "2026-12-24T00:00:00.000Z",
  };
}

const mutation = (cart: Cart): CartMutationResult => ({
  cart,
  result: {
    variantId: "v-1",
    requested: 1,
    accepted: 1,
    quantityInCart: cart.itemCount,
    availableStock: 5,
    status: "added",
    issue: null,
    message: "",
  },
});

const httpError = (status: number, message = "x") => new ApiError(message, { status });
const state = () => useCartStore.getState();

/** A store that already holds a cart with one line, as after a page load. */
function seed(quantity = 2) {
  useCartStore.setState({ cartId: CART_ID, cart: serverCart([line(quantity)]) });
}

beforeEach(() => {
  vi.resetAllMocks();
  state().discard();
  storage.clear();
});

describe("adding to the cart", () => {
  it("shows the item at once, creates the cart, then takes the server's cart", async () => {
    const confirmed = serverCart([line(1)]);
    api.createCart.mockResolvedValue(serverCart());
    api.addCartItem.mockResolvedValue(mutation(confirmed));

    const pending = state().addVariant(product, variant, 1);

    // Before any response: the shopper already sees the line and the total.
    expect(state()).toMatchObject({ requestStatus: "mutating", cart: { itemCount: 1, subtotal: 1000 } });

    await pending;

    expect(api.addCartItem).toHaveBeenCalledWith(CART_ID, "v-1", 1);
    expect(state()).toMatchObject({ cartId: CART_ID, cart: confirmed, requestStatus: "idle" });
    expect(state().lastMutation).toMatchObject({ status: "added" });
  });

  it("creates one cart when two items are added at the same time", async () => {
    api.createCart.mockResolvedValue(serverCart());
    api.addCartItem.mockResolvedValue(mutation(serverCart([line(1)])));

    await Promise.all([
      state().addVariant(product, variant, 1),
      state().addVariant(product, { ...variant, id: "v-2" }, 1),
    ]);

    expect(api.createCart).toHaveBeenCalledTimes(1);
    expect(api.addCartItem).toHaveBeenCalledTimes(2);
  });

  it("adds to the optimistic line when the variant is already in the cart", async () => {
    seed(2);
    api.addCartItem.mockReturnValue(new Promise(() => undefined));

    void state().addVariant(product, variant, 2);

    expect(state().cart).toMatchObject({ itemCount: 4, subtotal: 4000 });
    expect(state().cart?.items).toHaveLength(1);
  });

  it("never asks for more than 99 of one item", async () => {
    seed();
    api.addCartItem.mockResolvedValue(mutation(serverCart([line(99)])));

    await state().addVariant(product, variant, 500);

    expect(api.addCartItem).toHaveBeenCalledWith(CART_ID, "v-1", 99);
  });

  it("puts the cart back and explains in Japanese when the backend refuses", async () => {
    seed(2);
    const before = state().cart;
    api.addCartItem.mockRejectedValue(httpError(400, '"PC - i5" chỉ còn 2 sản phẩm'));

    await expect(state().addVariant(product, variant, 1)).resolves.toBeNull();

    expect(state()).toMatchObject({
      cart: before,
      requestStatus: "idle",
      error: shopErrors.outOfStock,
    });
  });

  it("removes the optimistic item when the cart cannot be created", async () => {
    api.createCart.mockRejectedValue(httpError(0, "Network Error"));

    await expect(state().addVariant(product, variant, 1)).resolves.toBeNull();

    expect(state()).toMatchObject({ cart: null, cartId: null, error: shopErrors.network });
    expect(api.addCartItem).not.toHaveBeenCalled();
  });

  it("adds a product by its default variant, and does nothing for a product without variants", async () => {
    seed();
    api.addCartItem.mockResolvedValue(mutation(serverCart([line(3)])));

    await state().add(product);
    expect(api.addCartItem).toHaveBeenCalledWith(CART_ID, "v-1", 1);

    await expect(state().add({ ...product, variants: [] })).resolves.toBeNull();
    expect(api.addCartItem).toHaveBeenCalledTimes(1);
  });
});

describe("changing a quantity", () => {
  it("updates the line and totals at once, then takes the server's cart", async () => {
    seed(2);
    const confirmed = serverCart([line(4)]);
    api.updateCartItem.mockResolvedValue(mutation(confirmed));

    const pending = state().setQuantity("item-1", 4);

    expect(state().cart).toMatchObject({
      itemCount: 4,
      subtotal: 4000,
      items: [{ quantity: 4, lineTotal: 4000 }],
    });
    await pending;
    expect(state().cart).toBe(confirmed);
  });

  it("takes the server's number when stock is short", async () => {
    seed(2);
    api.updateCartItem.mockResolvedValue(mutation(serverCart([line(3)])));

    await state().setQuantity("item-1", 5);

    expect(state().cart).toMatchObject({ itemCount: 3, subtotal: 3000 });
  });

  it("keeps the quantity between 1 and 99", async () => {
    seed(2);
    api.updateCartItem.mockResolvedValue(mutation(serverCart([line(1)])));

    await state().setQuantity("item-1", 0);
    await state().setQuantity("item-1", 250);

    expect(api.updateCartItem).toHaveBeenNthCalledWith(1, CART_ID, "item-1", 1);
    expect(api.updateCartItem).toHaveBeenNthCalledWith(2, CART_ID, "item-1", 99);
  });

  it("puts the old quantity back when the update fails", async () => {
    seed(2);
    const before = state().cart;
    api.updateCartItem.mockRejectedValue(httpError(500));

    await state().setQuantity("item-1", 4);

    expect(state()).toMatchObject({ cart: before, error: shopErrors.unavailable });
  });

  it("does not step below 1 or above 99", async () => {
    seed(1);
    await expect(state().decrement("item-1")).resolves.toBeNull();

    seed(99);
    await expect(state().increment("item-1")).resolves.toBeNull();

    expect(api.updateCartItem).not.toHaveBeenCalled();
  });

  it("ignores a line that is not in the cart", async () => {
    seed();

    await expect(state().setQuantity("missing", 3)).resolves.toBeNull();
    expect(api.updateCartItem).not.toHaveBeenCalled();
  });
});

describe("loading the cart", () => {
  it("forgets a cart the backend no longer has (ordered, or someone else's)", async () => {
    for (const status of [404, 403]) {
      seed();
      api.getCart.mockRejectedValue(httpError(status));

      await state().refresh();

      expect(state()).toMatchObject({ cartId: null, cart: null, error: null });
    }
  });

  it("keeps the cart id through a server or network failure", async () => {
    seed();
    api.getCart.mockRejectedValue(httpError(503));

    await state().refresh();

    expect(state()).toMatchObject({ cartId: CART_ID, error: shopErrors.unavailable });
  });

  it("shares one request between simultaneous refreshes", async () => {
    seed();
    api.getCart.mockResolvedValue(serverCart([line(2)]));

    await Promise.all([state().refresh(), state().refresh(), state().refresh()]);

    expect(api.getCart).toHaveBeenCalledTimes(1);
  });

  it("does not call the backend without a cart id", async () => {
    await expect(state().refresh()).resolves.toBeNull();
    expect(api.getCart).not.toHaveBeenCalled();
  });

  it("drops a response for a cart that was discarded meanwhile", async () => {
    seed();
    let respond: (cart: Cart) => void = () => undefined;
    api.getCart.mockReturnValue(new Promise((resolve) => (respond = resolve)));

    const pending = state().refresh();
    state().discard();
    respond(serverCart([line(2)]));

    await expect(pending).resolves.toBeNull();
    expect(state().cart).toBeNull();
  });
});

describe("a mutation the backend rejects", () => {
  it("403: the cart belongs to another account, so start over", async () => {
    seed();
    api.removeCartItem.mockRejectedValue(httpError(403, "Giỏ hàng này thuộc về tài khoản khác"));

    await state().remove("item-1");

    expect(state()).toMatchObject({ cartId: null, cart: null, error: shopErrors.cartGone });
  });

  it("404 while the cart still exists: keep the cart and show its current content", async () => {
    seed(2);
    const current = serverCart([]);
    api.removeCartItem.mockRejectedValue(httpError(404, "Không tìm thấy sản phẩm trong giỏ hàng"));
    api.getCart.mockResolvedValue(current);

    await state().remove("item-1");

    expect(state()).toMatchObject({ cartId: CART_ID, cart: current, requestStatus: "idle" });
  });

  it("404 because the cart is gone: start over", async () => {
    seed();
    api.clearCart.mockRejectedValue(httpError(404, "Không tìm thấy giỏ hàng"));
    api.getCart.mockRejectedValue(httpError(404, "Không tìm thấy giỏ hàng"));

    await state().clear();

    expect(state()).toMatchObject({ cartId: null, cart: null, error: shopErrors.cartGone });
  });
});

describe("what the browser keeps", () => {
  it("stores only the cart id; lines and prices always come from the backend", async () => {
    api.createCart.mockResolvedValue(serverCart());
    api.addCartItem.mockResolvedValue(mutation(serverCart([line(1)])));

    await state().addVariant(product, variant, 1);

    const saved = JSON.parse(storage.get("d-computer-client.cart") ?? "{}") as { state: unknown };
    expect(saved.state).toEqual({ cartId: CART_ID });
  });

  it("drops carts saved by older versions, which held price snapshots", async () => {
    storage.set(
      "d-computer-client.cart",
      JSON.stringify({ version: 3, state: { cartId: "old", lines: [{ price: 1 }] } }),
    );

    await useCartStore.persist.rehydrate();

    expect(state().cartId).toBeNull();
  });

  it("restores the cart id saved by the current version", async () => {
    storage.set("d-computer-client.cart", JSON.stringify({ version: 4, state: { cartId: CART_ID } }));

    await useCartStore.persist.rehydrate();

    expect(state().cartId).toBe(CART_ID);
  });
});
