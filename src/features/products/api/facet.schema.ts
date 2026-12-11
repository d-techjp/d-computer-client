import { z } from "zod";

/**
 * `GET /products/facets`: the refinement groups for the current listing, each
 * option carrying how many products it would show. A group's counts ignore
 * that group's own selection, so ticking one brand does not zero the others.
 */
const facetOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  count: z.number(),
  selected: z.boolean(),
});

export const productFacetsSchema = z.object({
  total: z.number(),
  brands: z.array(facetOptionSchema.extend({ slug: z.string() })),
  attributes: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      name: z.string(),
      values: z.array(facetOptionSchema),
    }),
  ),
  priceRanges: z.array(
    z.object({
      key: z.string(),
      min: z.number(),
      max: z.number().nullable(),
      count: z.number(),
      selected: z.boolean(),
    }),
  ),
});

export type ProductFacets = z.infer<typeof productFacetsSchema>;

/** What the sidebar renders when the facets could not be loaded: no groups. */
export const EMPTY_FACETS: ProductFacets = {
  total: 0,
  brands: [],
  attributes: [],
  priceRanges: [],
};
