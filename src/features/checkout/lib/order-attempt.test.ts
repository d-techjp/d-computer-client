import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearOrderAttempt, orderAttemptKey } from "./order-attempt";

const BODY = { cartId: "cart-1", paymentMethod: "cod", shippingAddress: { fullName: "山田" } };

/** A `sessionStorage` that lives for one test. */
function stubSessionStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal("window", {
    sessionStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  return data;
}

beforeEach(() => {
  vi.useFakeTimers();
  stubSessionStorage();
  clearOrderAttempt();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("orderAttemptKey", () => {
  it("gives a retry of the same order the same key, so the backend returns the first order", () => {
    const first = orderAttemptKey(BODY);

    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(orderAttemptKey(structuredClone(BODY))).toBe(first);
  });

  it("gives a changed order a new key", () => {
    const first = orderAttemptKey(BODY);

    expect(orderAttemptKey({ ...BODY, paymentMethod: "stripe" })).not.toBe(first);
    expect(orderAttemptKey({ ...BODY, cartId: "cart-2" })).not.toBe(first);
  });

  it("survives a page reload through sessionStorage", () => {
    const data = stubSessionStorage();
    const first = orderAttemptKey(BODY);

    expect([...data.values()].join()).toContain(first);
    expect(orderAttemptKey(BODY)).toBe(first);
  });

  it("treats the same order after 10 minutes as a new one", () => {
    const first = orderAttemptKey(BODY);

    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(orderAttemptKey(BODY)).toBe(first);

    vi.advanceTimersByTime(10 * 60 * 1000 + 1);
    expect(orderAttemptKey(BODY)).not.toBe(first);
  });

  it("starts a new key once the outcome is known", () => {
    const first = orderAttemptKey(BODY);

    clearOrderAttempt();

    expect(orderAttemptKey(BODY)).not.toBe(first);
  });

  it("still covers a retry when storage is blocked", () => {
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("SecurityError");
        },
        removeItem: () => undefined,
      },
    });

    expect(orderAttemptKey(BODY)).toBe(orderAttemptKey(BODY));
  });
});
