import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { JsonLd } from "@/components/seo/json-ld";
import { categoryHref } from "@/features/products/filters";
import { ProductDetail } from "@/features/products/components/product-detail";
import { shopPhones } from "@/features/layout/lib/shop-phones";
import { findFacebookLink } from "@/features/layout/lib/social-links";
import { breadcrumbJsonLd, productJsonLd } from "@/features/products/lib/product-json-ld";
import { specRows } from "@/features/products/types";
import { getDictionary } from "@/i18n/get-dictionary";
import { getProduct, getProductDescription } from "@/server/services/product.service";
import { getSiteSettings } from "@/server/services/site-settings.service";

type PageProps = { params: Promise<{ slug: string }> };

/**
 * Stock and price change server-side, so this renders dynamically per
 * request rather than being prebuilt at `next build` time — unlike the old
 * mock catalogue, there is no fixed set of slugs to enumerate up front.
 */
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  const product = await getProduct(slug);
  if (!product) return {};

  const description = product.shortDescription ?? product.description ?? undefined;

  return {
    title: product.name,
    description,
    alternates: { canonical: `/products/${slug}` },
    openGraph: {
      title: product.name,
      description,
      // No thumbnail: fall back to the site-wide share image rather than a 4.7 MB placeholder.
      images: [{ url: product.thumbnail ?? "/opengraph-image.png" }],
      type: "website",
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;

  const [t, product, siteSettings] = await Promise.all([
    getDictionary(),
    getProduct(slug),
    getSiteSettings(),
  ]);

  // Renders the nearest not-found.tsx instead of crashing on `product.name`.
  if (!product) notFound();

  // Sequential rather than concurrent: the description endpoint is keyed by
  // product id, which only exists once the slug lookup above has resolved.
  const description = await getProductDescription(product.id);

  const specs = specRows(product);

  return (
    <div className="bg-white">
      <JsonLd data={productJsonLd(product)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: t.navItems[0], path: "/" },
          { name: t.listTitle, path: "/products" },
          ...(product.category
            ? [{ name: product.category.name, path: categoryHref(product.category.slug) }]
            : []),
          { name: product.name, path: `/products/${product.slug}` },
        ])}
      />
      <div className="shell py-8 md:py-10">
        <Link
          href={`/products`}
          className="mb-6 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-ink-muted transition-colors hover:text-accent"
        >
          ← {t.detailBack}
        </Link>

        <ProductDetail
          product={product}
          specs={specs}
          specLabels={{
            title: t.detailSpecs,
            showAll: t.specShowAll,
            showLess: t.specShowLess,
          }}
          badges={t.sideBadges.map((badge) => badge.title)}
          phones={shopPhones(siteSettings)}
          facebook={findFacebookLink(siteSettings.socialLinks)}
        />

        {description ? (
          <section className="mt-12 border-t border-line-soft pt-8 md:mt-16 md:pt-10">
            <h2 className="mb-5 border-l-[5px] border-accent pl-3.5 text-[20px] font-black md:text-[24px]">
              {t.detailDescription}
            </h2>
            {/* Capped for readability: body copy running the full 1400px shell
                is a wall of text no one finishes. Same rich-text styling the
                article body uses — both come out of the same admin editor. */}
            <div
              className="rich-text max-w-[860px] text-[14.5px] leading-[1.9] text-ink-body"
              dangerouslySetInnerHTML={{ __html: description }}
            />
          </section>
        ) : null}
      </div>
    </div>
  );
}
