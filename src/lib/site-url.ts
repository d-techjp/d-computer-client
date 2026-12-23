/**
 * The storefront's public origin. Structured data, the sitemap and robots.txt need absolute
 * URLs; page metadata gets them through `metadataBase` in the root layout instead.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

/** Absolute URL for a storefront path, or the URL itself when it is already absolute (CDN images). */
export function absoluteUrl(pathOrUrl: string): string {
  return /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${SITE_URL}${pathOrUrl}`;
}
