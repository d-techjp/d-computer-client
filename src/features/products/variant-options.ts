import { isVariantInStock, type Product, type ProductVariant } from "./types";

export type OptionChoice = {
  valueId: string;
  label: string;
  /** The variant the shopper lands on by picking this value. */
  target: ProductVariant;
};

export type OptionSection = { optionId: string; name: string; choices: OptionChoice[] };

/**
 * Turns the variant list into one section per option (GPU, RAM, SSD…), so a PC
 * with 8 × 2 × 2 variants asks three short questions instead of listing 32
 * combinations.
 *
 * `unlisted` holds the variants those sections cannot reach: created before the
 * options existed, or missing a value for one of them. They still need a tile of
 * their own, otherwise they could never be selected.
 */
export function buildOptionSections(
  product: Pick<Product, "options" | "variants">,
  selected: ProductVariant | null,
): { sections: OptionSection[]; unlisted: ProductVariant[] } {
  const options = product.options
    .filter((option) =>
      product.variants.some((variant) => valueIdOf(variant, option.id) !== undefined),
    )
    .sort(byPosition);
  if (options.length === 0) return { sections: [], unlisted: product.variants };

  const reachable = new Map<string, ProductVariant>();
  for (const variant of product.variants) {
    const valueIds = options.map((option) => valueIdOf(variant, option.id));
    const key = valueIds.join("|");
    if (!valueIds.includes(undefined) && !reachable.has(key)) reachable.set(key, variant);
  }
  const listed = [...reachable.values()];

  const sections = options.map((option) => ({
    optionId: option.id,
    name: option.name,
    choices: [...option.values].sort(byPosition).flatMap((value) => {
      const target = closestVariant(listed, option.id, value.id, selected);
      return target ? [{ valueId: value.id, label: value.value, target }] : [];
    }),
  }));

  return {
    sections: sections.filter((section) => section.choices.length > 0),
    unlisted: product.variants.filter((variant) => !listed.includes(variant)),
  };
}

export function valueIdOf(variant: ProductVariant | null, optionId: string): string | undefined {
  return variant?.optionValues.find((value) => value.optionId === optionId)?.id;
}

/**
 * Changing one option keeps the others whenever that combination exists. When it
 * does not, the variant sharing the most values wins, in-stock ones first, so a
 * click always leads somewhere.
 */
function closestVariant(
  variants: ProductVariant[],
  optionId: string,
  valueId: string,
  selected: ProductVariant | null,
): ProductVariant | null {
  const kept = (selected?.optionValues ?? []).filter((value) => value.optionId !== optionId);
  const score = (variant: ProductVariant) =>
    (variant.isActive ? 1000 : 0) +
    kept.filter((value) => valueIdOf(variant, value.optionId) === value.id).length * 10 +
    (isVariantInStock(variant) ? 1 : 0);

  return variants
    .filter((variant) => valueIdOf(variant, optionId) === valueId)
    .reduce<ProductVariant | null>(
      (best, variant) => (!best || score(variant) > score(best) ? variant : best),
      null,
    );
}

function byPosition(left: { position: number }, right: { position: number }): number {
  return left.position - right.position;
}
