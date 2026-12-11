import { NextResponse, type NextRequest } from "next/server";

import { contactRequestSchema } from "@/features/contact/api/contact.schema";
import { backendFetch } from "@/server/lib/backend-fetch";
import { apiRouteError } from "@/server/lib/api-route-response";

/** Guest contact form. The backend verifies the Turnstile token and sends the email. */
export async function POST(request: NextRequest) {
  const parsed = contactRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_contact", message: "Invalid contact request" },
      { status: 400 },
    );
  }

  try {
    await backendFetch<unknown>("/contact", undefined, {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
    return NextResponse.json({ sent: true });
  } catch (cause) {
    return apiRouteError(cause);
  }
}
