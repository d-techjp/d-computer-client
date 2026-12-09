/**
 * "Fly to cart": the product photo shrinks into a bubble where the shopper
 * clicked, then travels in a straight line into the cart and lands on the
 * thumbnail of its own cart line, which gives a small bump on arrival. It
 * answers "did it go in, and where?" without reading any text.
 *
 * Plain DOM + Web Animations API on purpose: the bubble lives for under a
 * second above everything, outside React's tree, so it can cross the page and
 * the drawer without any component knowing about it.
 *
 * Destinations, most precise first:
 *  1. `data-cart-line-thumb="<variantId>"` — the added line's photo in the
 *     desktop drawer (the drawer opens on click; the line is added
 *     optimistically, so it already exists when the bubble sets off).
 *  2. `data-cart-fly-target` — "bar" (phone bottom bar), then "header".
 */

const FALLBACK_TARGETS = ["bar", "header"] as const;
const BUBBLE_SIZE = 64;
const LIFT_MS = 220;
const FLY_MS = 520;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isOnScreen(rect: DOMRect): boolean {
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.right > 0 &&
    rect.bottom > 0 &&
    rect.left < window.innerWidth &&
    rect.top < window.innerHeight
  );
}

function firstOnScreen(selector: string): HTMLElement | null {
  for (const element of document.querySelectorAll<HTMLElement>(selector)) {
    if (isOnScreen(element.getBoundingClientRect())) return element;
  }
  return null;
}

function findTarget(variantId?: string | null): HTMLElement | null {
  if (variantId) {
    const line = firstOnScreen(`[data-cart-line-thumb="${CSS.escape(variantId)}"]`);
    if (line) return line;
  }
  for (const kind of FALLBACK_TARGETS) {
    const target = firstOnScreen(`[data-cart-fly-target="${kind}"]`);
    if (target) return target;
  }
  return null;
}

/**
 * An explicit image wins: a gallery holds several `<img>` and only the caller
 * knows which one is selected. Otherwise take the one on screen (Next/Image may
 * have picked a srcset entry).
 */
function imageUrlOf(source: HTMLElement, image?: string): string | undefined {
  if (image) return image;
  const img = source instanceof HTMLImageElement ? source : source.querySelector("img");
  return img?.currentSrc || img?.src;
}

function createBubble(url: string, x: number, y: number): HTMLDivElement {
  const bubble = document.createElement("div");
  bubble.setAttribute("aria-hidden", "true");
  Object.assign(bubble.style, {
    position: "fixed",
    left: `${x - BUBBLE_SIZE / 2}px`,
    top: `${y - BUBBLE_SIZE / 2}px`,
    width: `${BUBBLE_SIZE}px`,
    height: `${BUBBLE_SIZE}px`,
    backgroundImage: `url("${url}")`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundColor: "#fff",
    border: "2px solid #fff",
    boxShadow: "0 10px 26px rgb(0 0 0 / 0.25)",
    pointerEvents: "none",
    zIndex: "200",
    willChange: "transform, opacity, border-radius",
  });
  document.body.appendChild(bubble);
  return bubble;
}

function bump(target: HTMLElement) {
  target.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.18)", offset: 0.4 },
      { transform: "scale(0.96)", offset: 0.75 },
      { transform: "scale(1)" },
    ],
    { duration: 380, easing: "ease-out" },
  );
}

export function flyToCart(
  source: HTMLElement | null,
  options: { image?: string; variantId?: string | null } = {},
): void {
  if (!source || typeof window === "undefined" || prefersReducedMotion()) return;
  const url = imageUrlOf(source, options.image);
  if (!url) return;

  const from = source.getBoundingClientRect();
  const startX = from.left + from.width / 2;
  const startY = from.top + from.height / 2;
  // Start at the photo's size so the bubble reads as "this item", then condense.
  const startScale = Math.min(from.width, from.height, 240) / BUBBLE_SIZE;
  const bubble = createBubble(url, startX, startY);

  const lift = bubble.animate(
    [
      { transform: `scale(${startScale})`, opacity: 0.35, borderRadius: "8px" },
      { transform: "scale(1)", opacity: 1, borderRadius: "9999px" },
    ],
    { duration: LIFT_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
  );

  // The destination is measured only now: on desktop the drawer is still
  // sliding in, and its new line still scrolling into view, at click time.
  lift.onfinish = () => {
    const target = findTarget(options.variantId);
    if (!target) {
      bubble.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 }).onfinish = () =>
        bubble.remove();
      return;
    }

    const to = target.getBoundingClientRect();
    const dx = to.left + to.width / 2 - startX;
    const dy = to.top + to.height / 2 - startY;
    const isLine = target.hasAttribute("data-cart-line-thumb");
    // Landing on a cart line: shrink to its thumbnail and take its rounded
    // corners, so the bubble visibly *becomes* that photo. On an icon: shrink away.
    const endScale = isLine ? Math.min(to.width, to.height) / BUBBLE_SIZE : 0.2;

    const fly = bubble.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 1, borderRadius: "9999px" },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${endScale})`,
          opacity: isLine ? 1 : 0.3,
          borderRadius: isLine ? "16px" : "9999px",
        },
      ],
      { duration: FLY_MS, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" },
    );
    fly.onfinish = () => {
      bubble.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 }).onfinish = () =>
        bubble.remove();
      bump(target);
    };
  };
}
