/**
 * Customer-facing copy for failed cart, checkout and account requests. Kept apart from
 * `ja.ts` so `shopErrorMessage` (used by the cart store, which has no access to the
 * i18n provider) can import it without pulling the whole dictionary into that chunk.
 */
const shopErrors = {
  generic: "処理を完了できませんでした。もう一度お試しください。",
  network: "通信エラーが発生しました。接続をご確認のうえ、もう一度お試しください。",
  unavailable: "ただいまサービスをご利用いただけません。しばらくしてからもう一度お試しください。",
  tooManyRequests: "操作が集中しています。数分後にもう一度お試しください。",
  outOfStock: "在庫が不足している商品があります。カートの内容をご確認ください。",
  itemUnavailable: "現在ご購入いただけない商品がカートに含まれています。カートの内容をご確認ください。",
  cartEmpty: "カートに商品がありません。",
  cartGone: "カートの有効期限が切れました。お手数ですが、もう一度商品を追加してください。",
  paymentMethodUnavailable: "このお支払い方法は現在ご利用いただけません。別の方法をお選びください。",
  priceOnRequest: "価格はお問い合わせの商品が含まれています。店舗までお問い合わせください。",
  invalidInput: "入力内容をご確認ください。",
};

export default shopErrors;
