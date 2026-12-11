# Owner-managed catalog and publication readiness

QAWAM's owner manages departments, categories, product types, brands, attribute definitions, products, variants, pricing, inventory, and images in Admin. Product templates are optional starting points. The catalog uses owner-entered data and has no supplier or procurement dependencies.

This is the current publication runbook. The retired supplier workflow is summarized in [CATALOG_SOURCING.md](CATALOG_SOURCING.md) and is not used by the application.

## Owner workflow

1. Create or edit departments, categories, and brands in Admin. Use **Attributes** to define reusable fields and allowed options. Open a category to manage its product types and choose which fields apply to each product or each variant.
2. In **Products**, create a blank product or start with an optional template. Enter its slug, category and type, bilingual content, and assigned attributes. A brand is optional. Upload images through Cloudinary or enter HTTPS URLs. Use the image editor to replace and reorder images and edit their alt text.
3. Add variants with unique SKUs, applicable options and pack information, prices, and available or unlimited stock. Use **Inventory** for price and stock edits. Before publishing, complete the bilingual product content and image alt text and add at least one purchasable SKU. The server checks the assigned product and SKU fields and applicable approval requirements.
4. For an ordinary category, set the variant active and product published, then save. Public visibility also requires active department and category taxonomy. A zero-stock variant can be listed as sold out; it cannot be purchased.
5. For Health & Wellness, create the SKU inactive. Submit the exact-SKU classification, applicable authorization, label, warnings, allowed claims, sales-channel evidence, and expiry when applicable. An owner must approve the current review. Then activate the SKU and publish the product. Any change to the fingerprinted identity, pack, label content, facts, or media makes the old approval stale; expired, rejected, or withdrawn reviews fail closed.
6. For a Vitamin C serum, enter the bilingual ingredient form, concentration, stability reference, and claims reference on the variant. An owner separately approves these fields for that SKU. Supplier or purchasing data is not part of this review.
7. Verify the English and Arabic listing and detail pages. Deactivate a variant or unpublish a product to remove it from sale. Archive products and SKUs that have order or approval history. Move or reassign dependent records before deleting taxonomy or brands.

## Bulk catalog CSV

Admin → Products can export the catalog and preview an import before applying it. The UTF-8 CSV has one row per variant (or one row for a product without variants). It stores full product and variant objects in `product_json` and `variant_json` cells, along with product slug, version, and variant ID. Keep repeated product JSON, IDs, and versions identical across a product's rows. Use the preview to validate the file before applying it. Existing product versions reject stale imports. The import uses the normal transactional product save rules; persisted variants cannot be removed, and Health & Wellness approvals cannot be imported or bypassed.

The separate `POST /api/admin/products/import` JSON endpoint remains available with the same dry-run and save validation. Public prices, inventory, and eligibility are always read from the server-side catalog and rechecked for cart validation and checkout.

## Server-enforced publication rules

| Area | Rule |
| --- | --- |
| Product identity | Category and type must match. Existing slugs are stable. A selected brand must exist. Product title, attributes, facts, goal codes, and units are validated. |
| Variants | SKU and variant IDs are unique per product; normalized pack/flavor/scent/count combinations cannot be duplicated. Pack amount is positive, price and compare-at are nonnegative whole EGP amounts, compare-at must exceed price, and stock is a nonnegative integer or explicit unlimited. |
| Publication | Bilingual title and description, an image with bilingual alt text, active category and department, and at least one active SKU with positive price and available or unlimited stock are required to publish. Inactive stock can be restored without recreating the SKU. |
| Catalog media | Use the existing Cloudinary upload endpoint or HTTPS URLs. The cleanup worker retains managed media referenced by products, variants, departments, categories, brands, and order snapshots. |
| Health & Wellness | Each active variant requires a current owner-approved exact-SKU review. Fingerprints cover SKU, brand, category/type, copy and warnings, imagery, pack, serving information, and label facts. Expiry, rejection, edits, and withdrawal fail closed. Private evidence and review metadata are omitted from public product APIs. |
| Vitamin C | The form, concentration, stability reference, and claims reference must be complete and internally consistent. The owner review is tied to the exact SKU and these fields; only reviewed display data reaches the public API. |

Routine price and stock edits do not invalidate a wellness or Vitamin C review. The server remains authoritative for cart validation, quotes, and order stock deduction.

## Data and migration safety

Migration `0006_workable_tigra` creates relational taxonomy, type, slug, and assignment records. It backfills the configured baseline along with each database's existing display overrides and optional assignments. It preserves product and variant IDs, payloads, order snapshots, and verification records. Historical supplier-plan and slot fields remain stored for compatibility and are excluded from catalog operations and exports.

The old `vitaminCSource` JSON key remains a read fallback until the variant is saved through the current evidence editor. A review whose fingerprint no longer matches remains invalid until an owner reviews the current evidence.

1. Confirm the deployed database target and take a verified backup. Rehearse on a copy with real legacy shapes. Resolve any unmapped categories, product types, assignments, or invalid option values reported by the migration.
2. Pause catalog edits, run the Drizzle migration against the confirmed target, and deploy the compatible application. Compare record counts and public eligibility before reopening Admin. Drain older application instances before owners create records that depend on the new schema.
3. Check existing collection URLs, checkout, Wellness and Vitamin C status, and the media cleanup queue. Before new-only writes, the previous release can still read the legacy schema. After those writes, roll back only to a release that understands the new schema or fix forward. Keep post-cutover order and stock transactions intact.

## Verification status

The feature changes add unit coverage for direct owner-managed validation and catalog CSV round trips, and disposable PostgreSQL integration coverage for direct product/SKU publication, CSV dry-run/apply, and the independent wellness approval gate. See the current run results in the [implementation checklist](IMPLEMENTATION_CHECKLIST.md). Hosted catalog data and image upload remain environment-dependent and are not claimed as verified here.
