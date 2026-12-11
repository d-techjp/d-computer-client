"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, PhoneIcon } from "@/components/ui/icons";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { BADGE_ICONS } from "@/config/glyphs";
import { useAddToCartFeedback } from "@/features/cart/hooks/use-add-to-cart-feedback";
import { flyToCart } from "@/features/cart/lib/fly-to-cart";
import { useCartActions, useCartBusy } from "@/features/cart/store/cart.store";
import type { SocialLink } from "@/features/layout/api/site-settings.schema";
import type { ShopPhone } from "@/features/layout/lib/shop-phones";
import { useI18n } from "@/i18n/i18n-provider";
import { formatPrice } from "@/lib/format/currency";
import { cn } from "@/lib/utils/cn";

import { getBundleItems } from "../api/product.repository";
import {
  defaultVariant,
  isVariantInStock,
  productGalleryImages,
  productImage,
  restockLeadText,
  variantDiscountPercent,
  variantImages,
  type Product,
  type ProductBundleItem,
  type ProductVariant,
  type SpecRow,
} from "../types";
import { ProductBadge } from "./product-badge";
import { SpecTable } from "./spec-table";

type ProductDetailProps = {
  product: Product;
  specs: SpecRow[];
  specLabels: {
    title: string;
    showAll: string;
    showLess: string;
  };
  badges: string[];
  /** Shop numbers for the contact block of 取り寄せ品 and sold-out products. */
  phones: ShopPhone[];
  /** Second contact channel under the call button, when the shop has a Facebook page. */
  facebook?: SocialLink;
};

export function ProductDetail({
  product,
  specs,
  specLabels,
  badges,
  phones,
  facebook,
}: ProductDetailProps) {
  const { t } = useI18n();
  const initialVariant = defaultVariant(product);
  const [selectedVariantId, setSelectedVariantId] = useState(initialVariant?.id ?? "");
  const selectedVariant = useMemo(
    () => product.variants.find((variant) => variant.id === selectedVariantId) ?? initialVariant,
    [initialVariant, product.variants, selectedVariantId],
  );
  const images = useMemo(() => {
    const selectedImages = variantImages(product, selectedVariant);
    return selectedImages.length > 0 ? selectedImages : [productImage(product)];
  }, [product, selectedVariant]);
  const allImages = useMemo(() => {
    const gallery = productGalleryImages(product);
    return gallery.length > 0 ? gallery : [productImage(product)];
  }, [product]);
  const displayedImages = useMemo(
    () => uniqueImages([...images, ...allImages]),
    [allImages, images],
  );
  const [selectedImageOverride, setSelectedImageOverride] = useState<{
    variantId: string;
    image: string;
  } | null>(null);
  const overrideImage =
    selectedImageOverride && selectedImageOverride.variantId === selectedVariant?.id
      ? selectedImageOverride.image
      : null;
  const selectedImage =
    overrideImage && displayedImages.includes(overrideImage) ? overrideImage : images[0];
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const imageScrollerRef = useRef<HTMLDivElement>(null);
  const imageScrollTimeout = useRef<number | null>(null);
  const { addVariant } = useCartActions();
  const cartBusy = useCartBusy();
  const runAdd = useAddToCartFeedback();

  const onRequest = product.isPriceOnRequest;
  const discount = selectedVariant && !onRequest ? variantDiscountPercent(selectedVariant) : 0;
  const leadText = restockLeadText(product, {
    range: t.restockLeadRangeLong,
    single: t.restockLeadSingleLong,
  });
  const notForSale = Boolean(selectedVariant && !selectedVariant.isActive);
  const outOfStock = product.status !== "active" || !notForSale && !isVariantInStock(selectedVariant);
  const purchaseDisabled = notForSale || outOfStock || !selectedVariant;
  const showVariantPicker = product.hasVariants || product.variants.length > 1;

  const handleAdd = async () => {
    if (!selectedVariant) return;
    flyToCart(imageScrollerRef.current, { image: selectedImage, variantId: selectedVariant.id });
    await runAdd(product.name, selectedVariant.id, () =>
      addVariant(product, selectedVariant, quantity),
    );
  };
  const selectImage = (image: string) => {
    setSelectedImageOverride({ variantId: selectedVariant?.id ?? "", image });
  };
  const selectImageByOffset = (offset: -1 | 1) => {
    const currentIndex = Math.max(0, displayedImages.indexOf(selectedImage));
    const nextIndex = (currentIndex + offset + displayedImages.length) % displayedImages.length;
    selectImage(displayedImages[nextIndex]);
  };

  useEffect(() => {
    const scroller = imageScrollerRef.current;
    const index = displayedImages.indexOf(selectedImage);
    if (!scroller || index < 0 || scroller.clientWidth === 0) return;

    const targetLeft = index * scroller.clientWidth;
    if (Math.abs(scroller.scrollLeft - targetLeft) > 1) {
      scroller.scrollTo({ left: targetLeft, behavior: "smooth" });
    }
  }, [displayedImages, selectedImage]);

  useEffect(() => {
    return () => {
      if (imageScrollTimeout.current !== null) {
        window.clearTimeout(imageScrollTimeout.current);
      }
    };
  }, []);

  const handleImageScroll = () => {
    if (imageScrollTimeout.current !== null) {
      window.clearTimeout(imageScrollTimeout.current);
    }

    imageScrollTimeout.current = window.setTimeout(() => {
      const scroller = imageScrollerRef.current;
      if (!scroller || scroller.clientWidth === 0) return;

      const index = Math.round(scroller.scrollLeft / scroller.clientWidth);
      const image = displayedImages[index];
      if (image && image !== selectedImage) selectImage(image);
    }, 80);
  };

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(380px,0.95fr)] lg:gap-14">
        <section aria-label={t.detailSelectedImage}>
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-white">
            {/* Sale state and condition sit side by side: a used item can also be
                sold out or 取り寄せ品, and the customer needs to see both. */}
            <div className="absolute top-3.5 left-3.5 z-10 flex items-center gap-1.5">
              {product.condition === "used" ? (
                <ProductBadge tone="used" size="md">
                  {t.badgeUsed}
                </ProductBadge>
              ) : null}
              {notForSale ? (
                <ProductBadge size="md">{t.badgeNotForSale}</ProductBadge>
              ) : onRequest ? (
                <ProductBadge size="md">{t.badgeOnRequest}</ProductBadge>
              ) : outOfStock ? (
                <ProductBadge size="md">{t.badgeOutOfStock}</ProductBadge>
              ) : product.isFeatured ? (
                <ProductBadge tone="featured" size="md">
                  {t.badgeFeatured}
                </ProductBadge>
              ) : null}
            </div>

            <div
              ref={imageScrollerRef}
              onScroll={handleImageScroll}
              className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {displayedImages.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  onClick={() => setPreviewImage(image)}
                  aria-label={t.detailOpenImage}
                  className="relative h-full w-full flex-none snap-center cursor-zoom-in"
                >
                  <Image
                    src={image}
                    alt={`${product.name} ${index + 1}`}
                    fill
                    priority={index === 0}
                    sizes="(max-width: 1024px) 100vw, 660px"
                    className="object-contain p-4"
                  />
                </button>
              ))}
            </div>
            {displayedImages.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => selectImageByOffset(-1)}
                  aria-label={t.detailPrevImage}
                  className="absolute top-1/2 left-3 z-20 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-ink-body shadow-pop transition-colors hover:text-accent md:size-10"
                >
                  <ChevronLeftIcon />
                </button>
                <button
                  type="button"
                  onClick={() => selectImageByOffset(1)}
                  aria-label={t.detailNextImage}
                  className="absolute top-1/2 right-3 z-20 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-ink-body shadow-pop transition-colors hover:text-accent md:size-10"
                >
                  <ChevronRightIcon />
                </button>
              </>
            ) : null}
          </div>

          <ImageStrip
            images={displayedImages}
            selectedImage={selectedImage}
            productName={product.name}
              onSelect={(image) => selectImage(image)}
          />
        </section>

        <section>
          <h1 className="mb-3 text-[26px] leading-[1.25] font-black md:text-[32px]">
            {product.name}
          </h1>

          {selectedVariant ? (
            <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
              {onRequest ? (
                <span className="text-[22px] font-black text-ink-strong md:text-[26px]">
                  {t.badgeOnRequest}
                </span>
              ) : (
                <span className="text-[22px] font-black text-accent tabular-nums md:text-[26px]">
                  {formatPrice(selectedVariant.price)}
                </span>
              )}
              {discount > 0 && selectedVariant.compareAtPrice ? (
                <>
                  <span className="text-[15px] font-semibold text-ink-faint line-through tabular-nums">
                    {formatPrice(selectedVariant.compareAtPrice)}
                  </span>
                  <span className="rounded-md bg-accent/12 px-2.5 py-1 text-xs font-extrabold text-accent">
                    -{discount}%
                  </span>
                </>
              ) : null}
            </div>
          ) : null}

          {/* Its own line, independent of the price line above: the price (or
              取り寄せ品) answers "how much", this answers "how long" — and only
              while the item is sold out. Both appear together when a product is
              both unpriced and sold out. */}
          {selectedVariant && leadText && outOfStock && !notForSale ? (
            <p className="-mt-2 mb-5 flex items-start gap-2 rounded-lg bg-mist px-3.5 py-2.5 text-[13px] leading-relaxed font-semibold text-ink-body">
              <span className="mt-[0.45em] size-1.5 flex-none rounded-full bg-accent" aria-hidden />
              {leadText}
            </p>
          ) : null}

          <VariantMeta variant={selectedVariant} />

          {product.shortDescription ?? product.description ? (
            <p className="mb-6 text-[14.5px] leading-[1.75] text-ink-muted">
              {product.shortDescription ?? product.description}
            </p>
          ) : null}

          {showVariantPicker ? (
            <VariantPicker
              product={product}
              selectedVariant={selectedVariant}
              hidePrices={product.isPriceOnRequest}
              onSelect={(variantId) => {
                setSelectedVariantId(variantId);
              }}
            />
          ) : null}

          {product.productType === "bundle" && selectedVariant ? (
            <BundlePanel variant={selectedVariant} />
          ) : null}

          {/* No add-to-cart at all when it cannot be bought online — 取り寄せ品 or
              sold out: the contact block below takes its place instead of a
              disabled button. A variant switched off for sale keeps the
              disabled button, which says so. */}
          {onRequest || (outOfStock && !notForSale) ? null : (
            <div className="mb-6 flex items-center gap-4">
              <QuantityStepper
                value={quantity}
                onIncrement={() => setQuantity((value) => value + 1)}
                onDecrement={() => setQuantity((value) => Math.max(1, value - 1))}
                max={99}
                disabled={cartBusy}
                labels={{ increase: t.cartIncrease, decrease: t.cartDecrease }}
              />
              <Button
                onClick={() => void handleAdd()}
                disabled={purchaseDisabled || cartBusy}
                className="flex-1"
              >
                {notForSale ? t.badgeNotForSale : outOfStock ? t.badgeOutOfStock : t.detailAddToCart}
              </Button>
            </div>
          )}

          {(onRequest || (outOfStock && !notForSale)) && (phones.length > 0 || facebook) ? (
            <ContactBlock
              phones={phones}
              facebook={facebook}
              note={onRequest ? t.onRequestNote : t.restockContactNote}
              primary={onRequest}
            />
          ) : null}

          {specs.length > 0 ? <SpecTable rows={specs} labels={specLabels} /> : null}

          <ul className="flex flex-col gap-2.5">
            {badges.map((badge, index) => {
              const Icon = BADGE_ICONS[index];

              return (
                <li key={badge} className="flex items-center gap-2.5 text-[12.5px] text-ink-muted">
                  {Icon ? (
                    <span className="text-accent" aria-hidden>
                      <Icon width={15} height={15} />
                    </span>
                  ) : null}
                  {badge}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {previewImage ? (
        <ImagePreview
          image={previewImage}
          productName={product.name}
          onClose={() => setPreviewImage(null)}
        />
      ) : null}
    </>
  );
}

function ImageStrip({
  images,
  selectedImage,
  productName,
  onSelect,
}: {
  images: string[];
  selectedImage: string;
  productName: string;
  onSelect: (image: string) => void;
}) {
  const { t } = useI18n();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState(false);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const updateCanScroll = () => {
      setCanScroll(scroller.scrollWidth > scroller.clientWidth + 1);
    };
    const frame = window.requestAnimationFrame(updateCanScroll);
    const observer = new ResizeObserver(updateCanScroll);
    observer.observe(scroller);
    window.addEventListener("resize", updateCanScroll);

    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", updateCanScroll);
    };
  }, [images]);

  if (images.length <= 1) return null;

  const scrollByPage = (direction: -1 | 1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({
      left: direction * Math.max(120, scroller.clientWidth * 0.8),
      behavior: "smooth",
    });
  };

  return (
    <div className="mt-3 flex items-center gap-2">
      {canScroll ? (
        <button
          type="button"
          onClick={() => scrollByPage(-1)}
          aria-label={t.detailPrevImage}
          className="flex size-9 flex-none cursor-pointer items-center justify-center rounded-full border border-line-soft bg-white text-ink-muted transition-colors hover:border-accent hover:text-accent"
        >
          <ChevronLeftIcon />
        </button>
      ) : null}
      <div
        ref={scrollerRef}
        className="flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((image, index) => (
          <button
            key={image}
            type="button"
            onClick={() => onSelect(image)}
            className={cn(
              "relative aspect-square size-[72px] flex-none snap-start overflow-hidden rounded-lg border bg-white transition-colors sm:size-[84px]",
              image === selectedImage
                ? "border-accent"
                : "border-line-soft hover:border-line-strong",
            )}
          >
            <Image
              src={image}
              alt={`${productName} ${index + 1}`}
              fill
              sizes="84px"
              className="object-contain p-1.5"
            />
          </button>
        ))}
      </div>
      {canScroll ? (
        <button
          type="button"
          onClick={() => scrollByPage(1)}
          aria-label={t.detailNextImage}
          className="flex size-9 flex-none cursor-pointer items-center justify-center rounded-full border border-line-soft bg-white text-ink-muted transition-colors hover:border-accent hover:text-accent"
        >
          <ChevronRightIcon />
        </button>
      ) : null}
    </div>
  );
}

function VariantMeta({ variant }: { variant: ProductVariant | null }) {
  const { t } = useI18n();
  if (!variant) return null;

  return (
    <dl className="mb-5 flex flex-wrap gap-2 text-[12.5px]">
      <div className="rounded border border-line-soft bg-mist-soft px-2.5 py-1.5">
        <dt className="sr-only">{t.detailSku}</dt>
        <dd className="font-semibold text-ink-muted">{variant.sku}</dd>
      </div>
      <div className="rounded border border-line-soft bg-mist-soft px-2.5 py-1.5">
        <dt className="sr-only">{t.detailStock}</dt>
        <dd className="font-semibold text-ink-muted">
          {variant.trackInventory ? `${t.detailStock}: ${variant.stock}` : t.detailInStock}
        </dd>
      </div>
    </dl>
  );
}

function VariantPicker({
  product,
  selectedVariant,
  onSelect,
  hidePrices,
}: {
  product: Product;
  selectedVariant: ProductVariant | null;
  onSelect: (variantId: string) => void;
  /** 取り寄せ品 ticked: no variant shows its price either. */
  hidePrices: boolean;
}) {
  const { t } = useI18n();

  return (
    <div className="mb-6">
      <h2 className="mb-2.5 text-sm font-bold">{t.detailVariant}</h2>
      <div className="grid grid-cols-2 gap-2">
        {product.variants.map((variant) => {
          const active = variant.id === selectedVariant?.id;
          const notForSale = !variant.isActive;
          const outOfStock = !notForSale && !isVariantInStock(variant);

          return (
            <button
              key={variant.id}
              type="button"
              onClick={() => onSelect(variant.id)}
              disabled={notForSale}
              aria-pressed={active}
              className={cn(
                "flex min-h-[96px] min-w-0 flex-col rounded-lg border px-2.5 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 sm:px-3",
                active ? "border-accent bg-accent/8" : "border-line-soft bg-white hover:border-accent",
              )}
            >
              <span className="line-clamp-2 min-w-0 text-[12.5px] leading-snug font-bold text-ink-body sm:text-[13px]">
                {variant.name}
              </span>
              <span className="mt-1 flex flex-wrap gap-1.5">
                {variant.optionValues.map((value) => (
                  <span
                    key={value.id}
                    className="rounded bg-mist px-1.5 py-[3px] text-[10.5px] font-semibold text-ink-muted sm:px-2 sm:text-[11px]"
                  >
                    {value.option?.name ? `${value.option.name}: ` : ""}
                    {value.value}
                  </span>
                ))}
                {notForSale ? (
                  <span className="rounded bg-ink-strong px-2 py-[3px] text-[11px] font-semibold text-white">
                    {t.badgeNotForSale}
                  </span>
                ) : outOfStock ? (
                  <span className="rounded bg-ink-strong px-2 py-[3px] text-[11px] font-semibold text-white">
                    {t.badgeOutOfStock}
                  </span>
                ) : null}
              </span>
              {hidePrices ? (
                <span className="mt-auto block pt-2 text-[12.5px] font-black text-ink-strong sm:text-[13px]">
                  {t.badgeOnRequest}
                </span>
              ) : (
                <span className="mt-auto pt-2">
                  <span className="block text-[12.5px] font-black text-accent tabular-nums sm:text-[13px]">
                    {formatPrice(variant.price)}
                  </span>
                  {variant.compareAtPrice && variant.compareAtPrice > variant.price ? (
                    <span className="block text-[11px] font-semibold text-ink-faint line-through tabular-nums">
                      {formatPrice(variant.compareAtPrice)}
                    </span>
                  ) : null}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BundlePanel({ variant }: { variant: ProductVariant }) {
  const { t } = useI18n();
  const [result, setResult] = useState<{
    variantId: string;
    items: ProductBundleItem[];
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;

    getBundleItems(variant.id)
      .then((result) => {
        if (active) setResult({ variantId: variant.id, items: result, failed: false });
      })
      .catch(() => {
        if (active) setResult({ variantId: variant.id, items: [], failed: true });
      });

    return () => {
      active = false;
    };
  }, [variant.id]);

  return (
    <section className="mb-6 rounded-xl border border-line-soft bg-mist-soft p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold">{t.detailBundleTitle}</h2>
      </div>

      {!result || result.variantId !== variant.id ? (
        <p className="text-[13px] text-ink-subtle">{t.detailBundleLoading}</p>
      ) : result.failed || result.items.length === 0 ? (
        <p className="text-[13px] text-ink-subtle">{t.detailBundleEmpty}</p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {result.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span className="relative size-12 flex-none overflow-hidden rounded-lg bg-white">
                <Image
                  src={
                    item.componentVariant?.thumbnail ??
                    item.componentVariant?.product?.thumbnail ??
                    "/images/pc1.png"
                  }
                  alt=""
                  fill
                  sizes="48px"
                  className="object-contain p-1"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-bold text-ink-body">
                  {item.componentVariant?.product?.name ?? item.componentVariant?.name}
                </span>
                <span className="block truncate text-[11.5px] text-ink-subtle">
                  {item.componentVariant?.name} · {item.componentVariant?.sku}
                </span>
              </span>
              <span className="flex-none text-[12px] font-bold text-ink-muted">
                x{item.quantity}
                {item.isOptional ? ` · ${t.detailOptionalBundleItem}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ImagePreview({
  image,
  productName,
  onClose,
}: {
  image: string;
  productName: string;
  onClose: () => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-80 flex items-center justify-center bg-ink-strong/80 p-4">
      <button type="button" className="absolute inset-0 cursor-zoom-out" onClick={onClose}>
        <span className="sr-only">{t.detailCloseImage}</span>
      </button>
      <div className="relative h-[86vh] w-full max-w-5xl">
        <Image src={image} alt={productName} fill sizes="100vw" className="object-contain" />
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t.detailCloseImage}
        className="absolute top-4 right-4 flex size-10 cursor-pointer items-center justify-center rounded-full bg-white text-ink-body shadow-pop transition-colors hover:text-accent"
      >
        <CloseIcon />
      </button>
    </div>
  );
}

function uniqueImages(images: string[]): string[] {
  return Array.from(new Set(images));
}

/**
 * How to reach the shop when the product cannot simply be put in the cart:
 * 取り寄せ品 (this is then the page's main action) or sold out (a secondary one
 * under the disabled cart button). The first number is the call button; every
 * number is also written out, since a desktop visitor cannot tap `tel:`.
 */
function ContactBlock({
  phones,
  facebook,
  note,
  primary,
}: {
  phones: ShopPhone[];
  facebook?: SocialLink;
  note: string;
  primary: boolean;
}) {
  const { t } = useI18n();

  return (
    <div className="mb-6 rounded-xl border border-line-soft bg-mist-soft p-4">
      <p className="mb-3 text-[13px] leading-relaxed text-ink-muted">{note}</p>
      {phones.length > 0 ? (
        <>
          <a
            href={phones[0].href}
            className={cn(
              buttonVariants({ variant: primary ? "primary" : "outline", size: "block" }),
              "min-h-12",
            )}
          >
            <PhoneIcon className="size-4 flex-none" />
            {t.contactByPhone}
          </a>
          <p className="mt-2 text-center text-[12px] leading-5 text-ink-muted tabular-nums">
            {phones.map((item) => `${t.phoneLabels[item.kind]} ${item.number}`).join(" / ")}
          </p>
        </>
      ) : null}
      {facebook ? (
        // A quieter second row under the call button: one obvious primary
        // action, with Facebook for shoppers who would rather message.
        <a
          href={facebook.url}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg border border-line-soft bg-white px-4 py-2.5 text-[13px] font-bold text-ink-body transition-colors hover:border-[#1877f2] hover:text-[#1877f2]",
            phones.length > 0 && "mt-3",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- admin-managed logo URL, arbitrary domain */}
          <img src={facebook.logoUrl} alt="" className="size-5 flex-none rounded-full object-cover" />
          {t.contactByFacebook}
          <span aria-hidden className="text-ink-faint">↗</span>
        </a>
      ) : null}
    </div>
  );
}
