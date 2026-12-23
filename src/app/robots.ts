import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site-url";

/** Pages that are personal or have no content of their own stay out of crawlers' way. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/cart", "/checkout", "/account", "/login", "/register"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
