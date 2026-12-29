# d-computer-client (storefront)

Online store for D-Tech (computers / electronics, Japan). **Japanese only**, no locale prefix in URLs
(`/products`, `/cart`…). Old `/ja/*` and `/vi/*` URLs are 301-redirected by `proxy.ts`.
Data comes from the NestJS backend `../d-computer-service`. The admin back-office is `../d-computer-admin-client`.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Zustand 5 · Axios · Zod 4 · CVA.

## Commands

```bash
npm run dev        # :3000
npm run lint && npx tsc --noEmit && npm test && npm run build   # run before reporting done
npm test           # vitest, `src/**/*.test.ts` (logic only, no browser)
npm run sync:openapi   # refresh src/test/openapi.client.json from ../d-computer-service
```

`.env.local`: `API_BASE_URL=http://localhost:3030/api/v1` (server-side only). The current API contract
is `../d-computer-service/openapi/openapi.client.yaml`; the copies in this repo's `openapi/` are stale.

## Architecture

```
src/
├── app/                 # routing + composition. page.tsx is a Server Component calling server/services
├── app/api/**/route.ts  # BFF: validate (zod) → backendFetch → parse schema → return JSON
├── features/<feature>/  # articles, cart, catalog, checkout, home, layout, products, search
│   ├── api/             # *.schema.ts (zod, shared server+client), *.repository.ts (browser → /api)
│   ├── components/ hooks/ store/ types.ts
├── server/              # "server-only": lib/backend-fetch.ts, services/*.service.ts
├── lib/api/             # client.ts = the ONLY axios instance, errors.ts (ApiError), envelope.ts
├── lib/format/          # currency, date, interpolate
├── components/ui/       # primitives: Button (CVA), icons, pagination, quantity-stepper
├── i18n/                # dictionaries/ja.ts (all copy), get-dictionary (server-only), provider
├── hooks/               # shared hooks
└── proxy.ts             # Next 16 middleware: 301s legacy /ja/* and /vi/* URLs
```

**Two data paths:**
- Server Component → `server/services/*` → `backendFetch()` calls the backend directly (`no-store` by
  default; reference data such as categories/brands passes `next: { revalidate }`).
- Client Component → `features/*/api/*.repository.ts` → `apiClient` → `/api/*` (route handler) → backend.
  The browser **never** calls the backend directly.

**Auth:** the session is the backend JWT in the httpOnly cookie `dcs_session` (page JS never sees
the token). In production nginx sends `/api/*` straight to NestJS, which sets/reads the cookie
itself; in dev the `/api/auth/*` + `/api/users/me` route handlers do the same and
`optionalAuthorization` turns the cookie into a Bearer header. `features/auth/store/auth.store` asks
`/users/me` once per page load. Login/register/Google need a Cloudflare Turnstile token
(`NEXT_PUBLIC_TURNSTILE_SITE_KEY`; Google button needs `NEXT_PUBLIC_GOOGLE_CLIENT_ID`).

**Main flows:** the cart lives on the backend (`cartId` is persisted in `cart.store`, with
`skipHydration` + rehydrate in an effect). Checkout (`checkout-flow.tsx`): COD creates the order
immediately; Stripe creates a session → redirects to Stripe → returns to
`/checkout/success?session_id=` → `stripe-payment-result.tsx` syncs the session. A cancelled
payment returns to `?payment=cancelled`. Prices are JPY integers, tax included.

## Rules

Detailed rules live in `.claude/rules/` (auto-loaded):
`server-client-boundary.md` · `data-and-state.md` · `ui-and-i18n.md` · `file-size.md`.

## Deploy

Pushing `main` triggers GitHub Actions: build Docker image (`output: standalone`) → VPS
`docker compose up -d d-computer-client` (prod port 5000). **Pushing main deploys to production**, so
ask before pushing.
