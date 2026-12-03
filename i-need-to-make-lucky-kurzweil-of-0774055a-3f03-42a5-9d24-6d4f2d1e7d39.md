# Build Spec — Supplements & Gym Gear Store (Next.js 16 + TypeScript)

> This document is self-contained. It depends on no other repository. Brand name, logo, colors and fonts are **placeholders** that will be set later, so never hard-code them outside the config files named below.

---

## 0. Instructions for the agent building this

1. **Next.js 16 has breaking changes.** Before you write any code, read the guides in `node_modules/next/dist/docs/`. Check in particular: App Router, `proxy.ts` (replaces `middleware.ts`), caching (`"use cache"` / cacheComponents, `revalidateTag`, `revalidatePath`), `after()` from `next/server`, metadata, `sitemap.ts`/`robots.ts`. When this spec and the docs disagree, follow the docs.
2. **Use TypeScript only** (`.ts`/`.tsx`) with `strict: true`. There are no `.js` files except config files that must be `.mjs`.
3. Build in the order of the phases in §14. **Each phase must pass its acceptance checks before you start the next one.**
4. Keep code in its layer:
   - **DB layer** (`server/db`): the schema and connection, and nothing else.
   - **Services** (`server/modules/*/service.ts`): the business logic. Only this layer touches the DB.
   - **Routes** (`server/modules/*/routes.ts`): HTTP only, with zod validation, and they call services.
   - **UI:** server components read data through services; client components call the API.
5. **Money** is an integer number of whole currency units (EGP). Never use floats for money.
6. Every user-facing string comes from the i18n dictionaries (§9). Never write raw text into JSX.
7. Every color, radius and shadow comes from the CSS tokens (§10).
8. Commit after each phase.

---

## 1. Product summary

A bilingual (English + Arabic/RTL) online store for **sports supplements and gym gear** in Egypt. Customers check out as guests and pay **cash on delivery**. The delivery fee depends on the governorate. An admin dashboard manages the catalog, orders and content.

**Main features:**
- Catalog with brands, categories, **goals** (muscle gain, weight loss, …), and **flavor × size variants**.
- **Supplement Facts** (nutrition per serving) and **price per serving**.
- **Compare two products** side by side, with the better value highlighted.
- **Bundles / stacks:** several variants sold together at one price.
- Guest checkout with promo codes, delivery zones, a free-shipping threshold, and protection against duplicate orders.
- **Order tracking page.**
- **WhatsApp alert to the store owner only** when a new order arrives (free, through the CallMeBot API). Customers are **never** messaged automatically. They tap a button that opens WhatsApp to the owner with their order already written.
- Admin dashboard:
  - Content: products, categories, brands, goals, bundles, banners, homepage editor, promo codes, delivery zones, settings.
  - Sales: orders, overview statistics.
  - WhatsApp alert settings.
  - Roles: owner and staff.

**Not included** (do not build): customer accounts, online payment, product reviews/star ratings, multiple currencies, marketing messages.

---

## 2. Tech stack & hosting

| Area | Choice |
|---|---|
| Framework | Next.js 16, **App Router**, React 19, TypeScript strict |
| Hosting | **Vercel** (everything; no other server). Region `fra1`. |
| Database | **External Neon Postgres** reached through its remote connection string (`DATABASE_URL`, pooled `-pooler` host, `sslmode=require`) |
| ORM / migrations | Drizzle ORM + drizzle-kit, driver `pg` (`Pool`), pool attached with `attachDatabasePool` from `@vercel/functions` |
| API | **Hono** app mounted at `app/api/[[...route]]/route.ts` (`hono/vercel` handle), validation with **zod** + `@hono/zod-validator` |
| Styling | **SCSS modules** + one global tokens file. No Tailwind. |
| UI primitives | `@radix-ui/react-select`, `@radix-ui/react-dialog` (only where needed) |
| Client state | **Zustand** with `persist` (localStorage) for cart, wishlist, compare |
| Motion | `lenis` (smooth scroll), `gsap` (section reveals). Respect `prefers-reduced-motion`. |
| Images | **Cloudinary**: signed direct uploads from the admin, `next/image` with a Cloudinary loader |
| Email | **Resend** (new-order email to the store; confirmation email to the customer if they gave an email) |
| Admin auth | `jose` JWT (HS256) in an httpOnly cookie, passwords hashed with `bcryptjs` |
| WhatsApp alerts | **CallMeBot** HTTP API (free, sends only to numbers that registered with it) |
| Tests | **Vitest** for unit tests |
| Lint | ESLint (next config) + `tsc --noEmit` |

**Environments:**
- **Production** = Vercel Production + Neon branch `main`.
- **Preview/Development** = Vercel Preview + Neon branch `preview`.
- Local dev uses the **preview** Neon URL in `.env.local`. There is no local Postgres and no separate test database.

**Build command on Vercel** (`vercel-build` script): `drizzle-kit migrate && next build`.

---

## 3. Environment variables

| Name | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | all | Neon pooled connection string (different per environment) |
| `ADMIN_JWT_SECRET` | all | at least 32 random chars, signs admin JWTs |
| `CLOUDINARY_URL` | all | `cloudinary://key:secret@cloud` |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD` | all | cloud name for the browser and the image loader |
| `RESEND_API_KEY` | all | email |
| `MAIL_FROM` | all | e.g. `Store <orders@domain>` |
| `STORE_EMAIL` | all | inbox that receives new-order emails |
| `NEXT_PUBLIC_SITE_URL` | all | canonical origin, e.g. `https://example.com` |
| `NEXT_PUBLIC_INDEXABLE` | prod=`true` | allow search engines to index the site only in production |

The CallMeBot keys are **not** env vars. They are kept in the DB (`store_settings.whatsapp`), so the owner can change them from the dashboard. Provide a `.env.example` with every name and empty values.

---

## 4. Folder structure

```
app/
  [locale]/                      # 'en' | 'ar'
    layout.tsx                   # <html lang dir>, fonts, header/footer, drawers, providers
    page.tsx                     # homepage (sections from CMS)
    products/page.tsx            # all products listing
    products/[slug]/page.tsx     # product detail
    categories/page.tsx
    categories/[slug]/page.tsx
    brands/page.tsx
    brands/[slug]/page.tsx
    goals/[slug]/page.tsx
    bundles/page.tsx
    bundles/[slug]/page.tsx
    offers/page.tsx
    compare/page.tsx             # ?a=slug&b=slug
    checkout/page.tsx
    checkout/success/page.tsx
    track/page.tsx               # form: order number + phone
    track/[number]/page.tsx      # ?t=lookupToken
    not-found.tsx
  admin/                         # admin UI is NOT under [locale]; it has its own en/ar toggle
    login/page.tsx
    (dash)/layout.tsx            # guard + sidebar shell
    (dash)/page.tsx              # overview
    (dash)/products/page.tsx, products/new/page.tsx, products/[id]/page.tsx
    (dash)/categories/page.tsx, brands/page.tsx, goals/page.tsx
    (dash)/bundles/page.tsx, bundles/[id]/page.tsx
    (dash)/orders/page.tsx
    (dash)/banners/page.tsx, home/page.tsx
    (dash)/promos/page.tsx, delivery/page.tsx      # owner only
    (dash)/settings/page.tsx, whatsapp/page.tsx    # owner only
  api/[[...route]]/route.ts      # Hono mount (GET, POST, PUT, PATCH, DELETE)
  sitemap.ts
  robots.ts
  llms.txt/route.ts
  manifest.ts
proxy.ts                         # locale rewrite + admin cookie presence check
config/site.ts                   # ALL brand/locale constants (see §10)
styles/tokens.scss, styles/globals.scss, styles/_mixins.scss
lib/
  i18n/{index.ts,en.ts,ar.ts}
  money.ts  phone.ts  wa-link.ts  compare.ts  per-serving.ts  slug.ts
  seo.ts                         # JSON-LD builders
  store/{cart.ts,wishlist.ts,compare.ts,ui.ts}   # zustand slices
  api-client.ts                  # typed fetch wrapper for /api
components/
  store/ (header, footer, product-card, listing, filters, gallery, variant-picker,
          supplement-facts, compare-tray, compare-table, cart-drawer, wishlist-drawer,
          search-overlay, bundle-card, sections/*)
  admin/ (ui kit: button, input, select, dialog, drawer, table, toast, confirm,
          image-uploader, taxonomy-page, variant-grid, nutrition-editor, home-preview)
server/
  app.ts                         # Hono root: mounts module routers, error handler
  db/{index.ts,schema.ts,migrations/,seed.ts,create-admin.ts}
  shared/{commerce.ts,order-status.ts,search.ts,errors.ts,auth.ts,revalidate.ts}
  modules/
    catalog/ products/ categories/ brands/ goals/ bundles/
    orders/ promos/ delivery/ settings/ banners/ home/
    uploads/ stats/ auth/ notify/ alerts/ seo/
    (each: routes.ts, service.ts, dto.ts, schemas.ts [zod])
scripts/import-products.ts       # JSON/CSV catalog importer (dry-run supported)
tests/                           # vitest unit tests
```

---

## 5. Database schema (Drizzle, Postgres)

These conventions apply to every table unless the table says otherwise:
- `id uuid pk default gen_random_uuid()`.
- `created_at timestamptz default now()` and `updated_at timestamptz default now()`, updated in the services.
- Catalog tables have `deleted_at timestamptz null` (soft delete). Every public query filters `deleted_at is null`.
- Bilingual text uses pairs: `title` + `title_ar`. If the Arabic value is empty, show the English one.
- Money is an `integer`.

### Enums
- `product_type`: `supplement | gear | apparel | accessory`
- `product_form`: `powder | capsule | tablet | liquid | bar | other`
- `order_status`: `pending | confirmed | shipped | out_for_delivery | delivered | cancelled`
- `order_item_kind`: `variant | bundle`
- `promo_type`: `percent | fixed`
- `admin_role`: `owner | staff`
- `alert_status`: `pending | sent | failed`

### Tables

**categories**
- Columns:
  - `slug` (unique)
  - `title`, `title_ar`, `intro`, `intro_ar`
  - `image`, `image_public_id`
  - `parent_group` (text: `supplements | gear`, used for the menu)
  - `sort_order int`, `is_active bool default true`
- Seed: Protein, Creatine, Pre-workout, Mass gainers, Amino & BCAA, Vitamins & health, Fat burners, Bars & snacks, Shakers & bottles, Belts & support, Gloves & straps, Bags, Apparel, Accessories.

**brands**
- `slug` (unique)
- `name`, `name_ar`, `tagline`, `tagline_ar`, `story`, `story_ar`
- `logo`, `logo_public_id`, `country`
- `sort_order`, `is_active`

**goals**
- Columns:
  - `slug` (unique)
  - `title`, `title_ar`, `intro`, `intro_ar`
  - `icon` (string key), `image`
  - `sort_order`, `is_active`
- Seed: muscle-gain, weight-loss, energy-performance, recovery, endurance, general-health.

**products**
- Identity: `slug` (unique), `type product_type`, `form product_form null`, `category_id → categories`, `brand_id → brands null`.
- Copy: `title`, `title_ar`, `subtitle`, `subtitle_ar`, `description`, `description_ar`, `ingredients`, `ingredients_ar`, `how_to_use`, `how_to_use_ar`, `warnings`, `warnings_ar`, `badge`, `badge_ar`.
- Servings: `serving_size_text`, `serving_size_text_ar` (e.g. "1 scoop (33 g)"), `servings_per_container int null`.
- Structured data:
  - `nutrition jsonb default []`: an array of `{ key: NutritionKey, amount: number, unit: 'g'|'mg'|'kcal'|'mcg'|'IU' }`.
  - `specs jsonb default []`: an array of `{ label, label_ar, value, value_ar }` (for gear).
- Flags and order: `is_vegan bool`, `is_imported bool`, `is_featured bool`, `is_active bool default true`, `sort_order`.
- Indexes: `(category_id)`, `(brand_id)`, `(is_active, deleted_at)`.

`NutritionKey` (fixed list in `lib/compare.ts`, with a label and a better-direction for each):
`calories, protein, carbs, sugar, fat, saturated_fat, fiber, sodium, bcaa, leucine, glutamine, creatine, caffeine, beta_alanine, citrulline, l_carnitine`.

**product_goals**: `product_id`, `goal_id`. Primary key `(product_id, goal_id)`.

**product_images**: `product_id`, `url`, `public_id`, `alt`, `alt_ar`, `sort_order`.

**variants**
- `product_id`, `sku` (unique)
- `flavor`, `flavor_ar` (null for unflavored items or gear)
- `size`, `size_ar` (e.g. "2 lb", "5 lb", "M", "L")
- `color`, `color_ar` (gear, nullable)
- `servings int null` (overrides the product value)
- `price int`, `compare_at int null`
- `stock int null` (null = unlimited)
- `best_before date null`
- `sort_order`, `is_active`
- Unique `(product_id, flavor, size, color)`.

**bundles**: `slug` (unique), `title`, `title_ar`, `description`, `description_ar`, `image`, `image_public_id`, `price int`, `is_active`, `sort_order`, `deleted_at`.

**bundle_items**: `bundle_id`, `variant_id`, `qty int (1–10)`. Primary key `(bundle_id, variant_id)`.
- A bundle's "worth" is `Σ(variant.price × qty)`. The saving shown is worth minus `bundle.price`.
- A bundle is in stock only when every item it contains has enough stock.

**promo_codes**: `code` (unique, stored uppercase), `type promo_type`, `value int`, `min_subtotal int default 0`, `expires_at timestamptz null`, `usage_limit int null`, `used_count int default 0`, `is_active`.

**delivery_zones**: `name`, `name_ar`, `fee int`, `days_min int`, `days_max int`, `is_active`, `sort_order`. Seed all 27 Egyptian governorates (Cairo, Giza, Alexandria, … Aswan) with a fee and days for each.

**orders**
- Keys: `number` (unique, `{ORDER_PREFIX}{6 digits}`), `idempotency_key uuid` (unique), `lookup_token` (32-byte random, base64url).
- State: `status order_status default 'pending'`, `payment text default 'cod'`.
- Customer: `customer_name`, `phone`, `email null`.
- Address: `zone_id`, `governorate`, `governorate_ar`, `city`, `address`, `landmark null`, `notes null`.
- Money: `subtotal`, `discount`, `delivery_fee`, `total`, `promo_code null`.
- Delivery: `delivery_days_min`, `delivery_days_max`, `courier null`, `tracking_note null`.
- `status_history jsonb default []`: an array of `{status, at, by}`.
- Index: `(status, created_at desc)`, `(phone)`.

**order_items**
- `order_id`, `kind order_item_kind`
- `variant_id null`, `bundle_id null`, `sku null`
- `title`, `title_ar`, `option_label`, `option_label_ar` (e.g. "Chocolate · 5 lb")
- `image`, `unit_price int`, `qty int (1–20)`
- `components jsonb null`: for bundles, a snapshot of `[{variant_id, sku, title, option_label, qty}]`.

**admin_users**: `email` (unique), `name`, `password_hash`, `role admin_role`, `token_version int default 0`, `is_active`.

**login_attempts**: `email`, `ip`, `created_at`. Index `(email, created_at)`.

**store_settings**: a single row with `id = 1`.
- Store and contact: `store_name`, `store_name_ar`, `whatsapp_number` (the owner's public number for wa.me buttons), `phone`, `email`.
- Social links: `instagram`, `facebook`, `tiktok`.
- Announcements: `announcements text[]`, `announcements_ar text[]`.
- Shipping: `free_shipping_threshold int default 1500`.
- `home jsonb`: homepage CMS (§7.1).
- `whatsapp jsonb` (§8). It has this shape:
  `{ alertsEnabled: boolean, recipients: [{label, phone, apiKey}], ownerAlertTemplate: string, customerMessageTemplate: {en, ar}, productQuestionTemplate: {en, ar} }`

**banners**
- Copy: `eyebrow`, `eyebrow_ar`, `title`, `title_ar`, `text`, `text_ar`, `cta`, `cta_ar`.
- Target: `target_type` (`product | category | goal | bundle | url`), `target_value`.
- Image: `image`, `image_mobile null`, `public_ids text[]`.
- Display: `tone` (`light | dark`, controls text contrast only), `sort_order`, `is_active`.

**owner_alerts** (outbox)
- `order_id null`, `recipient_label`, `recipient_phone`
- `body text`, `status alert_status default 'pending'`
- `attempts int default 0`, `last_error text null`, `sent_at timestamptz null`
- Index `(status, created_at)`.

---

## 6. Business rules (implement in `server/shared/*` and test them)

### 6.1 Pricing (`commerce.ts`, pure functions)
1. `subtotal = Σ(unit_price × qty)`. Prices always come from the **DB**, never from what the client sends.
2. **Promo:**
   - It is valid only if all of these hold: it is active; it has not expired (`now < expires_at` or no expiry); it is under its usage limit (`used_count < usage_limit` or no limit); and `subtotal >= min_subtotal`.
   - The discount is worked out as follows:
     - `percent`: `floor(subtotal × value / 100)`.
     - `fixed`: `min(value, subtotal)`.
3. **Delivery:** the fee is `zone.fee`. It becomes `0` if `subtotal − discount >= free_shipping_threshold`.
4. `total = subtotal − discount + delivery_fee`.
5. The response from `quote()` (used by checkout to preview, and again when the order is placed) is `{subtotal, discount, deliveryFee, total, freeShippingRemaining, promoError?}`.

### 6.2 Placing an order (`orders/service.ts#create`), in one DB transaction
1. Require the `Idempotency-Key` header (a UUID). If an order already has that key, return that order, whatever the rest of the request says. If two requests race and the unique index rejects the second, load and return the existing order.
2. Validate the input (zod):
   - Name: 2–80 chars.
   - Phone: matches `^01[0125]\d{8}$` after removing spaces, `+20` and `0020`.
   - Zone must exist and be active.
   - City: 2–60 chars. Address: 5–200 chars.
   - Optional fields: email, landmark, notes (up to 500 chars).
   - Items: 1–30 lines, qty 1–20.
3. Load the variants and bundles, and **lock their variant rows** (`SELECT … FOR UPDATE`). Reject the order with `409 OUT_OF_STOCK` and the lines that failed if any of these is true:
   - an item is inactive or deleted;
   - an item's stock is below the qty ordered (for a bundle, check each component's stock against qty × the bundle's qty);
   - a variant id is unknown.
4. Price everything on the server (§6.1). If there is a promo, recheck it and add 1 to `used_count`, in the same statement with a `where used_count < usage_limit` guard.
5. Take the stock away from each variant (bundles take it from each component). `null` stock is never changed.
6. Insert the order and its items (snapshot of titles, options, images and prices), plus `status_history = [{pending, now, 'customer'}]`, and one **`owner_alerts` row for each enabled recipient** (§8).
7. Commit. Then use `after()` to send the alerts and the emails, so the customer never waits for them.
8. Return `{number, lookupToken, total}`. The client keeps `lookupToken` in sessionStorage for the success page.

### 6.3 Order status (`order-status.ts`)
Allowed transitions:
- `pending` → `confirmed`, `cancelled`
- `confirmed` → `shipped`, `cancelled`
- `shipped` → `out_for_delivery`, `delivered`, `cancelled`
- `out_for_delivery` → `delivered`, `cancelled`
- `delivered` and `cancelled` are final.

Cancelling puts the stock back for every line, including bundle components, and takes 1 off `used_count` of the promo if the order used one. Every change appends to `status_history` with the admin's id. An invalid transition returns `422 INVALID_TRANSITION`.

### 6.4 Per-serving & compare (`lib/per-serving.ts`, `lib/compare.ts`)
- `servings = variant.servings ?? product.servings_per_container`.
- `pricePerServing = round(price / servings, 2)`. Show it only when servings is known and greater than 0.
- `proteinPerServing` comes from `nutrition` (the `protein` key).
- `NUTRITION_META[key] = { label, labelAr, unit, better: 'higher' | 'lower' | 'none' }`. The defaults are:
  - `higher`: protein, bcaa, leucine, creatine, fiber.
  - `lower`: sugar, saturated_fat, sodium.
  - `none`: calories, carbs, fat, caffeine, the rest.
- `compareRows(a, b)` returns `[{key, label, aValue, bValue, winner: 'a'|'b'|'tie'|null}]`. The rows cover price, price per serving, servings, serving size, each nutrition key present in either product, flavors, sizes, form, goals, brand, origin (imported), vegan, in stock, and gear specs.
- The winner rules:
  - A row with a direction compares numbers only.
  - If either value is missing, `winner = null`.
  - Price per serving: lower wins.

### 6.5 Search (`search.ts`)
- **Normalize** the text, both when building the index and when querying:
  - lowercase it and trim spaces;
  - strip Arabic diacritics and tatweel;
  - `أ إ آ` → `ا`, `ة` → `ه`, `ى` → `ي`;
  - Arabic-Indic digits → Latin digits.
- **Match** against the title, title_ar, brand name, category title, flavor and goal titles.
- **Offer words:** the query words `offer`, `sale`, `عرض` and `خصم` return products with a sale price.
- **Limit:** 20 results.

### 6.6 Auth (`shared/auth.ts`)
- **Login:**
  - `POST /api/admin/login` with `{email, password}`.
  - Rate limit: 5 failed attempts per email+IP in 15 minutes → `429`.
  - On success, set the cookie `{COOKIE_NAME}` (httpOnly, secure, sameSite=lax, path `/`, maxAge 12h). It holds a JWT `{sub, role, tv}` signed with `ADMIN_JWT_SECRET`.
- **Each admin request** (`/api/admin/*` except login):
  - Verify the JWT, load the user, and require `is_active` and `tv === token_version`.
  - Mutating methods must also send the header `x-requested-with: {CSRF_VALUE}`.
- **Owner-only:** the promos, delivery, settings, whatsapp and admin-user routes check `role === 'owner'`. Otherwise they return `403`.
- **Logout:** clear the cookie. Add "log out everywhere", which adds 1 to `token_version`.
- **Pages:** admin pages check the session on the server in `(dash)/layout.tsx` and redirect to `/admin/login` if it fails. `proxy.ts` only does a quick check that the cookie exists.

### 6.7 Caching / freshness
- Storefront pages cache their catalog reads with tags: `catalog`, `product:{slug}`, `home`, `settings`, `banners`.
- Every admin write calls `revalidateTag` for the tags it affects, so the storefront updates within seconds.
- Orders and tracking are never cached.

---

## 7. Storefront

### 7.1 Global layout
- **Announcement bar:** rotates through `announcements`; the store can edit them.
- **Header:**
  - Logo.
  - Mega menu with Supplements categories | Gear categories | Shop by goal | Brands | Offers | Bundles.
  - Search button that opens an overlay with live results, debounced 250 ms, and the last 5 searches kept in localStorage.
  - Wishlist button with count, compare button with count (0–2), cart button with count, and an EN/ع language switch.
- **Footer:** category links, goals, Track order, contact details (phone, WhatsApp, email), social links, policy links, and the copyright line using `store_name`.
- **Drawers:** cart drawer (lines, qty stepper, remove, free-shipping progress bar, checkout button) and wishlist drawer.
- **Compare tray:** fixed at the bottom while 1 or more products are in compare (§7.6).
- **Language:** English at `/…` and Arabic at `/ar/…`. `proxy.ts` rewrites any path without a locale to `/en/…`. `<html lang dir>` is set from the locale. The language switch keeps the same path.

### 7.2 Homepage
The sections are drawn in the order set in `settings.home.sections` (`[{key, visible}]`). All text in them comes from `settings.home.copy[key]` in en and ar. Each section key and what it shows:

| Key | Content |
|---|---|
| `hero` | Banners slider (up to 5, autoplay, swipe, separate image for phones) |
| `perks` | 4 icons: Cash on delivery · 100% original · Fast delivery · WhatsApp support |
| `goals` | Shop-by-goal tiles linking to `/goals/[slug]` |
| `categories` | Category cards (supplements group first, then gear) |
| `brands` | Brand logo strip |
| `bestSellers` | Top 8 by units sold in the last 7 days. If there aren't enough, fill with featured products |
| `bundles` | Bundle cards carousel |
| `deal` | One featured deal (product chosen in the CMS), with a countdown to `endsAt` |
| `imported` | "Original imported" shelf (`is_imported`) |
| `compareCta` | Banner "Not sure? Compare two products" that opens the compare picker |
| `testimonials` | Quotes entered in the CMS (name, text, city), with **no star ratings** |
| `closing` | Closing call-to-action banner |

### 7.3 Listing pages
These pages share one listing component: `/products`, `/categories/[slug]`, `/brands/[slug]`, `/goals/[slug]`, `/offers`, `/bundles`.
- **Filters**, kept in the URL query:
  - category, brand, goal, type, form, flavor;
  - price band (`<500`, `500–1000`, `1000–2000`, `>2000`);
  - in stock, on sale.
- **Counts:** each filter value shows how many products it would leave, updated live. On phones the filters open as a bottom sheet.
- **Sort:** featured, newest, price ↑, price ↓, biggest discount, **price per serving ↑**, **protein per serving ↓**.
- **Data loading:** the server loads the whole set for the page (it is small, a few hundred products), and the client filters and sorts it.
- **Product card:**
  - Image with a second image shown on hover.
  - Brand, title, and badge.
  - "From" price, compare-at price struck through, and price per serving.
  - "N flavors" chip, out-of-stock state.
  - Wishlist heart, **compare toggle**, and a quick add-to-cart that uses the default variant.

### 7.4 Product page `/products/[slug]`
- **Top:** gallery (thumbnails, zoom, swipe), breadcrumb, brand link, title, badge, and goal chips.
- **Variant picker:**
  - Flavor chips and size chips (color chips for gear).
  - A combination that doesn't exist or is out of stock is disabled.
  - The selected variant is kept in `?v=sku` in the URL.
- **Price block:** price, compare-at price, a "Save X" percentage, **price per serving**, and the stock state ("Only 3 left" when stock is 5 or less). The best-before date shows if it is set.
- **Actions:**
  - Qty stepper (1–10), Add to bag, Buy now (which adds and goes to checkout).
  - **Add to compare**, wishlist.
  - **Ask on WhatsApp**, which opens `wa.me/{owner}` with `productQuestionTemplate` filled in (product title, variant, URL).
- **Perks:** cash on delivery, original, delivery time range, WhatsApp support.
- **Tabs or accordions:** Description · **Supplement Facts** · Ingredients · How to use · Warnings · Specs. Supplement Facts is a table styled like the label, with serving size and servings per container, then a row per nutrient. Supplement Facts appears only for supplements, and Specs only for gear.
- **Below the tabs:**
  - "Part of these stacks" (bundles that contain any of this product's variants).
  - "Compare with…" button, which opens a picker pre-filtered to the same category.
  - Related products (same category and goals).
- **Sticky buy bar:** appears on phones after scrolling past the main add-to-bag button.

### 7.5 Bundle page `/bundles/[slug]`
- The bundle image and description, then each item with its image, title and variant label.
- The price block shows the bundle price, the sum of the items crossed out ("Worth X"), and "Save Y".
- Add to bag adds **one** cart line of kind `bundle`.
- Out of stock if any component is.

### 7.6 Compare
- **Store:**
  - `lib/store/compare.ts` (Zustand + persist) holds at most **2** product slugs.
  - Adding a third shows a toast "Replace {oldest}?". Confirming replaces the oldest product.
- **Tray** (`compare-tray`):
  - Fixed at the bottom, with 2 slots (image and title, or an "Add a product" placeholder).
  - The Compare button is enabled when there are 2 products, and there is a Clear button.
  - It is hidden on the compare page itself.
- **Picker:** a search dialog for choosing the second product. Opened from the tray, the product page and the homepage call-to-action, it filters to the same category by default.
- **Page `/compare?a=<slug>&b=<slug>`:**
  - It is rendered on the server and can be shared. If the store is empty, the URL fills it.
  - Header row: image, title, brand, a variant picker for each product (so prices and servings follow the chosen variant), Add to bag, and Swap.
  - The rows come from `compareRows()`. The winning cell has a "better" style (the accent token plus an icon).
  - "Show differences only" toggle.
  - On phones the two columns stay side by side, with a sticky header row.
  - If the two products are of different `type`, show a notice that the comparison is limited, and still render the page.
  - It has `noindex` metadata, because the combinations are endless.

### 7.7 Cart & checkout
- **Cart** (Zustand + persist):
  - Lines are `{kind, id (variantId|bundleId), qty, snapshot for display}`.
  - Opening the cart or checkout calls `POST /api/cart/validate` to refresh prices and stock and drop dead lines, with a toast explaining any change.
- **Checkout page `/checkout`, one page:**
  - Contact: name, phone, optional email.
  - Delivery: a governorate select (the delivery zones, showing the fee and days), city, address, landmark, notes.
  - Promo code field with Apply. It calls `/api/quote` and shows the error text if the code fails.
  - Summary: lines, subtotal, discount, delivery (or "Free"), total, and free-shipping progress.
  - Payment: cash on delivery (the only option, shown as fixed text).
  - Place order: the client makes an idempotency key (UUID) **once per checkout session** and sends it in the `Idempotency-Key` header. The button is disabled while the order is sent.
- **Success page `/checkout/success?n=<number>`:**
  - Loads the order with `GET /api/orders/:number?token=` (token from sessionStorage).
  - Shows the number, items, total, delivery estimate, and a "Track your order" link.
  - The main button is **"Confirm on WhatsApp"**, which opens `wa.me/{owner}?text=` with `customerMessageTemplate` filled in, in the customer's language. Nothing is sent automatically.
  - Clears the cart.

### 7.8 Order tracking
- **`/track`:** a form with the order number and phone. `POST /api/orders/track` → if they match, redirect to `/track/[number]?t=token`. Rate limit: 10 tries per IP per 10 minutes. The error is the same whether the number or the phone is wrong.
- **`/track/[number]?t=`:**
  - A status timeline built from `status_history` (with times), showing current and past steps; cancelled shows in red.
  - The courier and tracking note if set, the items, the total, and the address (city and governorate only).
  - A "Message us on WhatsApp" button that fills in the order number.
  - `noindex`.

### 7.9 SEO
- **Metadata:** `generateMetadata` on every page gives the title template `{page} | {store_name}`, a description, the canonical URL, hreflang alternates (en, ar, x-default=en), and Open Graph data (image, `og:locale` `en_EG`/`ar_EG`).
- **JSON-LD** (`lib/seo.ts`):
  - `Product`: brand, an `Offer` for each variant with price, currency, availability and SKU, and images.
  - `BreadcrumbList` on product, category and brand pages.
  - `WebSite` with `SearchAction`, and `OnlineStore` on the homepage.
- **Sitemap:** `app/sitemap.ts` lists every active product, category, brand, goal and bundle in both locales, with alternates, last-modified dates and product images.
- **Robots:** `app/robots.ts` allows crawling only when `NEXT_PUBLIC_INDEXABLE==='true'`, and always disallows `/admin` and `/api`. The headers also send `X-Robots-Tag: noindex` for `/admin` and `/api`.
- **Redirect:** `www.` → apex with a 308 (`next.config.ts` redirects with a host match).
- **Images:** `next/image`, and the hero image gets `priority`. Fonts use `next/font` with `display: swap`.

---

## 8. WhatsApp owner alerts (CallMeBot)

**Goal:** when a new order is placed, every registered owner phone gets a WhatsApp message. **Customers are never messaged by the system.**

**One-time setup per recipient** (this text goes on the admin WhatsApp page):
1. Save CallMeBot's WhatsApp number to the phone's contacts. The current number is on callmebot.com.
2. Send it the message `I allow callmebot to send me messages`.
3. Copy the API key from the reply into Admin → WhatsApp → Recipients, together with the phone in international format (e.g. `+2010…`).

**How sending works:**
- Make a GET request to `https://api.callmebot.com/whatsapp.php?phone={E164}&text={encodeURIComponent(body)}&apikey={key}`, with a 10-second timeout.
- A 2xx reply whose body doesn't contain "error" counts as sent. Anything else counts as failed, and `last_error` saves the first 300 characters of the reply.
- Each recipient has its own key.

**Alert text** (`ownerAlertTemplate`):
- Default:
  ```
  🛒 New order {number}
  {name} · {phone}
  {governorate} – {city}
  {items}
  Total: {total} EGP
  {adminUrl}
  ```
- `{items}` is one line per item: `• {qty}× {title} ({option})`.
- `{adminUrl}` = `{SITE_URL}/admin/orders?open={orderId}`.

**Outbox flow (`server/modules/alerts/`):**
- `provider.ts`: `interface AlertProvider { send(phone, apiKey, text): Promise<{ok, error?}> }`, with CallMeBot as the implementation. Another provider (Telegram, WAHA, Meta Cloud API) can be added later without touching checkout.
- `outbox.ts`:
  - `enqueueForOrder(tx, order)`: inserts one row per recipient, or nothing when alerts are off.
  - `processPending({orderId?, limit=10})`:
    - Picks rows where `status in (pending, failed) and attempts < 3`, locked with `FOR UPDATE SKIP LOCKED`.
    - Sends them with a gap of at least 1.5 s.
    - Updates `status`, `attempts`, `last_error` and `sent_at`.
- **When it runs:**
  - Right after an order commits, through `after(() => processPending({orderId}))`.
  - Each time an admin loads the overview or orders page, in the background through `after()`.
  - From the manual "Resend" button on an order, which resets attempts to 0.
- **Backups, so no order is missed:**
  1. The Resend email to `STORE_EMAIL` on every new order.
  2. The admin dashboard polls `GET /api/admin/orders/new-count?since=` every 45 s while it is open. It shows a badge and a toast, and plays a short sound (with a mute switch).
- **If alerts fail,** the order still succeeds.

**Customer → owner click-to-chat** (`lib/wa-link.ts`):
- `waLink(phone, text)` → `https://wa.me/{digits}?text={encoded}`.
- It is used on the success page, the tracking page, the product page and the footer, plus an owner→customer link in the admin order drawer (that one goes to the customer's phone with a short message filled in).

**`lib/phone.ts`:** `toE164Egypt('01012345678') → '+201012345678'`. It accepts the `0`, `20`, `+20` and `0020` prefixes and rejects anything else.

---

## 9. i18n

- **Dictionaries:** `lib/i18n/en.ts` is the source of keys and `ar.ts` must have exactly the same keys (a type check enforces this: `ar: Dict` where `type Dict = typeof en`).
- **Helpers:**
  - `getT(locale)` for server components.
  - `useT()` for client components (locale from context).
  - `fmtMoney(n, locale)` gives `1,250 EGP` / `١٬٢٥٠ ج.م`. Choose one digit style for both and use it everywhere: Latin digits are recommended for prices.
  - `pick(row, 'title', locale)` returns the Arabic field, or the English one if the Arabic is empty.
- **RTL:**
  - Use logical CSS properties (`margin-inline-start`, `inset-inline-end`, etc.) everywhere.
  - Mirror arrows and icons with `[dir=rtl]`.
  - Sliders follow the direction.
- **Admin:** its own en/ar toggle, kept in localStorage. Its default is English.

---

## 10. Brand neutrality & theming

- **`config/site.ts`** is the only source of brand and locale constants:
  ```ts
  export const SITE = {
    name: { en: 'Store', ar: 'المتجر' },   // placeholder
    logo: { mark: '/brand/mark.svg', wordmark: '/brand/wordmark.svg' },
    orderPrefix: 'ORD-',
    currency: 'EGP',
    country: 'EG',
    phoneRegex: /^01[0125]\d{8}$/,
    storageKey: 'store',          // zustand persist key prefix
    cookieName: 'store_admin',
    csrfValue: 'store-admin',
  } as const
  ```
  The DB `store_settings.store_name` overrides `name` at runtime.
- **`styles/tokens.scss`** is the only place colors are defined. It uses **semantic tokens only**, starting with neutral placeholder values:
  `--c-bg, --c-surface, --c-surface-2, --c-text, --c-text-muted, --c-border, --c-accent, --c-accent-hover, --c-on-accent, --c-sale, --c-success, --c-warn, --c-danger, --c-better (compare highlight), --radius-sm, --radius, --radius-lg, --shadow-sm, --shadow, --shadow-lg`
  - It has a `[data-theme=dark]` set for the admin.
  - No hex values appear anywhere else, and lint checks for this (stylelint `color-no-hex` outside tokens).
- **Fonts:** `app/fonts.ts` exports `--font-display`, `--font-ui` and `--font-arabic` through `next/font/google`. All three are placeholders (e.g. Inter + Cairo), and changing them means editing only this file.
- **Brand assets:** placeholder SVGs go in `public/brand/`. The PWA `manifest.ts` reads its name and colors from config and tokens.

---

## 11. Admin dashboard

**Shell:**
- A collapsible sidebar, top bar (search orders, new-order badge, theme toggle, en/ar toggle, user menu).
- Toasts and a confirm dialog.
- Every change uses **optimistic UI**: the screen updates at once, a toast confirms success, and on failure the change rolls back with an error toast.

**Pages:**

| Page | Features |
|---|---|
| Overview | KPI cards (today/7d/30d revenue, orders, average order, pending count); sales chart (7d/30d/90d/12m, Cairo time); top 5 products; low stock (≤3); latest pending orders; **alerts card** (last sent, failed count, link to WhatsApp page) |
| Products | Table with search, filters (category/brand/type/active), drag-to-reorder sort order, bulk activate/deactivate |
| Product editor | Tabs: **Basics** (type, form, title/ar, slug auto, subtitle, category, brand, goals multi-select, badge, flags) · **Content** (description, ingredients, how to use, warnings — en/ar) · **Nutrition** (serving size, servings, rows editor using the NutritionKey list; hidden for gear) · **Specs** (gear) · **Variants** (grid; "generate combinations" from the flavor list × size list; per-row SKU, price, compare-at, stock, servings, best-before, active) · **Images** (Cloudinary upload, drag reorder, alt en/ar, delete) · live card preview |
| Categories / Brands / Goals | One shared list+drawer component: fields per table, image/logo upload, reorder, activate |
| Bundles | List; editor: title/desc en/ar, image, pick variants (search) + qty, price, shows worth & saving live, stock check |
| Orders | Status tabs with counts; search (number/name/phone); date filter; drawer: customer, address, items, totals, status buttons (only allowed transitions), courier + tracking note, status history, **alert log + Resend alert**, **WhatsApp customer** link, **Print invoice** (print-friendly page) |
| Banners | List, editor (copy en/ar, desktop/mobile image, target picker, tone), reorder, activate |
| Home (CMS) | Section order (drag) + visibility toggles; per-section copy en/ar; deal product + end date; testimonials list; **live preview** iframe of the homepage |
| Promos (owner) | CRUD, usage shown |
| Delivery (owner) | Zones table: fee, days, active, reorder |
| Settings (owner) | Store name en/ar, contacts, socials, announcements en/ar, free-shipping threshold; admin users (invite/create, role, deactivate, "sign out everywhere") |
| WhatsApp (owner) | Alerts on/off; recipients (label, phone, API key — key masked after save); setup instructions; alert template editor with placeholder chips + live preview; customer & product-question templates en/ar; **Send test alert**; recent alerts log (status, error, retry) |

---

## 12. API (Hono, all under `/api`)

**Conventions:**
- Responses are JSON. Errors use `{error: {code, message, details?}}` with the right HTTP status.
- Every body and query goes through a zod schema.
- List responses use the shape `{items, total}`.

**Public**

| Method & path | Purpose |
|---|---|
| GET `/health` | ok |
| GET `/catalog?locale=` | categories, brands, goals, filters meta (for menus/search) |
| GET `/products?category=&brand=&goal=&type=&q=&sale=` | product cards |
| GET `/products/:slug` | product detail with variants, images, goals, bundles containing it |
| GET `/products/compare?a=&b=` | both products + `compareRows` |
| GET `/bundles`, GET `/bundles/:slug` | bundles |
| GET `/search?q=` | search results |
| GET `/settings/public` | store name, contacts, announcements, threshold, whatsapp_number, customer templates (never keys) |
| GET `/banners`, GET `/delivery-zones` | lists |
| POST `/cart/validate` | `{lines}` → refreshed lines + removed lines |
| POST `/quote` | `{lines, zoneId, promoCode?}` → §6.1 result |
| POST `/orders` (header `Idempotency-Key`) | create order (§6.2) |
| GET `/orders/:number?token=` | order for success/track page |
| POST `/orders/track` | `{number, phone}` → `{number, token}` |

**Admin** (`/api/admin/*`): auth (§6.6), CSRF on mutations.

| Method & path | Purpose |
|---|---|
| POST `/login`, POST `/logout`, GET `/me`, POST `/logout-all` | session |
| CRUD `/products` (+ PUT `/products/:id/variants`, PUT `/products/:id/images`, PATCH `/products/reorder`) | catalog |
| CRUD `/categories`, `/brands`, `/goals`, `/bundles`, `/banners`, `/promo-codes`, `/delivery-zones` | content |
| GET `/orders?status=&q=&from=&to=&page=`, GET `/orders/:id`, PATCH `/orders/:id/status`, PATCH `/orders/:id` (courier/note), GET `/orders/new-count?since=` | orders |
| POST `/orders/:id/alerts/resend` | re-send owner alert |
| GET/PATCH `/settings`, GET/PUT `/home` | settings & CMS |
| GET/PATCH `/whatsapp`, POST `/whatsapp/test`, GET `/whatsapp/alerts` | alerts (owner) |
| CRUD `/users` | admin users (owner) |
| POST `/uploads/sign`, DELETE `/uploads/:publicId` | Cloudinary |
| GET `/stats/overview`, GET `/stats/sales?range=` | dashboard |

After every admin write, call `revalidateTag` for the tags it affects (§6.7).

---

## 13. Scripts

- `db:generate` (drizzle-kit generate), `db:migrate`, `db:seed` (zones, categories, goals, the settings row with default home and templates), `db:create-admin` (asks for the email, name and role, reads the password from stdin, and makes the first admin an owner).
- `import:products --file products.json [--dry-run] [--env preview|production]`:
  - Upserts brands, products, variants and images by slug/SKU. Running it again changes nothing.
  - It uploads image URLs to Cloudinary.
  - `--dry-run` prints the planned changes and checks for duplicate slugs and SKUs.
  - Production needs the extra flag `--yes`.
- `test` (vitest), `lint`, `typecheck`, `vercel-build` (`drizzle-kit migrate && next build`).

---

## 14. Build phases & acceptance criteria

**Phase 1 — Foundation**
- Build: the Next 16 App Router TS project; config/site, tokens, fonts; `proxy.ts` locale rewrite; i18n helpers; Drizzle schema + first migration on the preview Neon branch; seed; admin auth + login page + guarded dashboard shell; Hono mount + error handler.
- ✅ Done when:
  - `/` and `/ar` render with the right `lang`/`dir`.
  - Login works, and a wrong password 6 times gives `429`.
  - `/admin` redirects to login when signed out.
  - `tsc` and lint pass.
  - The Vercel preview deploy runs its migrations.

**Phase 2 — Catalog**
- Build: services + admin CRUD for categories, brands, goals and products (with the variant grid, nutrition, specs, Cloudinary images); public product APIs; listing pages with filters and sorting; product page with Supplement Facts; search overlay.
- ✅ Done when:
  - A product created in the admin appears on the storefront within seconds.
  - The flavor × size picker disables missing combinations.
  - Price per serving is correct.
  - Arabic falls back to English when empty.

**Phase 3 — Cart, checkout, orders**
- Build: cart and wishlist stores and drawers; delivery zones; promos; `/quote`; order creation (§6.2) with idempotency, locking and stock; success page; order emails; `/track`; admin orders (transitions, cancel restock, invoice).
- ✅ Done when:
  - Double-clicking Place order creates exactly 1 order.
  - Overselling returns 409.
  - Cancelling puts the stock back.
  - The free-shipping rule works.
  - Tracking with a wrong phone fails without saying which field was wrong.

**Phase 4 — Bundles & goals**
- Build: bundle CRUD; bundle pages and cards; bundle cart lines; stock taken from components; goal pages and the homepage tile.
- ✅ Done when buying a bundle takes stock from each component and cancelling puts it back.

**Phase 5 — Compare**
- Build: compare store, tray, picker, `/compare` page, `lib/compare.ts`.
- ✅ Done when:
  - The winner is correct for every row direction.
  - The share URL restores the comparison.
  - A third product replaces the oldest after confirmation.
  - The phone layout shows 2 columns.

**Phase 6 — WhatsApp owner alerts**
- Build: the alerts module (§8), admin WhatsApp page, test button, outbox retries, resend, new-order polling badge and sound, click-to-chat buttons.
- ✅ Done when:
  - A test alert arrives on the owner's phone.
  - A real order sends an alert within ~10 s.
  - With an invalid key the order still succeeds, the alert is `failed`, and after fixing the key, Resend delivers it.
  - Customers get no automatic message.

**Phase 7 — Homepage CMS, SEO, polish**
- Build: homepage sections + CMS with live preview; banners; JSON-LD, sitemap, robots, llms.txt, manifest; Lenis/GSAP motion with reduced-motion support; overview stats; product importer.
- ✅ Done when:
  - Lighthouse scores 90 or more for Performance/SEO/Accessibility on the homepage and product page in en and ar.
  - The sitemap validates.
  - The robots file blocks indexing outside production.

---

## 15. Tests (Vitest, in `tests/`)

| File | Covers |
|---|---|
| `commerce.test.ts` | Subtotal, promo percent/fixed/min/expired/limit, free shipping, totals |
| `order-status.test.ts` | Allowed and blocked transitions |
| `compare.test.ts` | Winner rules, missing values, mixed types |
| `per-serving.test.ts` | Variant override of servings, null servings |
| `phone.test.ts` | Each prefix form, invalid numbers |
| `wa-link.test.ts` | Encoding of Arabic text and newlines |
| `alerts-template.test.ts` | Placeholder filling, item lines |
| `search.test.ts` | Arabic normalization, offer words |

---

## 16. Definition of done

- Every phase passes its acceptance checks, and `tsc`, lint and vitest are all green.
- No brand name, hex color or font name appears anywhere except `config/site.ts`, `styles/tokens.scss` and `app/fonts.ts`.
- Production deploys on Vercel against the production Neon branch, and migrations run during the build.
- `.env.example`, a `README.md` (setup, scripts, env, CallMeBot setup, deploy) and the first-admin steps are written.
