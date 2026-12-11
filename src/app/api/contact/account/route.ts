import type { NextRequest } from "next/server";

import { forwardAuthenticated } from "@/server/lib/forward-authenticated";

/** Signed-in contact form: the backend checks any `orderId` against the session's user. */
export function POST(request: NextRequest) {
  return forwardAuthenticated(request, "/contact/account", { method: "POST" });
}
