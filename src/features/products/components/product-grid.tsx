import type { Dictionary } from "@/i18n/get-dictionary";

import type { Product } from "../types";
import { ProductCard } from "./product-card";

/** Shared by the server-rendered first page and the batches appended on scroll. */
export const PRODUCT_GRID_CLASS =
  "grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4 lg:grid-cols-4";

/** Category and brand pills on a listing card. */
export function productCardChips(product: Product): string[] {
  return [product.category?.name, product.brand?.name].filter((value): value is string =>
    Boolean(value),
  );
}

/**
 * The server-rendered cards of the first page, without a grid of their own:
 * `<InfiniteProductGrid>` places them in the same grid as the batches it
 * appends, so the list stays one continuous grid. Being `children` of a Client
 * Component, they still render on the server.
 */
export function ProductGridItems({
  products,
  t,
}: {
  products: Product[];
  t: Dictionary;
}) {
  return products.map((product, index) => (
    <ProductCard
      key={product.slug}
      product={product}
      t={t}
      priority={index < 3}
      chips={productCardChips(product)}
    />
  ));
}
