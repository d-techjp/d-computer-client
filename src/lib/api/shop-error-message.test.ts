import { AxiosError, AxiosHeaders, CanceledError } from "axios";
import { describe, expect, it } from "vitest";

import shopErrors from "@/i18n/dictionaries/ja-errors";

import { ApiError, toApiError } from "./errors";
import { shopErrorMessage } from "./shop-error-message";

/** An axios failure as the browser sees it: backend status plus its `{ message }` body. */
function backendError(status: number, message: string): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError(`Request failed with status code ${status}`, "ERR_BAD_REQUEST", config, {}, {
    status,
    statusText: "",
    headers: {},
    config,
    data: { message },
  });
}

const VIETNAMESE = /[ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/i;
const ENGLISH_WORD = /\b(timeout|network|request|failed|error|status)\b/i;

describe("shopErrorMessage", () => {
  it.each([
    [400, '"PC - i5" chỉ còn 1 sản phẩm', shopErrors.outOfStock],
    [400, 'Combo "Bộ PC" không đủ hàng: thành phần "RAM" chỉ còn 0, cần 2', shopErrors.outOfStock],
    [400, "Giỏ hàng có sản phẩm không còn mua được — vui lòng kiểm tra lại giỏ hàng", shopErrors.itemUnavailable],
    [400, 'Sản phẩm "PC" hiện không bán', shopErrors.itemUnavailable],
    [400, "Giỏ hàng đang trống", shopErrors.cartEmpty],
    [400, "Cửa hàng tạm ngưng nhận thanh toán online", shopErrors.paymentMethodUnavailable],
    [400, 'Sản phẩm "PC" có giá thương lượng — vui lòng liên hệ cửa hàng để được báo giá', shopErrors.priceOnRequest],
    [404, "Không tìm thấy giỏ hàng với id 123", shopErrors.cartGone],
    [403, "Giỏ hàng này thuộc về tài khoản khác", shopErrors.cartGone],
    [429, "Too many requests", shopErrors.tooManyRequests],
    [500, "Internal server error", shopErrors.unavailable],
    [502, "Cổng thanh toán lỗi khi tạo phiên thanh toán, vui lòng thử lại", shopErrors.unavailable],
  ])("%i %j", (status, backendMessage, expected) => {
    expect(shopErrorMessage(backendError(status, backendMessage))).toBe(expected);
  });

  it("uses the caller's fallback for a failure it does not recognise", () => {
    const fallback = "注文を確定できませんでした。";

    expect(shopErrorMessage(backendError(400, "Giảm giá không được lớn hơn tổng tiền hàng"), fallback)).toBe(fallback);
    expect(shopErrorMessage(backendError(404, "Không tìm thấy biến thể với id 123"), fallback)).toBe(fallback);
    expect(shopErrorMessage(backendError(400, "x"))).toBe(shopErrors.generic);
  });

  it("reports a dropped connection or a timeout as a network problem", () => {
    const timeout = new AxiosError("timeout of 10000ms exceeded", "ECONNABORTED");

    expect(shopErrorMessage(timeout)).toBe(shopErrors.network);
    expect(shopErrorMessage(new Error("Failed to fetch"))).toBe(shopErrors.network);
  });

  it("never shows the backend's Vietnamese or axios's English to the shopper", () => {
    const causes = [
      backendError(400, "Giảm giá không được lớn hơn tổng tiền hàng"),
      backendError(401, "Token không hợp lệ hoặc chưa đăng nhập"),
      backendError(409, "SKU đã tồn tại"),
      backendError(422, "Unprocessable"),
      backendError(503, "Thanh toán online hiện chưa được bật"),
      new AxiosError("Network Error", "ERR_NETWORK"),
      new Error("Unexpected token < in JSON"),
      "a string",
      null,
    ];

    for (const cause of causes) {
      const message = shopErrorMessage(cause);
      expect(message).not.toMatch(VIETNAMESE);
      expect(message).not.toMatch(ENGLISH_WORD);
    }
  });
});

describe("toApiError", () => {
  it("keeps the backend's status and derives a code from it", () => {
    expect(toApiError(backendError(404, "Không tìm thấy"))).toMatchObject({
      status: 404,
      code: "http_404",
      message: "Không tìm thấy",
      isNetworkError: false,
      isServerError: false,
    });
  });

  it("marks a request with no response as a network error", () => {
    expect(toApiError(new AxiosError("Network Error", "ERR_NETWORK"))).toMatchObject({
      status: 0,
      code: "network_error",
      isNetworkError: true,
    });
  });

  it("recognises a cancelled request, which callers must not show as a failure", () => {
    expect(toApiError(new CanceledError("canceled")).code).toBe("cancelled");
  });

  it("returns an ApiError unchanged", () => {
    const error = new ApiError("x", { status: 409 });

    expect(toApiError(error)).toBe(error);
  });
});
