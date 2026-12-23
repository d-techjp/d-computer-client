import shopErrors from "@/i18n/dictionaries/ja-errors";

import { toApiError } from "./errors";

/**
 * Backend messages are Vietnamese and written for the shop's logs, and axios messages are
 * English ("timeout of 10000ms exceeded"). Neither may reach a Japanese customer, so the
 * storefront maps the failure to its own copy. Same approach as `authErrorMessage`: the
 * HTTP status decides, and the few 400s that need telling apart are recognised by a stable
 * fragment of the backend message.
 *
 * `fallback` is the caller's own copy for "this action failed" (e.g. "could not place the
 * order"); it is used when nothing more specific is known.
 */
export function shopErrorMessage(cause: unknown, fallback: string = shopErrors.generic): string {
  const error = toApiError(cause);
  if (error.isNetworkError) return shopErrors.network;
  if (error.status === 429) return shopErrors.tooManyRequests;
  if (error.isServerError) return shopErrors.unavailable;

  const message = error.message.toLowerCase();
  const has = (...fragments: string[]) => fragments.some((fragment) => message.includes(fragment));

  switch (error.status) {
    case 400:
    case 409:
      if (has("chỉ còn", "không đủ hàng", "hết hàng")) return shopErrors.outOfStock;
      if (has("không còn mua được", "hiện không bán")) return shopErrors.itemUnavailable;
      if (has("đang trống")) return shopErrors.cartEmpty;
      if (has("tạm ngưng")) return shopErrors.paymentMethodUnavailable;
      if (has("thương lượng")) return shopErrors.priceOnRequest;
      return fallback;
    case 403:
    case 404:
      return has("giỏ hàng") ? shopErrors.cartGone : fallback;
    default:
      return fallback;
  }
}
