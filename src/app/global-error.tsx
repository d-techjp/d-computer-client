"use client";

import { useEffect } from "react";

import ja from "@/i18n/dictionaries/ja";

import "./globals.css";

/**
 * Last-resort boundary: catches a throw in the root layout itself, which `error.tsx`
 * cannot (it renders *inside* the layout). Without this file Next shows its bare default
 * error screen. It replaces the whole document, so it brings its own `<html>` and reads the
 * dictionary directly: the i18n provider lives in the layout that just failed.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[global error]", error.digest, error);
  }, [error]);

  return (
    <html lang="ja">
      <body className="antialiased">
        <div className="shell flex min-h-screen flex-col items-center justify-center gap-4 py-24 text-center">
          <h1 className="text-2xl font-black">{ja.errorTitle}</h1>
          <p className="text-sm text-ink-subtle">{ja.errorDesc}</p>
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-accent px-5 py-2.5 text-sm font-bold text-white"
          >
            {ja.errorRetry}
          </button>
        </div>
      </body>
    </html>
  );
}
