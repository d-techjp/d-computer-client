import { JsonLd } from "@/components/seo/json-ld";
import type { SiteSettings } from "@/features/layout/api/site-settings.schema";
import { japanesePostalAddress } from "@/features/layout/lib/postal-address";
import { SITE_URL, absoluteUrl } from "@/lib/site-url";

/**
 * Site-wide structured data: who runs the shop (`Organization`) and what the site is
 * (`WebSite`). Rendered once in the root layout; pages add their own `Product` /
 * `BreadcrumbList` blocks on top.
 */
export function SiteJsonLd({ settings }: { settings: SiteSettings }) {
  const telephone = settings.hotline || settings.phone;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: settings.companyName,
          url: SITE_URL,
          logo: absoluteUrl("/logo-d-tech.png"),
          image: absoluteUrl("/opengraph-image.png"),
          ...(telephone ? { telephone } : {}),
          ...(settings.address ? { address: japanesePostalAddress(settings.address) } : {}),
          sameAs: settings.socialLinks.map((link) => link.url),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: settings.companyName,
          url: SITE_URL,
          inLanguage: "ja",
        }}
      />
    </>
  );
}
