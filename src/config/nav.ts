/**
 * Destinations for the dictionary's link lists, indexed to match them — the
 * same pairing `BADGE_ICONS` uses.
 *
 * Hrefs are deliberately *not* in the dictionaries: a route is not a
 * translation. `""` means the section has no page yet and the link falls back to the
 * storefront home.
 */
const NAV_PATHS: readonly string[] = [
  "", // ホーム / Trang chủ
  "/products", // 製品一覧 / Sản phẩm
  "/how-to-buy", // ご利用ガイド
  "/contact-us", // サポート
  "/articles", // ブログ
];

export function navHref(index: number): string {
  return NAV_PATHS[index] || "/";
}
