import { apiClient } from "@/lib/api/client";

import type { AccountContactRequest, ContactRequest } from "./contact.schema";

/**
 * Two endpoints because the public one does not read the session: only the
 * signed-in route can trust an `orderId`, since the backend checks the order
 * belongs to the caller. The response body carries nothing the page needs.
 */
export async function sendContactMessage(request: ContactRequest): Promise<void> {
  await apiClient.post("/contact", request);
}

export async function sendAccountContactMessage(request: AccountContactRequest): Promise<void> {
  await apiClient.post("/contact/account", request);
}
