"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import {
  useCartActions,
  useCartCount,
  useCartId,
  useCartLines,
  useCartLoading,
  useCartSubtotal,
} from "@/features/cart/store/cart.store";
import { useCartHydrated } from "@/features/cart/store/use-cart-hydrated";
import { createAddress } from "@/features/account/api/account.repository";
import type { SavedAddress } from "@/features/account/api/account.schema";
import { useAuthUser } from "@/features/auth/store/auth.store";
import {
  placeOrder as placeCheckoutOrder,
  previewCheckout,
  startStripeCheckout,
} from "@/features/cart/api/cart.repository";
import type {
  CartItem,
  CheckoutOrder,
  CheckoutPreview,
  PaymentMethod,
  ShippingAddress,
} from "@/features/cart/api/cart.schema";
import { useI18n } from "@/i18n/i18n-provider";
import { toApiError } from "@/lib/api/errors";
import { shopErrorMessage } from "@/lib/api/shop-error-message";
import { formatPrice } from "@/lib/format/currency";
import { cn } from "@/lib/utils/cn";

import { useSavedAddresses } from "../hooks/use-saved-addresses";
import { loadCheckoutDraft, saveCheckoutDraft } from "../lib/checkout-draft";
import { stripeMethodLines } from "../lib/stripe-method-lines";
import { NEW_ADDRESS, SavedAddressPicker } from "./saved-address-picker";

type CheckoutStep = "address" | "review";

type CheckoutFormState = {
  fullName: string;
  phone: string;
  email: string;
  province: string;
  district: string;
  ward: string;
  street: string;
  orderNote: string;
};

const EMPTY_FORM: CheckoutFormState = {
  fullName: "",
  phone: "",
  email: "",
  province: "",
  district: "",
  ward: "",
  street: "",
  orderNote: "",
};

const fieldClass =
  "h-11 w-full border border-line-strong bg-white px-3.5 text-[13.5px] outline-none transition-colors placeholder:text-ink-faint focus:border-[#C98B14] focus:ring-2 focus:ring-[#C98B14]/15";

export function CheckoutFlow({ paymentCancelled = false }: { paymentCancelled?: boolean }) {
  const { locale, t } = useI18n();
  const hydrated = useCartHydrated();
  const cartLoading = useCartLoading();
  const cartId = useCartId();
  const lines = useCartLines();
  const count = useCartCount();
  const cartSubtotal = useCartSubtotal();
  const { refresh, discard } = useCartActions();

  const [step, setStep] = useState<CheckoutStep>("address");
  // Lazy: read the remembered draft once. On the server this is just `{}` —
  // nothing from it renders there anyway (the skeleton shows until hydrated).
  const [draft] = useState(loadCheckoutDraft);
  const [form, setForm] = useState<CheckoutFormState>(() => ({
    ...EMPTY_FORM,
    ...draft,
    orderNote: "",
  }));
  const [addressChoice, setAddressChoice] = useState<string | null>(draft.addressChoice ?? null);
  const [saveAddress, setSaveAddress] = useState(true);
  const { status: authStatus, addresses, reload: reloadAddresses } = useSavedAddresses();
  const user = useAuthUser();
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdOrder, setCreatedOrder] = useState<CheckoutOrder | null>(null);

  // Signed-in shoppers start from their profile for whatever the draft leaves
  // empty. Adjusted during render (guarded by the user id), not in an effect.
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null);
  if (user && prefilledFor !== user.id) {
    setPrefilledFor(user.id);
    setForm((current) => ({
      ...current,
      email: current.email || user.email || "",
      fullName: current.fullName || user.fullName,
      phone: current.phone || user.phone || "",
    }));
  }

  const savedList = addresses ?? [];
  const choice = resolveAddressChoice(savedList, addressChoice);
  const selectedSaved = savedList.find((address) => address.id === choice) ?? null;
  const usingNewAddress = choice === NEW_ADDRESS;

  useEffect(() => {
    saveCheckoutDraft({ ...form, addressChoice: choice });
  }, [form, choice]);

  // Browser "back" from the Stripe page can restore this page from the
  // back/forward cache with the submit button still stuck on "redirecting".
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setSubmitting(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  if (!hydrated || (cartLoading && lines.length === 0)) return <CheckoutSkeleton />;

  if (createdOrder) {
    return <CheckoutSuccessScreen order={createdOrder} />;
  }

  if (!cartId || lines.length === 0) {
    return (
      <section className="mx-auto max-w-2xl border border-line px-5 py-14 text-center md:py-18">
        <h2 className="mb-2 text-xl font-black">{t.checkoutEmptyTitle}</h2>
        <p className="mb-6 text-[13.5px] text-ink-muted">{t.checkoutEmptyDesc}</p>
        <Link href={`/cart`} className={buttonVariants({ size: "md" })}>
          {t.checkoutBackToCart}
        </Link>
      </section>
    );
  }

  const shippingAddress = toShippingAddress(selectedSaved ? withSavedAddress(form, selectedSaved) : form);
  const changeField =
    (field: keyof CheckoutFormState) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };

  const canSaveMore = savedList.length < MAX_SAVED_ADDRESSES;
  // Best effort, once the backend has accepted the address: a failure here
  // (book full, network) must never stand between the shopper and the order.
  const rememberAddress = (address: ShippingAddress) => {
    createAddress({
      fullName: address.fullName,
      phone: address.phone,
      province: address.province,
      district: address.district ?? undefined,
      ward: address.ward ?? undefined,
      street: address.street,
      ...(savedList.length === 0 ? { isDefault: true } : {}),
    })
      .then((created) => {
        setAddressChoice(created.id);
        void reloadAddresses();
      })
      .catch(() => undefined);
  };

  const confirmAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (previewing) return;

    setPreviewing(true);
    setError("");
    try {
      const nextPreview = await previewCheckout(cartId, shippingAddress);
      setPreview(nextPreview);
      setPaymentMethod((current) => resolvePaymentMethod(nextPreview.paymentMethods, current));
      if (authStatus === "authenticated" && usingNewAddress && saveAddress && canSaveMore) {
        rememberAddress(nextPreview.shippingAddress);
      }
      setForm((current) => ({
        ...current,
        fullName: nextPreview.shippingAddress.fullName,
        phone: nextPreview.shippingAddress.phone,
        province: nextPreview.shippingAddress.province,
        district: nextPreview.shippingAddress.district ?? "",
        ward: nextPreview.shippingAddress.ward ?? "",
        street: nextPreview.shippingAddress.street,
      }));
      setStep("review");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      const apiError = toApiError(cause);
      if (apiError.status === 403 || apiError.status === 404) discard();
      setError(shopErrorMessage(cause, t.checkoutPreviewError));
    } finally {
      setPreviewing(false);
    }
  };

  const placeOrder = async () => {
    if (!preview?.canPlaceOrder || !paymentMethod || submitting) return;

    setSubmitting(true);
    setError("");
    try {
      if (paymentMethod === "stripe") {
        // The cart stays open on purpose: if the customer backs out of the
        // Stripe page they land here again with everything still in it. It is
        // closed server-side once the payment actually succeeds.
        const { checkoutUrl } = await startStripeCheckout({
          cartId,
          shippingAddress: preview.shippingAddress,
          email: form.email.trim(),
          locale,
          ...(form.orderNote.trim() ? { note: form.orderNote.trim() } : {}),
        });
        window.location.assign(checkoutUrl);
        return; // keep `submitting` on while the browser navigates away
      }

      const order = await placeCheckoutOrder({
        cartId,
        shippingAddress: preview.shippingAddress,
        email: form.email.trim(),
        locale,
        paymentMethod,
        ...(form.orderNote.trim() ? { note: form.orderNote.trim() } : {}),
      });
      setCreatedOrder(order);
      discard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      const apiError = toApiError(cause);
      setError(shopErrorMessage(cause, t.checkoutOrderError));

      if (apiError.status === 400) {
        await refresh();
        try {
          const nextPreview = await previewCheckout(cartId, shippingAddress);
          setPreview(nextPreview);
          setPaymentMethod(resolvePaymentMethod(nextPreview.paymentMethods, paymentMethod));
        } catch {
          // Keep the checkout error as the primary message. The cart refresh
          // above already synchronised whatever state is still recoverable.
        }
      } else if (apiError.status === 403 || apiError.status === 404) {
        discard();
      }
    }
    setSubmitting(false);
  };

  const submitLabel =
    paymentMethod === "stripe"
      ? submitting
        ? t.checkoutRedirecting
        : t.checkoutPayNow
      : submitting
        ? t.checkoutPlacingOrder
        : t.checkoutPlaceOrder;

  const displayedItems = step === "review" && preview ? preview.items : lines;
  const pricing = preview ?? {
    subtotal: cartSubtotal,
    discount: 0,
    shippingFee: 0,
    total: cartSubtotal,
  };

  return (
    <div className="pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-0">
      <CheckoutSteps step={step} />

      {paymentCancelled && step === "address" ? (
        <p
          role="status"
          className="mb-7 border-l-2 border-[#D4AF37] bg-[#FFF8E8] px-3.5 py-3 text-[13px] leading-5 text-ink-body"
        >
          {t.checkoutPaymentCancelled}
        </p>
      ) : null}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
        <section className="min-w-0">
          {step === "address" ? (
            <form id="shipping-form" onSubmit={(event) => void confirmAddress(event)}>
              <div className="mb-6">
                <h2 className="text-xl font-black">{t.checkoutAddressTitle}</h2>
                <p className="mt-1.5 text-[13px] leading-5 text-ink-muted">
                  {t.checkoutAddressDesc}
                </p>
              </div>

              <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                {authStatus === "authenticated" && savedList.length > 0 ? (
                  <SavedAddressPicker
                    addresses={savedList}
                    value={choice}
                    onChange={setAddressChoice}
                  />
                ) : null}
                {usingNewAddress ? (
                  <>
                    <FormField
                      name="fullName"
                      label={t.checkoutFullName}
                      value={form.fullName}
                      onChange={changeField("fullName")}
                      autoComplete="name"
                      required
                    />
                    <FormField
                      name="phone"
                      label={t.checkoutPhone}
                      value={form.phone}
                      onChange={changeField("phone")}
                      autoComplete="tel"
                      inputMode="tel"
                      minLength={9}
                      maxLength={20}
                      required
                    />
                  </>
                ) : null}
                <FormField
                  name="email"
                  type="email"
                  label={t.checkoutEmail}
                  hint={t.checkoutEmailHint}
                  value={form.email}
                  onChange={changeField("email")}
                  autoComplete="email"
                  maxLength={255}
                  required
                  className="sm:col-span-2"
                />
                {usingNewAddress ? (
                  <>
                    <FormField
                      name="province"
                      label={t.checkoutProvince}
                      value={form.province}
                      onChange={changeField("province")}
                      autoComplete="address-level1"
                      minLength={2}
                      maxLength={150}
                      required
                    />
                    <FormField
                      name="district"
                      label={t.checkoutDistrict}
                      optional={t.checkoutOptional}
                      value={form.district}
                      onChange={changeField("district")}
                      autoComplete="address-level2"
                      maxLength={150}
                    />
                    <FormField
                      name="ward"
                      label={t.checkoutWard}
                      optional={t.checkoutOptional}
                      value={form.ward}
                      onChange={changeField("ward")}
                      autoComplete="address-level3"
                      maxLength={150}
                    />
                    <FormField
                      name="street"
                      label={t.checkoutStreet}
                      value={form.street}
                      onChange={changeField("street")}
                      autoComplete="street-address"
                      minLength={3}
                      maxLength={255}
                      required
                      className="sm:col-span-2"
                    />
                    {authStatus === "authenticated" && canSaveMore ? (
                      <label className="flex cursor-pointer items-center gap-2 text-[13px] sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={saveAddress}
                          onChange={(event) => setSaveAddress(event.target.checked)}
                          className="size-4 accent-[#C98B14]"
                        />
                        {t.checkoutSaveAddress}
                      </label>
                    ) : null}
                  </>
                ) : null}
                <label className="sm:col-span-2">
                  <span className="mb-2 block text-[12.5px] font-bold">
                    {t.checkoutNote}
                    <span className="ml-1 font-normal text-ink-faint">({t.checkoutOptional})</span>
                  </span>
                  <textarea
                    name="orderNote"
                    value={form.orderNote}
                    onChange={changeField("orderNote")}
                    maxLength={500}
                    rows={4}
                    className={cn(fieldClass, "h-auto resize-y py-3")}
                  />
                </label>
              </div>
            </form>
          ) : preview ? (
            <ReviewPanel
              preview={preview}
              email={form.email.trim()}
              paymentMethod={paymentMethod}
              onPaymentMethodChange={setPaymentMethod}
              disabled={submitting}
              onEdit={() => {
                setError("");
                setStep("address");
              }}
            />
          ) : null}
        </section>

        <aside className="border border-line bg-white p-5 shadow-card sm:p-6 lg:sticky lg:top-6 lg:border-0">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 className="text-lg font-black">{t.checkoutSummary}</h2>
            <span className="text-xs text-ink-muted">
              {count} {t.cartItemsUnit}
            </span>
          </div>

          {step === "address" ? <CompactOrderItems items={displayedItems} /> : null}

          <dl className="space-y-3 border-t border-line py-4 text-[13.5px]">
            <PriceRow label={t.cartSubtotal} value={pricing.subtotal} />
            {step === "review" ? (
              <>
                <PriceRow label={t.checkoutDiscount} value={-pricing.discount} />
                <PriceRow label={t.checkoutShipping} value={pricing.shippingFee} />
              </>
            ) : (
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{t.checkoutShipping}</dt>
                <dd className="text-right text-xs font-semibold text-ink-subtle">
                  {t.checkoutAfterAddress}
                </dd>
              </div>
            )}
          </dl>

          {step === "review" ? (
            <div className="flex items-end justify-between gap-4 py-5">
              <span className="text-sm font-bold">{t.checkoutTotal}</span>
              <strong className="text-[24px] leading-none font-black text-accent tabular-nums">
                {formatPrice(pricing.total)}
              </strong>
            </div>
          ) : null}

          {step === "address" ? (
            <div className="hidden grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] gap-2.5 lg:grid">
              <Link
                href={`/cart`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "block" }),
                  "min-h-12 px-2 text-center leading-5",
                )}
              >
                {t.checkoutBackToCart}
              </Link>
              <Button
                type="submit"
                form="shipping-form"
                size="block"
                disabled={previewing}
                className="min-h-12 px-2 text-center leading-5"
              >
                {previewing ? t.checkoutPreviewing : t.checkoutConfirmAddress}
              </Button>
            </div>
          ) : (
            <div className="hidden grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] gap-2.5 lg:grid">
              <Button
                type="button"
                variant="outline"
                size="block"
                onClick={() => setStep("address")}
                disabled={submitting}
                className="min-h-12 px-2 text-center leading-5"
              >
                {t.checkoutEditAddress}
              </Button>
              <Button
                type="button"
                size="block"
                onClick={() => void placeOrder()}
                disabled={submitting || !preview?.canPlaceOrder || !paymentMethod}
                className="min-h-12 px-2 text-center leading-5"
              >
                {submitLabel}
              </Button>
            </div>
          )}

          {preview && !preview.canPlaceOrder ? (
            <p className="mt-3 text-xs leading-5 font-semibold text-accent">
              {t.checkoutBlockingIssues}
            </p>
          ) : null}
          {preview && preview.paymentMethods.length === 0 ? (
            <p className="mt-3 text-xs leading-5 font-semibold text-accent">
              {t.checkoutNoPaymentMethod}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="mt-3 border-l-2 border-accent bg-[#FFF1EF] px-3 py-2.5 text-xs leading-5">
              {error}
            </p>
          ) : null}
        </aside>
      </div>

      {/* On phones the amount and primary action remain in thumb reach while
          the address/review content scrolls independently above this bar. */}
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-white/96 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_18px_oklch(15%_0.01_260/0.1)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-ink-muted">{t.checkoutTotal}</span>
            <strong className="block truncate text-lg leading-5 font-black text-accent tabular-nums">
              {formatPrice(pricing.total)}
            </strong>
          </span>
          {step === "address" ? (
            <Button
              type="submit"
              form="shipping-form"
              disabled={previewing}
              className="min-h-11 min-w-[10.5rem] px-4 text-center text-[13px]"
            >
              {previewing ? t.checkoutPreviewing : t.checkoutConfirmAddress}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => void placeOrder()}
              disabled={submitting || !preview?.canPlaceOrder || !paymentMethod}
              className="min-h-11 min-w-[10.5rem] px-4 text-center text-[13px]"
            >
              {submitLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function CheckoutSuccessScreen({ order }: { order: CheckoutOrder }) {
  const { t } = useI18n();

  // Success replaces the checkout form as a full-screen takeover — the
  // breadcrumb/header above it in `page.tsx` and the shared site chrome are
  // still in the DOM, so the document itself must stop scrolling too.
  useEffect(() => {
    const { style } = document.documentElement;
    const previousOverflow = style.overflow;
    style.overflow = "hidden";
    return () => {
      style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white px-6 text-center">
      <span className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-[#EAF7EF] text-stock">
        <CheckIcon className="size-6" />
      </span>
      <p className="mb-2 text-[11px] font-black tracking-[1.2px] text-stock uppercase">
        {t.checkoutSuccessEyebrow}
      </p>
      <h2 className="mb-3 text-2xl font-black md:text-3xl">{t.checkoutSuccessTitle}</h2>
      <p className="mx-auto mb-6 max-w-lg text-[13.5px] leading-6 text-ink-muted">
        {t.checkoutSuccessDesc}
      </p>
      <div className="mx-auto mb-7 max-w-sm border-y border-line py-4">
        <span className="block text-xs text-ink-muted">{t.checkoutOrderCode}</span>
        <strong className="mt-1 block text-xl tracking-[1px]">{order.code}</strong>
        <span className="mt-2 block text-lg font-black text-accent tabular-nums">
          {formatPrice(order.total)}
        </span>
      </div>
      <p className="mx-auto mb-8 max-w-md text-xs leading-5 font-semibold text-[#9B6808]">
        {t.checkoutSaveOrderCode}
      </p>
      <Link
        href={"/"}
        className="text-[13.5px] font-bold text-ink-body underline decoration-1 underline-offset-4 transition-colors hover:text-accent"
      >
        {t.checkoutBackToHome}
      </Link>
    </div>
  );
}

function toShippingAddress(form: CheckoutFormState): ShippingAddress {
  return {
    fullName: form.fullName,
    phone: form.phone,
    province: form.province,
    street: form.street,
    ...(form.district ? { district: form.district } : {}),
    ...(form.ward ? { ward: form.ward } : {}),
  };
}

/** Keeps the customer's choice while it is still offered; otherwise COD first. */
const MAX_SAVED_ADDRESSES = 10;

/**
 * Which address the signed-in shopper is shipping to: their remembered pick if
 * it still exists, otherwise the default one. No saved addresses (or a guest)
 * always means the typed-in form.
 */
function resolveAddressChoice(addresses: SavedAddress[], remembered: string | null): string {
  if (addresses.length === 0) return NEW_ADDRESS;
  if (remembered === NEW_ADDRESS || addresses.some((address) => address.id === remembered)) {
    return remembered as string;
  }
  return (addresses.find((address) => address.isDefault) ?? addresses[0]).id;
}

/** The form with its address fields taken from a saved address (email and note stay as typed). */
function withSavedAddress(form: CheckoutFormState, address: SavedAddress): CheckoutFormState {
  return {
    ...form,
    fullName: address.fullName,
    phone: address.phone,
    province: address.province,
    district: address.district ?? "",
    ward: address.ward ?? "",
    street: address.street,
  };
}

function resolvePaymentMethod(
  methods: PaymentMethod[],
  current: PaymentMethod | null = null,
): PaymentMethod | null {
  if (current && methods.includes(current)) return current;
  return methods.includes("cod") ? "cod" : (methods[0] ?? null);
}

function CheckoutSteps({ step }: { step: CheckoutStep }) {
  const { t } = useI18n();

  return (
    <ol className="mb-8 grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-line pb-6 md:mb-10 md:max-w-xl">
      <li className="flex items-center gap-2.5">
        <span className="flex size-7 items-center justify-center rounded-full bg-ink-strong text-xs font-black text-white">
          1
        </span>
        <span className="text-[12.5px] font-bold">{t.checkoutStepAddress}</span>
      </li>
      <li aria-hidden className="h-px w-7 list-none bg-line-strong sm:w-14" />
      <li className="flex items-center justify-end gap-2.5">
        <span
          className={cn(
            "flex size-7 items-center justify-center rounded-full text-xs font-black",
            step === "review" ? "bg-ink-strong text-white" : "bg-mist text-ink-faint",
          )}
        >
          2
        </span>
        <span className={cn("text-[12.5px] font-bold", step === "address" && "text-ink-faint")}>
          {t.checkoutStepReview}
        </span>
      </li>
    </ol>
  );
}

function ReviewPanel({
  preview,
  email,
  paymentMethod,
  onPaymentMethodChange,
  disabled,
  onEdit,
}: {
  preview: CheckoutPreview;
  email: string;
  paymentMethod: PaymentMethod | null;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  disabled: boolean;
  onEdit: () => void;
}) {
  const { t } = useI18n();
  const address = preview.shippingAddress;

  return (
    <div>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-black">{t.checkoutReviewTitle}</h2>
          <p className="mt-1.5 text-[13px] leading-5 text-ink-muted">{t.checkoutReviewDesc}</p>
        </div>
        <button type="button" onClick={onEdit} className="cursor-pointer text-[12.5px] font-bold text-accent">
          {t.checkoutEditAddress}
        </button>
      </div>

      <section className="mb-7 border-y border-line py-5" aria-labelledby="address-review">
        <h3 id="address-review" className="mb-3 text-sm font-black">{t.checkoutAddressTitle}</h3>
        <p className="text-[13.5px] font-bold">{address.fullName}</p>
        <p className="mt-1 text-[13px] leading-5 text-ink-muted">
          {[address.province, address.district, address.ward].filter(Boolean).join(", ")}
          <br />
          {address.street}
        </p>
        <p className="mt-2 text-[13px] text-ink-body">{address.phone}</p>
        <p className="mt-0.5 text-[13px] break-all text-ink-body">{email}</p>
      </section>

      <fieldset className="mb-7" disabled={disabled}>
        <legend className="mb-3 text-sm font-black">{t.checkoutPaymentMethod}</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {preview.paymentMethods.map((method) => (
            <label
              key={method}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-3 border px-3.5 py-3 text-[13.5px] font-bold transition-colors",
                paymentMethod === method
                  ? "border-[#C98B14] bg-[#FFF8E8]"
                  : "border-line-strong hover:border-ink-faint",
              )}
            >
              <input
                type="radio"
                name="paymentMethod"
                value={method}
                checked={paymentMethod === method}
                onChange={() => onPaymentMethodChange(method)}
                className="size-4 accent-[#C98B14]"
              />
              {t.checkoutPaymentMethods[method]}
            </label>
          ))}
        </div>
        <div className="mt-3 border-l-2 border-[#D4AF37] bg-[#FFF8E8] px-3.5 py-3 text-[13px] leading-5 text-ink-body">
          {paymentMethod === "stripe" ? (
            <>
              <p>{t.checkoutStripeNote}</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                {stripeMethodLines(
                  preview.stripePaymentMethodTypes,
                  preview.stripeCardInstallments,
                ).map((key) => (
                  <li key={key}>{t.checkoutStripeMethods[key]}</li>
                ))}
              </ul>
            </>
          ) : (
            <p>{t.checkoutPaymentNote}</p>
          )}
        </div>
      </fieldset>

      <ReadOnlyOrderItems items={preview.items} />
    </div>
  );
}

type FormFieldProps = {
  name: keyof CheckoutFormState;
  label: string;
  optional?: string;
  hint?: string;
  type?: "text" | "email" | "tel";
  className?: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  inputMode?: "text" | "tel";
  minLength?: number;
  maxLength?: number;
  required?: boolean;
};

function FormField({
  label,
  optional,
  hint,
  className,
  required,
  type = "text",
  ...inputProps
}: FormFieldProps) {
  return (
    <label className={className}>
      <span className="mb-2 block text-[12.5px] font-bold">
        {label}
        {required ? <span className="ml-1 text-accent">*</span> : null}
        {optional ? <span className="ml-1 font-normal text-ink-faint">({optional})</span> : null}
      </span>
      <input {...inputProps} type={type} required={required} className={fieldClass} />
      {hint ? <span className="mt-1.5 block text-[11.5px] leading-4 text-ink-faint">{hint}</span> : null}
    </label>
  );
}

function CompactOrderItems({ items }: { items: CartItem[] }) {
  return (
    <ul className="mb-4 max-h-52 space-y-3 overflow-y-auto pr-1">
      {items.map((item) => (
        <li key={item.id} className="grid grid-cols-[46px_minmax(0,1fr)_auto] items-center gap-3">
          <span className="relative aspect-square overflow-hidden border border-line-soft bg-white">
            <Image
              src={item.image ?? "/logo-d-tech.png"}
              alt=""
              fill
              sizes="46px"
              className="object-contain p-1"
            />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[12px] font-bold">{item.productName}</span>
            <span className="mt-0.5 block text-[11px] text-ink-faint">× {item.quantity}</span>
          </span>
          <strong className="text-xs tabular-nums">{formatPrice(item.lineTotal)}</strong>
        </li>
      ))}
    </ul>
  );
}

function ReadOnlyOrderItems({ items }: { items: CartItem[] }) {
  const { t } = useI18n();

  return (
    <section aria-labelledby="review-products">
      <h3 id="review-products" className="mb-3 text-sm font-black">{t.checkoutItemsTitle}</h3>
      <ul className="border-t border-line">
        {items.map((item) => (
          <li
            key={item.id}
            className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line py-4 sm:grid-cols-[76px_minmax(0,1fr)_auto] sm:gap-4"
          >
            <span className="relative aspect-square overflow-hidden border border-line-soft bg-white">
              <Image
                src={item.image ?? "/logo-d-tech.png"}
                alt=""
                fill
                sizes="76px"
                className="object-contain p-1.5"
              />
            </span>
            <span className="min-w-0">
              <span className="line-clamp-2 text-[13px] leading-5 font-bold">{item.productName}</span>
              <span className="mt-1 block truncate text-[11.5px] text-ink-faint">
                {item.variantName} · {t.checkoutQuantity}: {item.quantity}
              </span>
              {item.issues.length > 0 ? (
                <span className="mt-1 block text-[10.5px] leading-4 text-accent">
                  {item.issues.map((issue) => t.cartIssueLabels[issue]).join(" · ")}
                </span>
              ) : null}
            </span>
            <strong className="text-[13px] tabular-nums sm:text-sm">{formatPrice(item.lineTotal)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PriceRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-bold tabular-nums">{formatPrice(value)}</dd>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <div className="grid animate-pulse gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-5">
        <div className="h-7 w-60 bg-mist" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="h-16 bg-mist-soft" />)}
        </div>
      </div>
      <div className="h-96 border border-line bg-mist-soft" />
    </div>
  );
}
