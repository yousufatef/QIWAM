# Catalog sourcing

Use **Admin → Variant Plans** to work through the 31 approved options. The Products table shows how many options have missing data, are ready for review, or are verified. Each product links to its sourcing plans.

| Status | Meaning |
| --- | --- |
| Pending | No sourcing fields have been entered. |
| Partially Sourced | Some data exists and required fields are still missing. |
| Ready for Review | Required fields are filled and an owner can check the evidence. |
| Verified | An owner explicitly verified the current sourcing data. Editing any sourced value clears verification. |

Owner and staff accounts can edit sourcing and run CSV imports. Owners verify sourcing. Product and slot identities come from the existing plans. Source brand and supplier names are stored privately as text. Saving or verifying a plan creates no brand, supplier, SKU, inventory, or publication records. The summary counts a product as eligible for SKU creation when it has at least one verified plan with no linked commercial variant. Creating that SKU is a later explicit save and requires the reviewed SKU, pack, selling price and stock. Its initial state is inactive.

Health & Wellness plans need an additional regulatory reference for sourcing review. Owner sourcing verification does not grant regulatory approval. The existing exact-SKU workflow continues to evaluate Egyptian product classification, applicable registration or authorization, label, warnings, claims and channel eligibility before activation.

## CSV workflow

1. Choose **Download CSV** for a UTF-8 export with one row per plan and existing sourcing values.
2. Fill or revise the sourcing fields. Use a fresh export for each editing batch.
3. Upload the CSV and select **Preview import**. Review each row’s errors, missing fields and resulting status.
4. Select **Apply reviewed import** when there are changes and every row is valid. A record changed after export or preview requires a fresh export. The import applies its changes in one transaction.

The first eight columns are `product_slug`, `plan_key`, `product_title`, `product_title_ar`, `target_flavor`, `target_pack`, `sourcing_status`, and `product_version`. The slug and plan key identify the existing record. The English and Arabic titles come from that record and appear in the import preview. Keep both titles unchanged. A mismatch blocks the import, and the import only writes sourcing fields. The version rejects stale edits. Targets and status are display-only. Download a new template if your copy has no Arabic title column.

```csv
product_slug,plan_key,product_title,product_title_ar,target_flavor,target_pack,sourcing_status,product_version,supplier,brand,sku,barcode,packAmount,packUnit,price,stock,images,labelEvidence,regulatoryEvidence,notes
whey-isolate,whey-isolate-1,Whey Isolate,واي بروتين معزول,chocolate,900 g,Pending,2,,,,,,,,,,,,
```

Edit these sourcing columns in the exported template.

| Columns | Validation |
| --- | --- |
| `supplier`, `brand`, `sku` | Required for review. SKU must be unique across sourcing plans and unrelated commercial variants. |
| `barcode` | Optional text. Preserve leading zeroes. Duplicate nonblank barcodes across sourcing plans are flagged. |
| `packAmount`, `packUnit` | Positive exact labeled amount with `g`, `kg`, `mL`, `L`, or `count`. Count must be whole. |
| `price`, `stock` | Whole nonnegative EGP and units. Zero is an explicit value. A blank retains missing status or clears a previous value. |
| `images`, `labelEvidence` | Required for review. Enter HTTPS links or plain document references on separate lines. |
| `regulatoryEvidence` | Required for Health & Wellness sourcing review. |
| `notes` | Optional source notes. |

Quoted cells support commas, quotes and line breaks. Keep SKU and barcode columns as text in spreadsheet editors. Formula-looking text is escaped in exports. Empty sourcing cells clear previous values. CSV can save incomplete sourcing for later completion and cannot assign Verified. Maximum input is 100 rows and 200 KB through the dashboard.

## Data storage

Sourcing fields and editor and verifier metadata are stored on the existing planned options in product JSON. No schema migration is required. Catalog writes preserve sourcing, share the existing transaction lock, and use product versions to reject stale edits. Plans and sourcing data are excluded from public product responses.

## Verification

The production build, TypeScript, ESLint, and 43 tests passed. Isolated PostgreSQL tests covered roles, duplicate SKUs, stale edits, read-only previews, atomic imports, verification resets, and separate wellness approval. Edge tested the workspace at 390 and 1280 px against the configured Neon database. It loaded 27 products and 31 pending plans, previewed all 31 CSV rows, and verified zero public products and zero Neon writes.

The bilingual update passed the production build, TypeScript, ESLint, and all 44 project tests. The workspace export matched both stored titles for all 31 Neon plans and retained its UTF-8 BOM. Edge showed both titles on all 31 dry-run rows. Disposable PostgreSQL checks rejected title edits, preserved Arabic sourcing text and identifier leading zeros, rejected stale previews, and rolled back a forced failure on the second write. Neon received zero writes.
