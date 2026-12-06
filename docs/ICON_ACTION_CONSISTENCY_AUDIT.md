# Qawam Icon and Action Consistency Audit

**Status:** Shared foundation and Storefront/Admin adoption implemented; rendered visual verification remains pending.

## Scope and evidence

This inventory covers action-bearing source components in `components/store`, `components/admin`, and route-level controls in `app`. Findings below are confirmed from the current source. They describe rendered controls implied by the source; they are not a fresh browser inspection. The saved screenshots referenced by `VISUAL_UI_AUDIT.md` predate the recent Storefront icon changes. A browser pass is still needed to confirm appearance, touch spacing, tooltip placement, focus behavior, and Arabic/English rendering.

The dependency manifest contains no third-party icon package. `components/store/icons.tsx` is the current internal SVG icon set and exports `IconAction`, a shared named button/link primitive. Storefront and Admin adoption use this source and primitive. No third-party dependency was added.

## Prioritized findings

| Priority | Surface and components | Confirmed inconsistency | Recommended direction | Change type |
|---|---|---|---|---|
| High | Storefront dialog/drawer close actions: `components/store/wishlist.tsx`, `bag.tsx`, `search-overlay.tsx`, `filters.tsx`, `product-gallery.tsx`, `compare-controls.tsx` | Before this phase, Storefront dismissal mixed an SVG X, text multiplication glyph, and localized text buttons. The bag, search, wishlist, filter, gallery, and comparison chooser now use the shared X action. Decision-dialog Cancel/Keep actions remain text. | Verify focus restoration and native Escape behavior per surface. | Visual / interaction / accessibility |
| High | Storefront action controls: `components/store/icons.tsx`, `bag.tsx`, `compare-controls.tsx`, `wishlist.tsx`, `product-purchase.tsx`, `product-gallery.tsx`, `filters.tsx`, `search-overlay.tsx` | Before this phase, icons were split between inline SVG, CSS-drawn magnifier, and glyphs. Repeated Storefront controls now use the shared SVG set and 44px `IconAction`; the search trigger still retains its visible text and now uses the shared magnifier. | Continue using the shared set and primitive for later approved adoption. Mirror only directional icons in RTL. Keep visible text on primary purchase, filter apply/clear, retry, and other explanatory actions. | Structural / visual / accessibility |
| High | Admin action controls: `components/admin/catalog.tsx`, `fields.tsx`, `records.tsx`, `order-actions.tsx`, `sourcing.tsx`, `commerce-settings.tsx`, `login.tsx`, `navigation.tsx`; `app/admin/(dashboard)/orders/page.tsx` | Admin now uses the shared primitive for repeated add/remove/edit/review, filter, pagination, product creation, back navigation, and dialog close actions. Save, review decisions, status changes, cancellation, import, sign-in, sign-out, and language actions retain visible labels. | Continue the shared treatment for later repetitive actions only where the icon adds meaning. Keep labels for consequential and domain-specific actions. Role visibility and authorization remain unchanged. | Structural / visual / accessibility |
| Medium | Storefront search/filter: `components/store/search-overlay.tsx`, `filters.tsx`, `catalog.tsx`; Admin `records.tsx`, `app/admin/(dashboard)/orders/page.tsx` | Storefront search submit/history removal and filter entry now use shared icons. Admin order filtering now has a filter icon with its visible label; catalog/inventory search remains a labeled native search input. | Preserve visible labels on filter/search forms and native input behavior. | Visual / structural |
| Medium | Storefront product purchase and bag quantities: `components/store/product-purchase.tsx`, `bag.tsx` | Both quantity steppers now use shared plus/minus SVG actions with localized names and disabled states. Add-to-bag remains text on product detail and compact icon-only on cards. Rendered spacing is not browser-verified. | Check the two steppers at mobile and desktop widths; keep Add to bag/Buy now text on product detail. | Visual / accessibility |
| Medium | Storefront product gallery: `components/store/product-gallery.tsx` | Gallery close and previous/next now use shared SVG actions with localized names; previous/next direction is selected for RTL/LTR. Rendered orientation and focus remain unverified. | Verify directional appearance in Arabic/English and keep image thumbnails and their `aria-pressed` behavior unchanged. | Visual / RTL / accessibility |
| Medium | Storefront product-card actions: `components/store/product-card.tsx`, `bag.tsx`, `compare-controls.tsx`, `wishlist.tsx` | The three actions use the shared primitive with 44px targets and deliberate hierarchy (primary bag, secondary compare/favorite). No fresh browser capture verifies wrap, focus, selected state, or feedback placement. | Keep the current hierarchy and functionality. Treat remaining work as browser verification and adjust only if rendered evidence shows a mismatch. | Verification |
| Medium | Admin table/list actions: `components/admin/records.tsx`, `app/admin/(dashboard)/orders/page.tsx`, `app/admin/(dashboard)/orders/[number]/page.tsx` | Product/inventory Edit, verification Review, template actions, order pagination/filter, and back links now use shared icon-plus-text actions. Order-number navigation, sourcing links, and filter clearing remain explicit text links. Placement, focus, and mobile fit need rendered review. | Keep descriptive action text and verify table fit, touch spacing, and focus at mobile widths. | Visual / responsive |
| Medium | Admin dynamic form rows: `components/admin/fields.tsx`, `catalog.tsx` | Add fact/image/variant, prepare SKU, and remove fact/image/unsaved variant actions now use shared icons with visible text; removal uses the destructive variant and preserves existing `window.confirm` checks. | Verify action spacing in dense editor rows; retain text and confirmation for destructive operations. | Interaction / visual |
| Low | Admin shell/navigation/session: `components/admin/navigation.tsx`, `app/admin/(dashboard)/layout.tsx` | Destination navigation, language, view-store, sign-out, save and session controls remain text-labeled. New-product and back-navigation actions use shared icon-plus-text treatment. No account/profile action was found. | Keep the navigation and session actions labeled; no icons are needed where labels provide clearer recognition. Do not change navigation structure or Owner/Staff visibility. | Visual / responsive |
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

- `components/admin/navigation.tsx` and `app/admin/(dashboard)/layout.tsx` — text navigation, locale switch, view-store, sign-out, role chip; labels remain the clearest treatment.
- `components/admin/records.tsx` — labeled native search/filter controls; shared icon-plus-text inventory Edit, product Edit/Review, and template actions; empty states remain textual.
- `components/admin/catalog.tsx` — shared icon-plus-text add brand, edit brand, prepare SKU, edit option, add/remove variant actions; taxonomy save, evidence, approval/rejection, validation navigation, and product save remain labeled.
- `components/admin/fields.tsx` — shared icon-plus-text Add/Remove fact/image controls; destructive treatment and existing native confirmations remain.
- `components/admin/order-actions.tsx` — shared X close control in cancellation dialog; save fulfillment, status changes, Keep order, and confirmation remain explicit text.
- `components/admin/sourcing.tsx` — save, review, CSV preview/apply, and plan actions.
- `components/admin/commerce-settings.tsx` — save-zone and save-promotion form actions.
- `components/admin/login.tsx` — sign-in action.
- Route-level: `app/admin/(dashboard)/page.tsx`, `[...area]/page.tsx`, `orders/page.tsx`, `orders/[number]/page.tsx`, `promos/page.tsx`, `delivery/page.tsx`, `variant-plans/page.tsx`, `error.tsx`, `app/admin/login/page.tsx` — shared icon-plus-text new-product, back, filter and pagination actions; retry and decision actions remain text.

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
- **Admin adoption:** Implemented in `components/admin/catalog.tsx`, `fields.tsx`, `records.tsx`, `order-actions.tsx`, `app/admin/(dashboard)/page.tsx`, `[...area]/page.tsx`, and order list/detail pages. Repetitive compact actions use shared icon-plus-text treatment; filter and pagination are consistent; the cancellation dialog has a shared close control. Existing Owner-only review conditions, staff access, routes, confirmations, and submit handlers were not changed. Navigation/session actions remain labeled text.
- **Other audited findings:** Not implemented in this phase.

## Verification needed

TypeScript and scoped ESLint passed after Admin adoption. The Storefront regression tests passed (13 tests); Admin validation/catalog unit tests passed (19 tests). `git diff --check` passed. Review English and Arabic at mobile and desktop widths, including 320px/390px and a desktop viewport. Check header badge placement, product-card wrap and feedback, drawer/dialog controls, tooltip placement, keyboard tab/focus, Escape and focus restoration, pressed/busy/disabled states, zoom, and Owner/Staff Admin screens. No new screenshot or browser interaction scenario is claimed as verified.

## Review boundary

Source implementation of the shared foundation and Storefront/Admin adoption is complete. Browser verification and the other lower-priority audit findings remain open for future work.
