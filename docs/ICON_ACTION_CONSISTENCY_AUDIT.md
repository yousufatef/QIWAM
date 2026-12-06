# Qawam Icon and Action Consistency Audit

**Status:** Shared foundation and first Storefront adoption batch implemented; Admin adoption is pending review.

## Scope and evidence

This inventory covers action-bearing source components in `components/store`, `components/admin`, and route-level controls in `app`. Findings below are confirmed from the current source. They describe rendered controls implied by the source; they are not a fresh browser inspection. The saved screenshots referenced by `VISUAL_UI_AUDIT.md` predate the recent Storefront icon changes. A browser pass is still needed to confirm appearance, touch spacing, tooltip placement, focus behavior, and Arabic/English rendering.

The dependency manifest contains no third-party icon package. `components/store/icons.tsx` is the current internal SVG icon set and now exports `IconAction`, a shared named button/link primitive. The Storefront adoption below uses it for repeated compact actions. There is no third-party dependency and no Admin adoption in this phase.

## Prioritized findings

| Priority | Surface and components | Confirmed inconsistency | Recommended direction | Change type |
|---|---|---|---|---|
| High | Storefront dialog/drawer close actions: `components/store/wishlist.tsx`, `bag.tsx`, `search-overlay.tsx`, `filters.tsx`, `product-gallery.tsx`, `compare-controls.tsx` | Before this phase, Storefront dismissal mixed an SVG X, text multiplication glyph, and localized text buttons. The bag, search, wishlist, filter, gallery, and comparison chooser now use the shared X action. Decision-dialog Cancel/Keep actions remain text. | Verify focus restoration and native Escape behavior per surface. | Visual / interaction / accessibility |
| High | Storefront action controls: `components/store/icons.tsx`, `bag.tsx`, `compare-controls.tsx`, `wishlist.tsx`, `product-purchase.tsx`, `product-gallery.tsx`, `filters.tsx`, `search-overlay.tsx` | Before this phase, icons were split between inline SVG, CSS-drawn magnifier, and glyphs. Repeated Storefront controls now use the shared SVG set and 44px `IconAction`; the search trigger still retains its visible text and now uses the shared magnifier. | Continue using the shared set and primitive for later approved adoption. Mirror only directional icons in RTL. Keep visible text on primary purchase, filter apply/clear, retry, and other explanatory actions. | Structural / visual / accessibility |
| High | Admin action controls: `components/admin/catalog.tsx`, `fields.tsx`, `records.tsx`, `order-actions.tsx`, `sourcing.tsx`, `commerce-settings.tsx`, `login.tsx`, `navigation.tsx`; `app/admin/(dashboard)/orders/page.tsx` | Admin controls have not yet adopted the shared `IconAction` foundation. Repeated add/remove/edit/review/save/status/filter/sign-out/language actions remain independently styled text buttons or links. Some row links already expose descriptive text and should remain text; compact field-row and utility actions need careful context and permission review. | Adopt the shared source only for compact, unambiguous actions. Keep labels for save, review/approval, status changes, cancellation, imports, and other consequential or domain-specific actions. Do not alter role-based visibility or authorization. | Structural / visual / accessibility |
| Medium | Storefront search/filter: `components/store/search-overlay.tsx`, `filters.tsx`, `catalog.tsx`, `records.tsx`, `app/admin/(dashboard)/orders/page.tsx` | Storefront search submit and history removal now use shared SVG actions, and filter entry keeps its text label with a filter icon. Admin search/filter forms remain labeled text controls, which is appropriate for clarity; the Admin visual treatment is still unstandardized. | Retain visible labels on filter/search forms. Later align Admin focus and spacing using the shared styles without making forms icon-only. | Visual / structural |
| Medium | Storefront product purchase and bag quantities: `components/store/product-purchase.tsx`, `bag.tsx` | Both quantity steppers now use shared plus/minus SVG actions with localized names and disabled states. Add-to-bag remains text on product detail and compact icon-only on cards. Rendered spacing is not browser-verified. | Check the two steppers at mobile and desktop widths; keep Add to bag/Buy now text on product detail. | Visual / accessibility |
| Medium | Storefront product gallery: `components/store/product-gallery.tsx` | Gallery close and previous/next now use shared SVG actions with localized names; previous/next direction is selected for RTL/LTR. Rendered orientation and focus remain unverified. | Verify directional appearance in Arabic/English and keep image thumbnails and their `aria-pressed` behavior unchanged. | Visual / RTL / accessibility |
| Medium | Storefront product-card actions: `components/store/product-card.tsx`, `bag.tsx`, `compare-controls.tsx`, `wishlist.tsx` | The three actions use the shared primitive with 44px targets and deliberate hierarchy (primary bag, secondary compare/favorite). No fresh browser capture verifies wrap, focus, selected state, or feedback placement. | Keep the current hierarchy and functionality. Treat remaining work as browser verification and adjust only if rendered evidence shows a mismatch. | Verification |
| Medium | Admin table/list actions: `components/admin/records.tsx`, `app/admin/(dashboard)/orders/page.tsx`, `app/admin/(dashboard)/orders/[number]/page.tsx` | Edit, Review, order-number navigation, pagination, and filter/clear actions are mostly text links/buttons. This is clear for row-specific and consequential actions; the pattern lacks consistent placement and mobile affordance, but replacing these with icons would reduce clarity. | Retain descriptive text for row actions, pagination, filters, and order operations. Standardize spacing, focus visibility, and placement; use icons only for repeated compact actions when the row context supplies an accessible name. | Visual / responsive |
| Medium | Admin dynamic form rows: `components/admin/fields.tsx`, `catalog.tsx` | Add fact/image and remove fact/image/variant actions are text buttons, and fact/image deletion uses native `window.confirm`; styles are generic secondary buttons. Text helps distinguish destructive actions, but confirmation and destructive hierarchy are not shared. | Keep explicit Add/Remove labels. Adopt consistent destructive button and confirmation treatment across destructive Admin actions; do not make delete icon-only. | Interaction / visual |
| Low | Admin shell/navigation/session: `components/admin/navigation.tsx`, `app/admin/(dashboard)/layout.tsx` | Navigation correctly uses text labels, but language, view-store, and sign-out controls have no shared icon treatment. On mobile the navigation is text-based and horizontal. The current iconless controls are understandable; no account/profile action was found in the inspected application source. | Keep destination and session actions labeled. Consider icons only as secondary visual cues after browser review, without changing navigation structure or Owner/Staff visibility. Do not add an account action as part of this consistency work. | Visual / responsive |
| Low | Loading, empty, error, success and notification states: Storefront `bag.tsx`, `wishlist.tsx`, `search-overlay.tsx`, `tracking.tsx`, `delivery-estimate.tsx`, `checkout.tsx`; Admin `catalog.tsx`, `order-actions.tsx`, `navigation.tsx`, `records.tsx` | Statuses are primarily text through `role=status`/`role=alert`; errors and empty states do not share a visual icon convention. This is not inherently a defect: text communicates meaning and remains accessible. | Do not add decorative icons by default. If status icons are approved, keep text labels, pair icons with semantic state, and use the same restrained token treatment across both products. | Visual / accessibility |
| Low | Native selects and dropdown-like controls: Storefront `filters.tsx`, product pages; Admin `catalog.tsx`, `fields.tsx`, `records.tsx`, `orders/page.tsx` | These use native `<select>` controls and browser-provided affordances rather than custom icons. Their behavior is consistent within the platform and should not be replaced solely to match SVG styling. | Preserve native controls; align surrounding spacing, typography and focus states only. | Visual |

## Component inventory

### Storefront

- `components/store/icons.tsx` — shared internal SVG source and `IconAction` button/link primitive.
- `components/store/chrome.tsx` — branded header, navigation, locale switch, footer links; no account/profile action found.
- `components/store/search-overlay.tsx` — shared search, close, and recent-query removal icons; clear/retry remain text actions.
- `components/store/filters.tsx` — filter entry retains its text label with a filter icon; apply/clear remain labeled; dialog close uses shared X.
- `components/store/product-card.tsx`, `product-card-media.tsx` — compact Add/Compare/Wishlist controls; media link carries product name.
- `components/store/product-purchase.tsx` — shared plus/minus stepper; Add to bag and Buy now retain text.
- `components/store/product-gallery.tsx` — image open, thumbnails, shared close, and direction-aware previous/next icons.
- `components/store/bag.tsx` — shared header bag action with count, drawer close, line quantity stepper; Remove, view bag, Checkout, and feedback retain text.
- `components/store/wishlist.tsx` — shared heart toggles/header count, close and removal icons, empty/retry state.
- `components/store/compare-controls.tsx` — shared header compare action and card toggle; chooser close uses X; replacement confirmation, clear action, and compare tray retain explanatory text.
- `components/store/catalog.tsx`, `catalog-directory.tsx`, `home.tsx`, `information-page.tsx` — labeled navigation links and category tiles; decorative department marks are not action icons.
- `components/store/checkout.tsx`, `order-summary.tsx` — labeled order actions and quantity summary; retain explicit text for purchase/confirmation.
- `components/store/tracking.tsx`, `delivery-estimate.tsx` — lookup/retry controls and progress/status messages; no icon requirement confirmed.
- Route-level: `app/[locale]/compare/page.tsx`, `products/[slug]/page.tsx`, `bag/page.tsx`, `checkout/page.tsx`, `track/page.tsx`, `track/[number]/page.tsx`, `error.tsx` — text form actions, selectors, retry and commerce links; no consistent shared icon primitive.

### Admin

- `components/admin/navigation.tsx` and `app/admin/(dashboard)/layout.tsx` — text navigation, locale switch, view-store, sign-out, role chip.
- `components/admin/records.tsx` — product/inventory search and filters; table row Edit/Review links; empty states.
- `components/admin/catalog.tsx` — taxonomy, brand, product, variant, evidence/review, add/remove, validation navigation and save actions.
- `components/admin/fields.tsx` — repeated Add/Remove fact/image controls and native confirmations.
- `components/admin/order-actions.tsx` — save fulfillment, status changes, cancel confirmation; action labels should remain explicit.
- `components/admin/sourcing.tsx` — save, review, CSV preview/apply, and plan actions.
- `components/admin/commerce-settings.tsx` — save-zone and save-promotion form actions.
- `components/admin/login.tsx` — sign-in action.
- Route-level: `app/admin/(dashboard)/orders/page.tsx`, `orders/[number]/page.tsx`, `promos/page.tsx`, `delivery/page.tsx`, `variant-plans/page.tsx`, `error.tsx`, `app/admin/login/page.tsx` — filter, pagination, navigation, retry and decision actions.

## Shared standard

1. Keep `components/store/icons.tsx` as the single icon source unless the project explicitly approves adding a package. Do not mix in a second icon dependency.
2. Use the shared `IconAction` primitive around the existing SVG source: localized `aria-label`, optional tooltip/title, `aria-pressed` for toggles, 44px default target, consistent focus-visible ring, and disabled/busy/selected states. It renders either a button or a link.
3. Extend the icon set only for repeated, recognizable actions: close, search, remove, add, edit, delete, account (only if an account action exists), plus/minus, and directional chevrons. Prefer distinct semantic icons for remove-from-list and destructive delete if both are present.
4. Keep labels for primary, consequential, ambiguous, and domain-specific actions (Save, Approve, Cancel order, Apply import, Retry, Filter, Checkout, Buy now). Icon-only controls are limited to compact, familiar actions with context and accessible names.
5. Use logical CSS properties and localize all accessible names/tooltips. Mirror directional navigation symbols in RTL; keep universal symbols stable. Never use color or tooltip alone to convey state or accessible name.
6. Keep existing feature behavior, role permissions, route visibility, and data flow unchanged. Do not add controls where no action currently exists.

## Implementation status

- **Shared foundation:** Implemented in `components/store/icons.tsx` and `styles/globals.scss`. The icon source adds bag, compare, heart, remove, close, add, edit, search, filter, account, minus, and directional chevrons. `IconAction` supports 44px default and 48px large targets, primary/secondary/quiet/destructive variants, localized accessible labels, native title tooltips, optional count badges, pressed/disabled/busy states, and the global visible focus ring. No dependency was added.
- **Storefront batch 1:** Implemented in `bag.tsx`, `compare-controls.tsx`, `filters.tsx`, `product-gallery.tsx`, `product-purchase.tsx`, `search-overlay.tsx`, and `wishlist.tsx`, with shared styles in `globals.scss` and `storefront.scss`. This covers drawer/dialog close, search submit and recent-query removal, filter close/open icon, header bag/compare/wishlist, card bag/compare/wishlist, bag and product quantity steppers, and gallery previous/next. Visible labels remain on purchase, checkout, apply/clear, retry, and removal actions where text adds clarity.
- **Admin adoption:** Not started. The shared primitive is available for the next approved phase; no Admin component, permission, or role behavior was changed.
- **Other audited findings:** Not implemented in this phase.

## Verification needed

TypeScript and scoped ESLint passed after the foundation and Storefront batches. Review English and Arabic at mobile and desktop widths, including 320px/390px and a desktop viewport. Check header badge placement, product-card wrap and feedback, drawer/dialog controls, tooltip placement, keyboard tab/focus, Escape and focus restoration, pressed/busy/disabled states, zoom, and Owner/Staff Admin screens. No new screenshot or browser interaction scenario is claimed as verified.

## Review boundary

Implementation stops after the shared foundation and first Storefront batch, as requested. Admin adoption remains pending review of these changes.
