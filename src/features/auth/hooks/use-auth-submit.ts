"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useUiStore } from "@/features/layout/store/ui.store";
import { useI18n } from "@/i18n/i18n-provider";

import type { SessionUser } from "../api/auth.schema";
import { authErrorMessage, safeNextPath } from "../lib/auth-error-message";
import { useAuthActions } from "../store/auth.store";
import { useTurnstile } from "./use-turnstile";

type Flow = "login" | "register" | "google";

/**
 * Everything the login and register forms share: one request at a time, a
 * fresh captcha token per password attempt, mapped error copy, and the redirect.
 * Google sign-in skips the captcha — the ID token is verified server-side.
 *
 * `inFlight` is a ref, not just the `pending` state: two clicks in the same
 * frame both see the stale `pending === false`, but only one passes the ref.
 */
export function useAuthSubmit(next: string | null) {
  const { t } = useI18n();
  const router = useRouter();
  const { setUser } = useAuthActions();
  const showToast = useUiStore((state) => state.showToast);
  const turnstile = useTurnstile();

  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runWithoutCaptcha = async (flow: Flow, request: () => Promise<SessionUser>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const user = await request();
      setUser(user);
      showToast(t.authWelcome.replace("{name}", user.fullName));
      // `pending` stays on: the page is about to change and the form must not
      // accept another submit in the meantime.
      router.replace(safeNextPath(next));
    } catch (cause) {
      setError(authErrorMessage(cause, flow, t.authErrors));
      inFlight.current = false;
      setPending(false);
    }
  };

  const run = async (
    flow: Exclude<Flow, "google">,
    request: (captchaToken: string) => Promise<SessionUser>,
  ) => {
    // Checked before `consume()` so a click while busy does not burn a token.
    if (inFlight.current) return;
    const captchaToken = turnstile.consume();
    if (!captchaToken) {
      setError(t.authCaptchaPending);
      return;
    }
    await runWithoutCaptcha(flow, () => request(captchaToken));
  };

  return {
    turnstile,
    pending,
    error,
    run,
    runWithoutCaptcha,
    canSubmit: !pending && Boolean(turnstile.token),
  };
}
