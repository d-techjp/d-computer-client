"use client";

import { useId, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { AuthField } from "@/features/auth/components/auth-field";
import { AuthCaptchaAndError } from "@/features/auth/components/auth-form-parts";
import { useTurnstile } from "@/features/auth/hooks/use-turnstile";
import type { CheckoutOrder } from "@/features/cart/api/cart.schema";
import { useI18n } from "@/i18n/i18n-provider";
import { toApiError } from "@/lib/api/errors";

import { sendAccountContactMessage, sendContactMessage } from "../api/contact.repository";
import { CONTACT_LIMITS } from "../api/contact.schema";
import { ContactOrderPicker } from "./contact-order-picker";

const fieldClass =
  "w-full rounded-md border border-line-strong bg-white px-3.5 text-[14px] text-ink-body outline-none transition-colors placeholder:text-ink-faint focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/20 disabled:bg-mist";

type Defaults = { name: string; email: string; phone: string };

export function ContactFormFields({
  signedIn,
  defaults,
  orders,
}: {
  signedIn: boolean;
  defaults: Defaults;
  orders: CheckoutOrder[];
}) {
  const { t } = useI18n();
  const c = t.contactPage;
  const turnstile = useTurnstile();
  const messageFieldId = useId();

  const [contact, setContact] = useState(defaults);
  const [orderId, setOrderId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  // A ref as well as state: two clicks in one frame both see `pending === false`.
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    const captchaToken = turnstile.consume();
    if (!captchaToken) {
      setError(t.authCaptchaPending);
      return;
    }

    inFlight.current = true;
    setPending(true);
    setError(null);
    const request = {
      name: contact.name,
      email: contact.email,
      phone: contact.phone || undefined,
      subject,
      message,
      captchaToken,
    };
    try {
      await (signedIn
        ? sendAccountContactMessage({ ...request, orderId: orderId || undefined })
        : sendContactMessage(request));
      setSent(true);
    } catch (cause) {
      const failure = toApiError(cause);
      setError(failure.status === 400 ? c.errorInvalid : c.errorUnavailable);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="rounded-lg border border-line bg-mist-soft px-5 py-8 text-center">
        <p className="mb-2 text-[17px] font-black text-ink-strong">{c.sentTitle}</p>
        <p className="text-[13.5px] leading-7 text-ink-muted">{c.sentBody}</p>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <AuthField
          label={c.name}
          name="name"
          autoComplete="name"
          required
          maxLength={CONTACT_LIMITS.name}
          value={contact.name}
          onChange={(event) => setContact({ ...contact, name: event.target.value })}
          disabled={pending}
        />
        <AuthField
          label={c.phone}
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={CONTACT_LIMITS.phone}
          value={contact.phone}
          onChange={(event) => setContact({ ...contact, phone: event.target.value })}
          disabled={pending}
        />
      </div>
      <AuthField
        label={c.email}
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={CONTACT_LIMITS.email}
        hint={c.emailHint}
        value={contact.email}
        onChange={(event) => setContact({ ...contact, email: event.target.value })}
        disabled={pending}
      />

      {/* Only shoppers with orders see this: an empty list would just be noise. */}
      {orders.length > 0 ? (
        <ContactOrderPicker
          orders={orders}
          value={orderId}
          onChange={setOrderId}
          disabled={pending}
        />
      ) : null}

      <AuthField
        label={c.subject}
        name="subject"
        required
        maxLength={CONTACT_LIMITS.subject}
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
        disabled={pending}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={messageFieldId} className="text-[13px] font-semibold text-ink-body">
          {c.message}
        </label>
        <textarea
          id={messageFieldId}
          name="message"
          required
          rows={7}
          minLength={CONTACT_LIMITS.messageMin}
          maxLength={CONTACT_LIMITS.messageMax}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          disabled={pending}
          className={`${fieldClass} resize-y py-2.5 leading-7`}
        />
        <p className="text-right text-[11.5px] text-ink-faint tabular-nums">
          {message.length} / {CONTACT_LIMITS.messageMax}
        </p>
      </div>

      <AuthCaptchaAndError
        containerRef={turnstile.containerRef}
        error={error}
        captchaFailed={turnstile.failed}
      />

      <Button type="submit" size="block" disabled={pending || !turnstile.token}>
        {pending ? c.submitting : turnstile.token ? c.submit : t.authCaptchaPending}
      </Button>
    </form>
  );
}
