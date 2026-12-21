export type ProductStatus = "draft" | "active" | "out_of_stock" | "archived";
export type ProductType = "standard" | "bundle" | "service";
export type BundleInventoryPolicy = "derived_from_components" | "own_stock";

export type CategoryRef = { id: string; name: string; slug: string };
export type BrandRef = { id: string; name: string; slug: string };
export type ProductOptionValue = {
  id: string;
  optionId: string;
  value: string;
  position: number;
  option?: {
    id: string;
    name: string;
    position: number;
  };
};

export type ProductOption = {
  id: string;
  name: string;
  position: number;
  values: {
    id: string;
    optionId: string;
    value: string;
    position: number;
  }[];
};

export type ProductVariant = {
  id: string;
  productId: string;
  name: string;
  sku: string;
  barcode: string | null;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  lowStockThreshold: number;
  weightGrams: number | null;
  thumbnail: string | null;
  images: string[];
  position: number;
  isDefault: boolean;
  isActive: boolean;
  trackInventory: boolean;
  bundleInventoryPolicy: BundleInventoryPolicy | null;
  soldCount: number;
  optionValues: ProductOptionValue[];
};

export type ProductBundleItem = {
  id: string;
  bundleVariantId: string;
  componentVariantId: string;
  quantity: number;
  position: number;
  isOptional: boolean;
  componentVariant?: ProductVariant & {
    product?: {
      id: string;
      name: string;
      slug: string;
      thumbnail: string | null;
    };
  };
};

export type ProductSpecification = {
  name: string;
  value: string;
  position: number;
};

/**
 * The shape a component consumes, mirroring the real backend's product
 * entity: one price, an optional `compareAtPrice` for a strike-through instead
 * of a standing discount percentage, and ordered display-only `specifications`
 * instead of typed facet attributes.
 */
export type Product = {
  id: string;
  slug: string;
  name: string;
  productType: ProductType;
  shortDescription: string | null;
  description: string | null;
  thumbnail: string | null;
  images: string[];
  hasVariants: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  totalStock: number;
  status: ProductStatus;
  isFeatured: boolean;
  /** Second-hand stock carries a 中古 badge; `new` shows nothing extra. */
  condition: "new" | "used";
  /**
   * 取り寄せ品 — used by the shop to mean "price by negotiation": the storefront shows that label in place
   * of the price, and the item cannot be added to the cart — the customer
   * contacts the shop instead.
   */
  isPriceOnRequest: boolean;
  /** "Back in about min–max months". Either end may be missing; both null = no estimate. */
  restockLeadMinMonths: number | null;
  restockLeadMaxMonths: number | null;
  viewCount: number;
  soldCount: number;
  specifications: ProductSpecification[] | null;
  category: CategoryRef | null;
  brand: BrandRef | null;
  variants: ProductVariant[];
  options: ProductOption[];
  galleryImages: string[];
};

export type SpecRow = { label: string; value: string };

const FALLBACK_IMAGE = "/images/pc1.png";

export function productImage(product: Pick<Product, "thumbnail">): string {
  return product.thumbnail ?? FALLBACK_IMAGE;
}

export function productGalleryImages(
  product: Pick<Product, "thumbnail" | "images" | "galleryImages">,
): string[] {
  return uniqueImages([product.thumbnail, ...product.images, ...product.galleryImages]);
}

export function variantImages(
  product: Pick<Product, "thumbnail" | "images" | "galleryImages">,
  variant: Pick<ProductVariant, "thumbnail" | "images"> | null | undefined,
): string[] {
  const preferred = uniqueImages([variant?.thumbnail, ...(variant?.images ?? [])]);
  return preferred.length > 0 ? preferred : productGalleryImages(product);
}

export function defaultVariant(product: Pick<Product, "variants">): ProductVariant | null {
  return product.variants.find((variant) => variant.isDefault) ?? product.variants[0] ?? null;
}

/**
 * The variant name plus any option value it does not already mention. Admins
 * usually name a variant after its options ("RTX 5070"), so listing both would
 * say the same thing twice; a name that omits one still gets it appended.
 */
export function variantLabel(variant: Pick<ProductVariant, "name" | "optionValues">): string {
  const name = spacedWords(variant.name);
  const missing = variant.optionValues
    .map((option) => option.value)
    .filter((value) => !name.includes(spacedWords(value)));
  return [variant.name, ...missing].join(" / ");
}

export function displayPrice(product: Pick<Product, "minPrice" | "variants">): number {
  const variant = defaultVariant(product);
  return variant?.price ?? product.minPrice ?? 0;
}

export function displayCompareAtPrice(product: Pick<Product, "variants">): number | null {
  return defaultVariant(product)?.compareAtPrice ?? null;
}

export function isVariantInStock(
  variant: Pick<ProductVariant, "isActive" | "trackInventory" | "stock"> | null | undefined,
): boolean {
  if (!variant?.isActive) return false;
  return !variant.trackInventory || variant.stock > 0;
}

export function isInStock(product: Pick<Product, "status" | "totalStock" | "variants">): boolean {
  const variant = defaultVariant(product);
  return (
    product.status === "active" &&
    (variant ? isVariantInStock(variant) : product.totalStock > 0)
  );
}

/**
 * The restock estimate as a month range, or `null` when the admin entered
 * nothing. One filled end, or two equal ends, collapse to a single figure so
 * the label never reads "約3〜3ヶ月".
 */
export function restockLead(
  product: Pick<Product, "restockLeadMinMonths" | "restockLeadMaxMonths">,
): { min: number; max: number } | null {
  const { restockLeadMinMonths: min, restockLeadMaxMonths: max } = product;
  if (min === null && max === null) return null;
  return { min: min ?? (max as number), max: max ?? (min as number) };
}

/** `templates` come from the dictionary: `{min}`/`{max}` for a range, `{months}` for one figure. */
export function restockLeadText(
  product: Pick<Product, "restockLeadMinMonths" | "restockLeadMaxMonths">,
  templates: { range: string; single: string },
): string | null {
  const lead = restockLead(product);
  if (!lead) return null;
  return lead.min === lead.max
    ? templates.single.replace("{months}", String(lead.max))
    : templates.range.replace("{min}", String(lead.min)).replace("{max}", String(lead.max));
}

/** `0` when there is nothing to strike through, or the compare price is not actually higher. */
export function discountPercent(product: Pick<Product, "minPrice" | "variants">): number {
  const price = displayPrice(product);
  const compareAtPrice = displayCompareAtPrice(product);
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round((1 - price / compareAtPrice) * 100);
}

export function variantDiscountPercent(
  variant: Pick<ProductVariant, "price" | "compareAtPrice">,
): number {
  if (!variant.compareAtPrice || variant.compareAtPrice <= variant.price) return 0;
  return Math.round((1 - variant.price / variant.compareAtPrice) * 100);
}

export function specRows(product: Pick<Product, "specifications">): SpecRow[] {
  if (!product.specifications) return [];
  return [...product.specifications]
    .sort((left, right) => left.position - right.position)
    .map((spec) => ({ label: spec.name, value: spec.value }));
}

/** Padded with spaces so `includes` matches whole words: "8GB" is not part of "128GB". */
function spacedWords(text: string): string {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{N}.]+/gu, " ").trim()} `;
}

function uniqueImages(values: (string | null | undefined)[]): string[] {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))));
}
