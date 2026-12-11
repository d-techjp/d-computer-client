"use client";

import { useAuthUser } from "@/features/auth/store/auth.store";

import { useMyRecentOrders } from "../hooks/use-my-recent-orders";
import { ContactFormFields } from "./contact-form-fields";

/**
 * Resolves who is writing, then mounts the fields. The `key` remounts the form
 * once the session arrives, so a signed-in shopper's name, email and phone are
 * the fields' initial values instead of being pushed in from an effect.
 */
export function ContactForm() {
  const user = useAuthUser();
  const orders = useMyRecentOrders();

  return (
    <ContactFormFields
      key={user?.id ?? "guest"}
      signedIn={user !== null}
      defaults={{
        name: user?.fullName ?? "",
        email: user?.email ?? "",
        phone: user?.phone ?? "",
      }}
      orders={orders}
    />
  );
}
