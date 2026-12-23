/**
 * One `Idempotency-Key` per attempt to place an order.
 *
 * When the response to "place order" is lost (timeout, dropped connection), the browser
 * cannot tell whether the order exists. Retrying blindly used to hit "cart not found" —
 * the first attempt had closed the cart — and wipe a cart whose order had in fact gone
 * through. Sending the same key again makes the backend return that order instead.
 *
 * The key is tied to the exact request body: change anything (address, payment method,
 * another cart) and it is a new order with a new key. It lives in `sessionStorage` so a
 * page reload after the error still retries the same attempt.
 */
const STORAGE_KEY = "d-tech-order-attempt";
/** After this long, the same body is treated as a new order rather than a retry. */
const RETRY_WINDOW_MS = 10 * 60 * 1000;

type Attempt = { key: string; body: string; at: number };

let memory: Attempt | null = null;

function read(): Attempt | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Attempt) : memory;
  } catch {
    return memory;
  }
}

function write(attempt: Attempt | null) {
  memory = attempt;
  try {
    if (attempt) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attempt));
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the in-memory copy still covers a retry without a reload.
  }
}

/** `crypto.randomUUID` needs a secure context; `getRandomValues` works on plain http too. */
function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function orderAttemptKey(input: unknown): string {
  const body = JSON.stringify(input);
  const now = Date.now();
  const current = read();
  if (current && current.body === body && now - current.at <= RETRY_WINDOW_MS) return current.key;

  const attempt = { key: newKey(), body, at: now };
  write(attempt);
  return attempt.key;
}

/** Call once the outcome is known: the order exists, or the server definitely refused it. */
export function clearOrderAttempt() {
  write(null);
}
