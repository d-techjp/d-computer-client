"use client";

import { useEffect, useState } from "react";

import { listMyOrders } from "@/features/account/api/account.repository";
import { useAuthActions, useAuthStatus } from "@/features/auth/store/auth.store";
import type { CheckoutOrder } from "@/features/cart/api/cart.schema";

/** The three latest: shown as a list, so it has to stay short. Older orders go in the message. */
const ORDER_LIMIT = 3;

/**
 * The signed-in shopper's latest orders, for the "which order is this about?"
 * list. Guests and failed loads both yield an empty list: the list is
 * an optional extra and must never block sending a message.
 */
export function useMyRecentOrders(): CheckoutOrder[] {
  const status = useAuthStatus();
  const { load } = useAuthActions();
  const [orders, setOrders] = useState<CheckoutOrder[]>([]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    listMyOrders(1, ORDER_LIMIT)
      .then((page) => {
        if (!cancelled) setOrders(page.items);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [status]);

  return status === "authenticated" ? orders : [];
}
