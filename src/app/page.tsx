import type { Metadata } from "next";

import { BlogSection } from "@/features/home/components/blog-section";
import { CustomPcSection } from "@/features/home/components/custom-pc-section";
import { Hero } from "@/features/home/components/hero";
import { ProductCarousel } from "@/features/home/components/product-carousel";
import { TrustBar } from "@/features/home/components/trust-bar";
import { TikTokSection } from "@/features/home/components/tiktok-section";
import { getDictionary } from "@/i18n/get-dictionary";
import { listArticles } from "@/server/services/article.service";
import { listHomeCarousels } from "@/server/services/carousel.service";
import { listTiktokVideos } from "@/server/services/tiktok-video.service";
import { getSiteSettings } from "@/server/services/site-settings.service";

// Stock, prices and featured flags come from the live backend — this page
// must never be frozen into a static HTML file at build time.
export const dynamic = "force-dynamic";

// Title, description and the share image come from the root layout; the home page only
// needs its own canonical (the layout deliberately sets none, see the comment there).
export const metadata: Metadata = { alternates: { canonical: "/" } };

const FEATURED_ARTICLES_LIMIT = 4;

/**
 * A Server Component. It reads the data layer *directly* rather than fetching
 * its own `/api/products` route — a server calling its own HTTP endpoint is a
 * pointless round trip through the network stack. The route handler exists for
 * the browser; the service exists for both.
 */
export default async function HomePage() {
  // Independent reads run concurrently instead of serialising into a waterfall.
  const [t, articleListing, carousels, tiktokVideos, siteSettings] = await Promise.all([
    getDictionary(),
    listArticles({ limit: FEATURED_ARTICLES_LIMIT }),
    listHomeCarousels(),
    listTiktokVideos(),
    getSiteSettings(),
  ]);

  return (
    <>
      <Hero />
      <TrustBar t={t} />
      {carousels.map((carousel) => (
        <ProductCarousel key={carousel.id} carousel={carousel} />
      ))}
      <CustomPcSection t={t} />
      <BlogSection articles={articleListing.articles} t={t} />
      <TikTokSection
        t={t}
        videos={tiktokVideos}
        profileUrl={
          siteSettings.socialLinks.find(
            (social) => /tiktok/i.test(social.name) || /tiktok\.com/i.test(social.url),
          )?.url
        }
      />
    </>
  );
}
