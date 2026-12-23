import "server-only";

import { siteSettingsSchema, type SiteSettings } from "@/features/layout/api/site-settings.schema";
import { backendFetch } from "@/server/lib/backend-fetch";

/** Company name, hotline, address and social links, admin-managed, shown in the footer on every page. */
const REVALIDATE_SECONDS = 60;

export async function getSiteSettings(): Promise<SiteSettings> {
  const data = await backendFetch<unknown>(
    "/site-settings",
    undefined,
    { next: { revalidate: REVALIDATE_SECONDS } },
  );

  return siteSettingsSchema.parse(data);
}

/** Shown only while the backend is unreachable and nothing is cached yet. */
const FALLBACK_SETTINGS: SiteSettings = {
  companyName: "ディーテック株式会社",
  phone: "",
  hotline: "",
  address: "",
  socialLinks: [],
  footerColumns: [],
};

/**
 * For the root layout only. The header and footer are on every page, so a backend outage
 * must not turn into "no page renders at all, not even the error page": the shell falls
 * back to bare defaults and the page inside reports its own failure.
 */
export async function getSiteSettingsOrFallback(): Promise<SiteSettings> {
  try {
    return await getSiteSettings();
  } catch (cause) {
    console.error("[site settings] falling back to defaults", cause);
    return FALLBACK_SETTINGS;
  }
}
