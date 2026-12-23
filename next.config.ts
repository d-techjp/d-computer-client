import type { NextConfig } from "next";

/**
 * Sent with every response. Deliberately conservative: nothing here restricts which
 * scripts or frames the page itself may load (Stripe, Turnstile, Google sign-in and the
 * TikTok embeds keep working); it only stops other sites framing the shop, MIME sniffing
 * and plain-http downgrades. A full `script-src` policy is a separate, tested step.
 */
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Both spellings: `frame-ancestors` is the standard, `X-Frame-Options` covers old browsers.
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  images: {
    // Product/article images are uploaded to Cloudflare R2 and served from the
    // bucket's custom domain — `next/image` refuses any remote host that isn't
    // explicitly allow-listed. Exact hostnames only: a wildcard like `**.r2.dev`
    // would let anyone use our optimizer to proxy images from their own bucket.
    remotePatterns: [
      { protocol: "https", hostname: "cdn.d-techjp.com" },
      // TODO: remove once old URLs in the DB are migrated and r2.dev is disabled
      { protocol: "https", hostname: "pub-c65e82e2ae8543a297ffe194da136713.r2.dev" },
    ],
  },
};

export default nextConfig;
