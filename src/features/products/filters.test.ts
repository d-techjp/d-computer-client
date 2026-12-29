import { describe, expect, it } from "vitest";

import {
  activeFilterCount,
  activeFilterEntries,
  categoryHref,
  clearFilters,
  EMPTY_QUERY,
  parsePriceRange,
  parseProductQuery,
  setCategory,
  setInStock,
  sortParams,
  toggleBrand,
  togglePriceRange,
  toggleValue,
  toQueryString,
  withPage,
  withSort,
  type ProductQuery,
} from "./filters";

const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";

const FULL: ProductQuery = {
  q: "ssd",
  category: "laptop",
  brands: ["asus", "dell"],
  values: [UUID_A, UUID_B],
  priceRanges: ["0-50000", "100000-"],
  inStock: true,
  sort: "price-asc",
  page: 3,
};

describe("parsePriceRange", () => {
  it("reads a closed range and an open-ended one", () => {
    expect(parsePriceRange("50000-100000")).toEqual({ min: 50000, max: 100000 });
    expect(parsePriceRange("100000-")).toEqual({ min: 100000, max: null });
  });

  it.each(["", "abc", "-5000", "5000", "100-50", "100-100", "1.5-3", "1-2-3", "1234567890-"])(
    "rejects %j",
    (key) => {
      expect(parsePriceRange(key)).toBeNull();
    },
  );
});

describe("parseProductQuery", () => {
  it("returns the empty query for no params", () => {
    expect(parseProductQuery({})).toEqual(EMPTY_QUERY);
  });

  it("reads every filter from the URL", () => {
    expect(
      parseProductQuery({
        q: " ssd ",
        category: "laptop",
        brand: "asus,dell",
        attr: `${UUID_A},${UUID_B}`,
        price: "0-50000,100000-",
        inStock: "1",
        sort: "price-asc",
        page: "3",
      }),
    ).toEqual(FULL);
  });

  it("drops malformed values instead of failing", () => {
    const query = parseProductQuery({
      attr: `${UUID_A},not-a-uuid,'; DROP TABLE`,
      price: "0-50000,cheap,9-1",
      sort: "random",
      page: "-2",
      inStock: "true",
    });

    expect(query).toMatchObject({
      values: [UUID_A],
      priceRanges: ["0-50000"],
      sort: "featured",
      page: 1,
      inStock: false,
    });
  });

  it.each(["0", "1.5", "abc", ""])("falls back to page 1 for page=%j", (page) => {
    expect(parseProductQuery({ page }).page).toBe(1);
  });

  it("de-duplicates list values and ignores empty entries", () => {
    expect(parseProductQuery({ brand: "asus, asus,,dell," }).brands).toEqual(["asus", "dell"]);
  });

  it("caps a list at 30 values and the search term at 100 characters", () => {
    const brands = Array.from({ length: 45 }, (_, index) => `brand-${index}`).join(",");

    expect(parseProductQuery({ brand: brands }).brands).toHaveLength(30);
    expect(parseProductQuery({ q: "x".repeat(250) }).q).toHaveLength(100);
  });

  it("uses the first value when a param is repeated", () => {
    expect(parseProductQuery({ category: ["laptop", "desktop"] }).category).toBe("laptop");
  });
});

describe("toQueryString", () => {
  it("is empty for the empty query, so /products stays a clean URL", () => {
    expect(toQueryString(EMPTY_QUERY)).toBe("");
  });

  it("leaves out the default sort and page 1", () => {
    expect(toQueryString({ ...EMPTY_QUERY, category: "laptop" })).toBe("?category=laptop");
  });

  it("round-trips through the URL", () => {
    const params = Object.fromEntries(new URLSearchParams(toQueryString(FULL)));

    expect(parseProductQuery(params)).toEqual(FULL);
  });

  it("builds category links the listing page can parse", () => {
    expect(categoryHref("gaming-pc")).toBe("/products?category=gaming-pc");
    expect(parseProductQuery({ category: "gaming-pc" }).category).toBe("gaming-pc");
  });
});

describe("changing filters", () => {
  it("every filter change goes back to page 1", () => {
    const changes = [
      setCategory(FULL, "desktop"),
      toggleBrand(FULL, "hp"),
      toggleValue(FULL, UUID_A),
      togglePriceRange(FULL, "50000-100000"),
      setInStock(FULL, false),
      withSort(FULL, "name"),
    ];

    expect(changes.map((query) => query.page)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("changing category drops attribute values, which belong to the old category", () => {
    expect(setCategory(FULL, "desktop")).toMatchObject({
      category: "desktop",
      values: [],
      brands: FULL.brands,
      priceRanges: FULL.priceRanges,
    });
  });

  it("selecting the current category again clears it", () => {
    expect(setCategory(FULL, "laptop").category).toBe("");
  });

  it("toggles a value in and out of its group", () => {
    expect(toggleBrand(FULL, "hp").brands).toEqual(["asus", "dell", "hp"]);
    expect(toggleBrand(FULL, "asus").brands).toEqual(["dell"]);
    expect(togglePriceRange(FULL, "100000-").priceRanges).toEqual(["0-50000"]);
  });

  it("clearing filters keeps the search term and the sort", () => {
    expect(clearFilters(FULL)).toEqual({ ...EMPTY_QUERY, q: "ssd", sort: "price-asc" });
  });

  it("paging keeps every filter", () => {
    expect(withPage(FULL, 7)).toEqual({ ...FULL, page: 7 });
  });

  it("does not mutate the query it was given", () => {
    const before = structuredClone(FULL);

    toggleBrand(FULL, "hp");
    setCategory(FULL, "desktop");

    expect(FULL).toEqual(before);
  });
});

describe("active filters", () => {
  it("lists each selection once; search, sort and page are not filters", () => {
    expect(activeFilterEntries(FULL)).toEqual([
      { key: "category", value: "laptop" },
      { key: "brand", value: "asus" },
      { key: "brand", value: "dell" },
      { key: "attr", value: UUID_A },
      { key: "attr", value: UUID_B },
      { key: "price", value: "0-50000" },
      { key: "price", value: "100000-" },
      { key: "inStock", value: "1" },
    ]);
    expect(activeFilterCount(FULL)).toBe(8);
    expect(activeFilterCount({ ...EMPTY_QUERY, q: "ssd", sort: "name", page: 4 })).toBe(0);
  });
});

describe("sortParams", () => {
  it("maps each UI sort to the backend's sortBy / sortOrder", () => {
    expect(sortParams("featured")).toEqual({ sortBy: "createdAt", sortOrder: "DESC" });
    expect(sortParams("price-asc")).toEqual({ sortBy: "minPrice", sortOrder: "ASC" });
    expect(sortParams("price-desc")).toEqual({ sortBy: "minPrice", sortOrder: "DESC" });
    expect(sortParams("name")).toEqual({ sortBy: "name", sortOrder: "ASC" });
  });
});
