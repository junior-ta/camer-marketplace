# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Camer-Market

E-commerce site selling imported African products to customers in the USA. Planning to go live and start selling in 2027. Repo folder: `camer-marketplace`.

## Stack
- Next.js 16 (App Router, Turbopack), React 19, TypeScript
- next-auth v5 beta (Credentials, JWT sessions, custom `users` table; NOT Supabase Auth)
- Supabase (Postgres, RLS, Storage) — free tier, cold starts are slow
- Stripe Checkout (hosted) + webhooks, apiVersion `2026-02-25.clover`
- Zod v4, bcryptjs (cost 12), shadcn/ui (card, button, input, label, badge, dialog, separator, sheet, avatar, dropdown-menu, sonner), lucide-react
- Docker (Dockerfile + docker-compose; needs `output: "standalone"` in next.config.ts — not yet added)
- Dev env: Windows + PowerShell, VS Code

## Commands
- `npm run dev` → `next dev --port 3002` (port 3000 is occupied on the dev machine)
- `stripe listen --forward-to localhost:3002/api/stripe --events checkout.session.completed,checkout.session.expired`
- `npm run lint`, `npm run build`, `npm audit`; type check only: `npx tsc --noEmit`; one file: `npx eslint "app/page.tsx"`
- There is no test framework or test suite. Verify with lint, type check, build and manual testing.
- README.md is mostly create-next-app boilerplate (its port 3000 is wrong here).
- PowerShell: no `&&`; quote paths with parentheses, e.g. `"app/(auth)/login"`

## Environment variables (`.env.local`, never commit; template in `.env.example`, `lib/env.ts` is meant to validate them, but nothing imports it, so the check never runs)
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, NEXTAUTH_SECRET, NEXTAUTH_URL (must match dev port 3002), STRIPE_SECRET_KEY, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET, ADMIN_EMAILS (comma-separated), RESEND_API_KEY, ALERT_EMAIL, optional EMAIL_FROM.

## Architecture
- The homepage and product pages are server components (`app/page.tsx`, `app/products/[id]/page.tsx`) that read from `lib/catalog.ts` and pass data to `components/HomePage.tsx` and `components/ProductDetail.tsx`. Other pages are client components that fetch from `app/api/*`. The browser never queries Supabase directly. Catalog reads use the anon `supabase` client (RLS applies); all other data routes use `supabaseAdmin`, which bypasses RLS, so each of those routes must do its own auth and ownership check (`.eq("user_id", token.id)`).
- Catalog data is cached for 60 seconds. Call `refreshCatalog()` in any server code that changes products, prices, stock or categories, or the shop shows old data. Cart and checkout must read live data, never `lib/catalog.ts`.
- Show product photos with `components/ProductImage.tsx`. Only photos in our own storage bucket are displayed (also enforced in `next.config.ts` and the CSP); others show "No image".
- `proxy.ts` protects only `/cart`, `/checkout`, `/orders`. `/admin` is not covered: the page redirects client-side, and the real protection is `isAdmin(req)` in each admin API route.
- The cart lives in the DB. `CartContext` mirrors it in the client, so only logged-in users have a cart. Quantity changes and removals show at once and save in the background (rolled back if the server refuses); call `waitForSaves()` before anything that reads the cart from the DB, as checkout does.
- The homepage filters (`search`, `category`, `minPrice`, `maxPrice`, `inStock`, `sort`, `pages`) live in the URL. The component only changes the URL and the server sends the results. Options and defaults are in `lib/productFilters.ts` (safe for client and server); the search, filter and sort controls are in `components/ShopToolbar.tsx`.
- Homepage motion (category carousel, shipping ticker, fading dot, menus) is CSS in `globals.css` and is reduced when the visitor's system turns animations off. The dev machine's Windows has animations off, so test with them on. Use `components/Arrows.tsx` for every arrow, and `useCloseOutside` for hand-made menus.
- `app/layout.tsx` loads the categories and passes them to `Navbar` and `Footer`, so menus follow the `categories` table. Never hard-code category lists. The `other` category is for misfit products: `lib/catalog.ts` hides it from shoppers, while the admin form still offers it. Category pictures are 900x1200 and set by hand in the database (no admin page yet).
- Policy pages (`/shipping-policy`, `/privacy`, `/terms`) use `components/PolicyPage.tsx`. Returns are a section of the terms. `/privacy` describes what the code does: update it when adding analytics, email or other services.
- Emails to the owner go through `emailOwner()` in `lib/email.ts` (Resend, plain text, sent after the response, never throws): new orders, contact messages, and the webhook's order, address and stock problems. Give repeatable events a `onceKey`. Customer emails need a verified domain and EMAIL_FROM first.
- Pages that need a login must wait while `useSession()` is `"loading"`, and use `ready` from `useCart()` before treating the cart as empty; otherwise a refresh redirects.
- Password reset (`lib/passwordReset.ts`): a signed link, nothing stored. The signature covers the current password hash, so a link dies once the password changes. Changing NEXTAUTH_SECRET also ends all links and sessions.
- Order status transitions live in `lib/orderStatus.ts` (API and admin pages). Cancelling an order does not restock items or refund the payment.
- The DB schema, RLS policies and SQL functions exist only in Supabase; the repo only holds SQL for later changes, in `supabase/` (git-ignored and kept local on purpose, like `docs/`; never commit either), run by hand in the SQL Editor.
- Product admin: validation is shared in `lib/productInput.ts`. Stock only changes through `/stock` as a +/- amount with a compare-and-swap update, never through the edit form, so a sale is not overwritten. New photos must come from our storage bucket and are resized in the browser. Products are hidden (`is_active`), not deleted, because past orders use their details.

## Project structure
- `proxy.ts` (root): rate limiting + route protection (Next 16 rename of middleware)
- `next.config.ts`: security headers (CSP, HSTS, X-Frame-Options, etc.), image remotePatterns (our storage bucket only)
- `lib/`: `supabase.ts` (`supabase` anon, `supabaseAdmin` service role), `auth.ts`, `admin.ts` (`isAdmin(req)`), `env.ts`
- `components/`: Navbar, Footer, PolicyPage, CartContext (`useCart`), ProductCard, StockBadge, Skeleton, SessionProvider, `ui/` (shadcn)
- `app/layout.tsx`: SessionProvider > CartProvider > Navbar + children + sonner Toaster
- Pages: `/`, `/shipping-policy`, `/privacy`, `/terms`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/products/[id]`, `/cart`, `/checkout`, `/checkout/success`, `/checkout/cancel`, `/orders`, `/orders/[id]`, `/contact`, `/admin/orders`, `/admin/orders/[id]` (receipt, buyer, address, payment), `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, plus `not-found`, `error`, `global-error`
- API: `auth/[...nextauth]`, `auth/register`, `auth/forgot-password`, `auth/reset-password`, `products`, `products/[id]`, `categories`, `cart`, `cart/[id]`, `checkout`, `checkout/cancel`, `stripe` (webhook), `orders`, `orders/[id]`, `contact`, `admin/orders`, `admin/orders/[id]`, `admin/products`, `admin/products/[id]`, `admin/products/[id]/stock`, `admin/check`, `admin/upload`

## Critical gotchas
- Next 16: file is `proxy.ts`, export `async function proxy(req)`. Not `middleware.ts`.
- Zod v4: use `error.issues` (not `.errors`); path keys are `PropertyKey`, guard symbols.
- No Supabase Auth → `auth.uid()` is unusable in RLS; FKs point to `users(id)`, not `auth.users`. All writes go through API routes with `supabaseAdmin`.
- `supabaseAdmin` only in server code. Never import in client components.
- `useSearchParams()` requires a `<Suspense>` boundary.
- Never call `router.push` during render; use `useEffect`.
- `app/api/auth/[...nextauth]/route.ts` must exist.
- After deleting or moving a page, `npm run build` can fail on stale generated types in `.next/dev/types`. Stop the dev server, delete that folder and rebuild.
- The dev server can miss a newly created route and return an HTML 404 for it, even after a restart (stale Turbopack cache). Re-save the route file, or stop the server and delete `.next/dev`. Check new routes on port 3002, not only in a production build.
- Supabase joined-row typing: cast via `unknown`.
- Stripe webhook must read the raw body and verify with `constructEvent`.
- Rate limiter must not count NextAuth's internal calls; only credentials callback (5/min) is limited and redirects to `/login?error=rate_limited`.

## Conventions
- Every route: try/catch, Zod-validate input first, identity from `getToken()` (never from request body), prices from DB (never from client).
- Admin routes call `isAdmin(req)` (ADMIN_EMAILS).
- Errors: inline on forms (login shows inline box); toasts via sonner (1s default set in `app/layout.tsx`; errors usually pass `duration: 2500`).
- Styling: hand-written inline style objects, forest green #123d28 (buttons, headings, footer), amber #f6a429 accents, link/price green #006b35, cream bg #fffaf1, Inter with Libre Baskerville for large headings (`.display-font`), pill buttons, radius 16–20. Responsive classes in globals.css: `.detail-grid .cart-grid .checkout-grid .contact-grid .page-padding .footer-grid .hero .depth-stage`.
- Loading states use Skeleton components.
- Annotate code with explanatory comments. Work one step at a time and explain what each change does.

## Database (Supabase)
Tables: `users, categories, products, cart_items, orders, order_items, contact_messages, stock_reservations`.
- RLS on all tables: products/categories public read; contact_messages public insert; everything else service_role only.
- `update_updated_at` triggers, indexes on hot columns.
- Functions: `decrement_stock_atomic`, `reserve_stock_atomic` (both use `FOR UPDATE` row locks), `release_expired_reservations`.
- Storage bucket `product_images`: public read, service-role writes.

## Checkout flow
1. `/checkout` → `POST /api/checkout`: auth, read cart from DB, close the user's earlier reservations and expired ones on the same products, `reserve_stock_atomic` (12-min hold, `RESERVATION_MINUTES`; refusal returns 409 with an `unavailable` list), create Stripe session with DB prices; metadata has user_id and the temporary reservation id, never the cart (500-character limit per value); `cancel_url` carries `?session_id={CHECKOUT_SESSION_ID}`.
2. Cancel → `/checkout/cancel` calls `/api/checkout/cancel` to release the reservation.
3. Webhook `checkout.session.completed`: read the paid products from Stripe's line items (`product_data.metadata.product_id`), create order + order_items, confirm reservation, `decrement_stock_atomic`, clear cart. Stripe repeats events, and a thrown error makes it retry, so every step must be safe to run twice: one order per `stripe_session_id`, fixed `order_items` ids, and only the run that confirms the reservation touches stock and cart. Failed item saves log ORDER ALERT. `checkout.session.expired`: release reservation.
4. Admin moves orders through statuses via `PATCH /api/admin/orders/[id]` (transition rules enforced).

Shipping and tax: one flat rate per order, set in `lib/shipping.ts` and shared by the API and UI. `products.shipping_options` is no longer used. Stripe collects a US address and Stripe Tax adds sales tax (needs setup in the Stripe dashboard, or session creation fails). The webhook saves name, address, shipping and tax on `orders` (columns from `supabase/001_order_shipping_and_tax.sql`) after inserting the order, and logs SHIPPING ALERT if that fails.

Reservations (`lib/reservations.ts`): Stripe pages stay payable for at least 30 minutes, longer than our hold. Always free stock through these helpers, which expire the Stripe session first; setting `status = 'released'` directly can let two people buy the same last item. Cleanup is the pg_cron job in `supabase/002_schedule_reservation_cleanup.sql`, which waits 20 minutes past expiry for this reason. Do not schedule `release_expired_reservations()`.

## Security layers
Security headers + CSP; rate limiting in `proxy.ts`; route protection (`/cart`, `/checkout`, `/orders`); Zod validation; bcrypt; RLS; parameterized Supabase queries; server-side pricing and stock; verified Stripe webhooks; admin allowlist.

## Status
Phases 1–9 done (auth, catalog, cart, Stripe checkout, orders, contact, admin, reservations, responsive, loading/error states, env config).

## Known issues (found 2027-01-01; remove when fixed)
- `npm run lint` has one error: set-state-in-effect in `components/Navbar.tsx`.

## Remaining / TODO
- Docker production build: add `output: "standalone"`, fix compose port.
- Deploy (e.g. Vercel), smoke test, register production Stripe webhook, switch to live keys.
- In-memory rate limiter isn't serverless-safe → Upstash Redis.
- Registration does not verify email ownership, and admin rights depend only on the email, so admin emails must be registered before launch.
- Emails to customers (order confirmation, password reset): need a verified domain in Resend.
- Password reset emails reach only the Resend account's own address until a domain is verified.
- Changing a password does not sign out other devices (JWT sessions).
- The second Chin Chin photo is still a starter stock photo.
- After launch, only when the owner asks: size and color options (clothing, shoes, wigs). Plan: each option has its own stock and optional price; products without options stay as they are. Touches the database, cart, reservations, checkout, webhook, order pages, emails and product admin.
- Fix the setState-in-effect lint error in Navbar.
