# Admin localization and direction audit

**Status:** DS3 implementation and authenticated browser acceptance completed 7 December 2026. Owner routes were exercised in Arabic/RTL and English/LTR. Dashboard desktop/mobile captures, catalog/form captures, an order-detail/dialog capture, a verification-detail capture, and Staff denial-state evidence are stored under [`docs/evidence/admin-localization/`](evidence/admin-localization/). Login captures are under [`docs/evidence/admin-localization-login/`](evidence/admin-localization-login/).

## Architecture findings

- The original preference was stored in `localStorage` and read only by `components/admin/navigation.tsx`. It did not reach page copy or the document root. It now persists a same-site locale cookie as well, and `app/admin/layout.tsx` emits the matching initial `lang` and `dir`.
- Admin copy is centralized in `components/admin/copy.ts` for shell, Dashboard, route headings, records, commerce settings, orders, order details/actions and login. Shared Admin form labels and bilingual catalog values now use the active locale. Server validation errors have a localized safe fallback and field paths are rendered with Arabic labels.
- Dashboard (`/admin`) is a catalog overview with four metric cards and two workflow links. It has no charts, recent activity feed, pagination, or dashboard-specific loading/empty state; those features are not represented in the current implementation.
- Existing Admin CSS already uses logical properties for most alignment and uses `text-align: start` for tables. The root direction was absent, so layout order, text flow, form direction and scroll direction did not consistently follow the chosen language. The previous/next icon-action classes mirror directional chevrons in RTL; non-directional icons should remain unchanged.

## Route-by-route inventory

| Route / surface | Current user-facing content and direction findings | Status / next work |
|---|---|---|
| `/admin` Dashboard | Four catalog metrics and two workflow links; no chart, recent activity feed, pagination, or dashboard-specific loading/empty state exists. | Owner authenticated in both locales. English/Arabic desktop and mobile screenshots captured. Arabic/English root direction, RTL/LTR shell placement, and keyboard focus through skip link/nav verified. |
| `/admin/departments`, `/admin/categories` | Catch-all route headings/descriptions, taxonomy editors, bilingual copy controls, save notices, attribute choices and category data. | Owner authenticated route sweep passed in both locales; page titles and root direction matched. |
| `/admin/brands` | Brand selector, create/edit form, bilingual names and notices. | Owner authenticated route sweep passed in both locales. |
| `/admin/products`, `/admin/products/create/new`, `/admin/products/[slug]` | Listing, CSV import/export, templates, product/variant editor, bilingual fields, attributes, vitamin evidence, readiness notices, validation and destructive confirms. | Owner authenticated route sweep passed in both locales, including list, create form and an existing draft editor. Catalog/form desktop and mobile screenshots captured; no document-level overflow at 390px. |
| `/admin/inventory` | Filters, inventory rows, amounts, status and empty states. | Owner authenticated route sweep passed in both locales; status, numbers and root direction matched. |
| `/admin/attributes` | Owner-only assignment form and save feedback. Role gate remains server-side. | Owner route passed in both locales. Staff navigation hid this route and direct Staff access rendered the localized Admin denial page in Arabic. |
| `/admin/verification`, `/admin/verification/[slug]` | Verification list and evidence/review editor; regulatory source values remain domain data. | Owner list and `multivitamin` detail passed in both locales; detail screenshots captured. Staff denial remains server-side. |
| `/admin/orders` | Filters, Cairo date formatting, status labels, table, result count, empty state, and pagination. | Owner authenticated route sweep passed in both locales. |
| `/admin/orders/[number]` | Customer/delivery/order snapshot, inventory impact, status history, fulfillment form and cancellation dialog. User-provided values use `<bdi>`. | A synthetic order in the isolated local DB rendered in both locales. Arabic cancellation dialog opened and closed without submitting; order detail and dialog screenshots captured. |
| `/admin/delivery` | Owner-only shipping settings and governorate names. | Owner route passed in both locales; Staff direct access remains denied. |
| `/admin/promos` | Owner-only promotion editor and notices. | Owner route passed in both locales; Staff navigation hid the route and direct access rendered the English Admin denial page. |
| `/admin/login` | Sign-in fields, errors, language toggle and storefront link. | English/Arabic desktop/mobile captures, locale toggle, reload and route-redirect persistence, keyboard sequence and focus outline verified. Both synthetic roles authenticated locally. |
| Admin route error boundary and not-found boundary | Error title, description and retry action; owner-only access denial. | Error copy is contract-tested. Staff denial 404 was verified and captured in Arabic and English; runtime error-boundary reset behavior was not forced. |
| Customer management | No dedicated customer route or module exists in the current application. | Not applicable to the present route set; do not infer an implemented customer module. |
| Responsive Admin shell | Sidebar first grid track, top bar/session, nav, tables, form controls and direction-aware previous/next chevrons. CSS uses logical alignment and block properties. | Root `lang`/`dir`, desktop sidebar placement, mobile shell, form reflow, and representative order dialog behavior were browser-verified in both directions. Physical-device touch behavior and every editor-specific interaction remain outside this acceptance pass. |

## Dashboard and shell implementation

- The language toggle now persists both the existing local preference and a one-year same-site Admin locale cookie. The root Admin layout emits Arabic/RTL or English/LTR on the initial response; the preference provider keeps `documentElement.lang` and `dir` synchronized after a toggle.
- Shell navigation labels, language control, role label, sign-out labels, skip link, and sign-out error are localized. Dashboard title, description, metrics, workflow links, action, and number formatting are localized. Catalog/records, commerce forms, orders, validation summaries, dialogs, login, and the existing error boundary now use locale-specific copy. Supported catalog names and order statuses use their Arabic values where available.
- API calls, catalog/order services, role checks, and route visibility are unchanged.

## Browser evidence and remaining visual checks

Edge ran the production build against a fresh temporary PostgreSQL cluster bound to `127.0.0.1`, with synthetic Owner/Staff accounts, inactive product-template fixtures and one synthetic order. The app server was bound to `127.0.0.1`; no `.env.local`, Neon, Preview, or Production database was accessed. Template fixtures were used only for rendering and are not commercial approval evidence.

Dashboard screenshots are `dashboard-en-desktop.png`, `dashboard-ar-desktop.png`, `dashboard-en-mobile.png`, and `dashboard-ar-mobile.png`. Catalog and form screenshots cover desktop/mobile and both locales. The 390px captures showed no document-level horizontal overflow. The Owner route sweep covered Dashboard, departments, categories, brands, products, product create/edit, inventory, attributes, verification list/detail, delivery, promotions and orders in both languages. A synthetic order detail and Arabic cancel dialog were rendered without changing order state. Staff sign-in retained Arabic/RTL; owner-only nav links remained hidden and direct owner-only route requests returned the localized Admin 404. Keyboard traversal on Dashboard showed focus outlines on the skip link and nav links.

The current visual pass covered representative Dashboard, product list/create form, verification detail, order detail/dialog, login and denial pages. Empty/loading states that do not exist in the current Dashboard were not invented. Remaining non-DS3 checks include long validation-message layout under A12, forced runtime error-boundary reset, physical-device/touch review, and detailed visual review of every individual editor state. See the checklist for their separate status; they do not replace the completed two-locale route sweep.
