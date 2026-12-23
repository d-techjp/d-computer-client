import { absoluteUrl } from "@/lib/site-url";

import { defaultVariant, isInStock, productGalleryImages, productImage, type Product } from "../types";

const SCHEMA = "https://schema.org";

export type BreadcrumbItem = { name: string; path: string };

export function breadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": SCHEMA,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/**
 * schema.org `Product` for a product page. Prices are JPY, tax included, exactly as shown.
 *
 * A price-on-request product gets no `offers` at all: it has no public price, and an offer
 * without one is invalid markup.
 */
export function productJsonLd(product: Product) {
  const url = absoluteUrl(`/products/${product.slug}`);
  const images = productGalleryImages(product);

  return {
    "@context": SCHEMA,
    "@type": "Product",
    name: product.name,
    url,
    image: (images.length > 0 ? images : [productImage(product)]).map(absoluteUrl),
    ...(product.shortDescription ? { description: product.shortDescription } : {}),
    ...(defaultVariant(product)?.sku ? { sku: defaultVariant(product)?.sku } : {}),
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand.name } } : {}),
    ...(product.category ? { category: product.category.name } : {}),
    ...(offers(product, url) ? { offers: offers(product, url) } : {}),
  };
}

function offers(product: Product, url: string) {
  if (product.isPriceOnRequest || product.minPrice === null) return null;

  const shared = {
    priceCurrency: "JPY",
    availability: `${SCHEMA}/${isInStock(product) ? "InStock" : "OutOfStock"}`,
    itemCondition: `${SCHEMA}/${product.condition === "used" ? "UsedCondition" : "NewCondition"}`,
    url,
  };
  const highPrice = product.maxPrice ?? product.minPrice;

  // Variants at different prices: a range, not one price the customer may not actually pay.
  return highPrice > product.minPrice
    ? {
        "@type": "AggregateOffer",
        lowPrice: product.minPrice,
        highPrice,
        offerCount: Math.max(product.variants.length, 1),
        ...shared,
      }
    : { "@type": "Offer", price: product.minPrice, ...shared };
}
