# Owner-managed catalog and publication readiness

QAWAM's owner manages the catalog in Admin. The owner creates products and variants directly, chooses their brand and category, enters bilingual content and media URLs, and sets SKU, pack, selling price, compare-at price, stock, and active state. Optional product templates are starting points only. A supplier, sourcing record, purchasing plan, quote, or supplier approval is never required to save or publish a product.

This is the current publication runbook. The retired supplier workflow is summarized in [CATALOG_SOURCING.md](CATALOG_SOURCING.md) and is not used by the application.

## Owner workflow

1. Sign in to `/admin`. In **Products**, choose **New product** or an optional template. Set a stable slug, category and type, optional brand, English and Arabic title and description, any applicable attributes, and product media. Admin currently accepts HTTPS image URLs; a signed image-upload service is not implemented.
2. Use **Add variant** to create a SKU directly. Enter its unique SKU, positive pack amount and unit, applicable flavor or scent, selling price, optional compare-at price, stock (or unlimited), variant images, and active state. Save the product. No plan or approval from a supplier is involved.
3. Review the server validation response. The app checks category/type consistency, configured attributes and facts, unique variant identities and normalized pack/flavor/scent combinations, supported units, stock and price shapes, compare-at greater than price, and category-specific label rules. The product must have an English title, required category attributes, and at least one active variant before publication.
4. For an ordinary category, set the variant active and product published, then save. Public visibility also requires active department and category taxonomy. A zero-stock variant can be listed as sold out; it cannot be purchased.
5. For Health & Wellness, create the SKU inactive. Submit the exact-SKU classification, applicable authorization, label, warnings, allowed claims, sales-channel evidence, and expiry when applicable. An owner must approve the current review. Then activate the SKU and publish the product. Any change to the fingerprinted identity, pack, label content, facts, or media makes the old approval stale; expired, rejected, or withdrawn reviews fail closed.
6. For a Vitamin C serum, enter the bilingual ingredient form, concentration, stability reference, and claims reference on the variant. An owner separately approves these fields for that SKU. Supplier or purchasing data is not part of this review.
7. Verify the English and Arabic listing and detail pages, brand, media, selected SKU, prices, compare-at discount, stock, and any evidence-dependent product details. Deactivate a variant or unpublish a product to remove it from the public catalog.

## Bulk catalog CSV

Admin → Products can export the catalog and preview an import before applying it. The UTF-8 CSV has one row per variant (or one row for a product without variants). It stores full product and variant objects in `product_json` and `variant_json` cells, along with product slug, version, and variant ID. Keep repeated product JSON, IDs, and versions identical across a product's rows. Use the preview to validate the file before applying it. Existing product versions reject stale imports. The import uses the normal transactional product save rules; persisted variants cannot be removed, and Health & Wellness approvals cannot be imported or bypassed.

The separate `POST /api/admin/products/import` JSON endpoint remains available with the same dry-run and save validation. Public prices, inventory, and eligibility are always read from the server-side catalog and rechecked for cart validation and checkout.

## Server-enforced publication rules

| Area | Rule |
| --- | --- |
| Product identity | Category and type must match. Existing slugs are stable. A selected brand must exist. Product title, attributes, facts, goal codes, and units are validated. |
| Variants | SKU and variant IDs are unique per product; normalized pack/flavor/scent/count combinations cannot be duplicated. Pack amount is positive, price and compare-at are nonnegative whole EGP amounts, compare-at must exceed price, and stock is a nonnegative integer or explicit unlimited. |
| Publication | English title, one active variant, required category attributes, and type-specific rules are required. Product and variant active flags are owner-controlled. Category and department must also be active for public visibility. |
| Catalog media | Image URLs must be HTTPS (except local demo fixture paths in the isolated demo mode). Media remains owner-entered. A signed upload pipeline remains future work. |
| Health & Wellness | Each active variant requires a current owner-approved exact-SKU review. Fingerprints cover SKU, brand, category/type, copy and warnings, imagery, pack, serving information, and label facts. Expiry, rejection, edits, and withdrawal fail closed. Private evidence and review metadata are omitted from public product APIs. |
| Vitamin C | The form, concentration, stability reference, and claims reference must be complete and internally consistent. The owner review is tied to the exact SKU and these fields; only reviewed display data reaches the public API. |

Routine price and stock edits do not invalidate a wellness or Vitamin C review. The server remains authoritative for cart validation, quotes, and order stock deduction.

## Data and migration safety

The catalog uses existing product and variant tables; supplier workflow data was stored in JSON payloads rather than separate sourcing tables. No migration or production database write is required for retiring that workflow. Existing supplier-plan JSON is retained as hidden legacy data when an existing product is edited, but it is not returned by Admin or public catalog APIs, exported in catalog CSV, or consulted by validation, pricing, or publication. Existing variant plan links are likewise ignored and retained only in stored JSON. No records are seeded, reset, or cleaned by this code change.

The old `vitaminCSource` JSON key is read as the current `vitaminCEvidence` field for compatibility. Updating a variant saves the current evidence field; a review whose fingerprint no longer matches remains invalid until an owner reviews it again.

## Verification status

The feature changes add unit coverage for direct owner-managed validation and catalog CSV round trips, and disposable PostgreSQL integration coverage for direct product/SKU publication, CSV dry-run/apply, and the independent wellness approval gate. See the current run results in the [implementation checklist](IMPLEMENTATION_CHECKLIST.md). Hosted catalog data and image upload remain environment-dependent and are not claimed as verified here.
