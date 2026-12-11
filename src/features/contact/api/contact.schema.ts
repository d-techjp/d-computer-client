import { z } from "zod";

/**
 * Mirrors the backend's `CreateContactMessageDto`. The limits are repeated here
 * so the route handler rejects junk before it costs a backend call, and so the
 * form's `maxLength` attributes come from the same numbers.
 */
export const CONTACT_LIMITS = {
  name: 100,
  email: 255,
  phone: 30,
  subject: 150,
  messageMin: 10,
  messageMax: 3000,
} as const;

export const contactRequestSchema = z.object({
  name: z.string().trim().min(1).max(CONTACT_LIMITS.name),
  email: z.string().trim().email().max(CONTACT_LIMITS.email),
  phone: z.string().trim().max(CONTACT_LIMITS.phone).optional(),
  subject: z.string().trim().min(1).max(CONTACT_LIMITS.subject),
  message: z.string().trim().min(CONTACT_LIMITS.messageMin).max(CONTACT_LIMITS.messageMax),
  captchaToken: z.string().min(1).max(2048),
});

/** Signed-in shoppers may attach one of their own orders. */
export const accountContactRequestSchema = contactRequestSchema.extend({
  orderId: z.string().uuid().optional(),
});

export type ContactRequest = z.infer<typeof contactRequestSchema>;
export type AccountContactRequest = z.infer<typeof accountContactRequestSchema>;
