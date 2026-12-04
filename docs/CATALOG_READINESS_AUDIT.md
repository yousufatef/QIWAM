# Qawam catalog readiness audit

**Pre-demo baseline verified 4 December 2026.** In that audit, all 27 products were drafts that matched the approved assortment by slug, category, type and both titles. All five departments and 18 categories were active. No official SKU rows, brand assignments, descriptions, images, configured attributes or label facts were present. The brand and verification tables were empty. For the current Neon Development demo counts and commercial status, see the [implementation checklist](IMPLEMENTATION_CHECKLIST.md#current-stage).

| Department | Matching product drafts | Planned variant slots | Persisted variants |
| --- | ---: | ---: | ---: |
| Sports Supplements | 6 | 10 | 0 |
| Skincare | 8 | 8 | 0 |
| Hair Care | 3 | 3 | 0 |
| Personal Care | 6 | 6 | 0 |
| Health & Wellness | 4 | 4 | 0 |
| **Total** | **27** | **31** | **0** |

No product identity or taxonomy mismatches were found. No approved SKU register was identified in the workspace or the targeted Google Drive search. The option specifications in the table come from the approved [assortment configuration](../config/assortment.ts). Each slug identifies the matching existing Neon draft. All listed flavors, pack ranges and serving counts are sourcing targets. “Open” means one planned variant whose exact options are still to be sourced.

## Product and variant mapping

| Category | Existing product | Database slug | Planned variant slots | Additional sourcing or publication requirements |
| --- | --- | --- | --- | --- |
| Protein Powders | Whey Concentrate/Blend | `whey-concentrate-blend` | 4. Chocolate 850–900 g, chocolate 1.7–2.3 kg, strawberry 850–900 g, strawberry 1.7–2.3 kg | Label serving size, servings per container, and protein per serving |
| Protein Powders | Whey Isolate | `whey-isolate` | 1. Chocolate 900 g | Label serving size, servings per container, and protein per serving |
| Creatine | Creatine Monohydrate | `creatine-monohydrate` | 2. Unflavored 150 g and unflavored 300 g | Label serving size, servings per container, and creatine monohydrate per serving |
| Pre-Workout | Caffeinated Pre-Workout Powder | `caffeinated-powder` | 1. Fruit punch, 30 servings target | Exact net content, label serving information, caffeine per serving, and label warnings |
| Mass Gainers | Mass-Gainer Powder | `mass-gainer-powder` | 1. Chocolate, 2.5–3 kg | Label serving information, calories and protein per serving |
| Amino Acids | BCAA Powder | `bcaa-powder` | 1. Fruit punch, 30 servings target | Exact net content, label serving information, and BCAA per serving |
| Facial Cleansers | Gentle Hydrating Cleanser | `gentle-hydrating` | 1. Open | Verify gentle formulation and any supported skin-type claims |
| Facial Cleansers | Gentle Foaming Cleanser | `gentle-foaming` | 1. Open | Verify gentle formulation and any supported skin-type claims |
| Facial Moisturizers | Lightweight Gel-Cream | `lightweight-gel-cream` | 1. Open | Verify texture and any supported skin-type claims |
| Facial Moisturizers | Rich Cream | `rich-face-cream` | 1. Open | Verify texture and any supported skin-type claims |
| Facial Sunscreens | Hydrating Facial Sunscreen | `hydrating-sunscreen` | 1. Open | Required finish, SPF value, SPF Plus flag, and untinted flag are missing |
| Facial Sunscreens | Matte Facial Sunscreen | `matte-sunscreen` | 1. Open | Required finish, SPF value, SPF Plus flag, and untinted flag are missing |
| Face Serums | Niacinamide Serum | `niacinamide` | 1. Open | Verify formula and supported claims |
| Face Serums | Vitamin C Serum | `vitamin-c` | 1. Open | Verified form, concentration, stability reference and claims reference are missing |
| Shampoo | Gentle Everyday Shampoo | `everyday-shampoo` | 1. Open | Verify everyday-use formulation and label directions |
| Conditioner | Lightweight Detangling Conditioner | `detangling-conditioner` | 1. Open | Required rinse-out use mode is missing |
| Leave-In Care | Moisturizing Leave-In Cream | `leave-in-cream` | 1. Open | Required leave-in use mode is missing |
| Body Cleansing | Gentle Daily Body Wash | `body-wash` | 1. Open | Verify one scent and one pack, plus label directions |
| Body Cleansing | Gentle Cleansing Bar | `cleansing-bar` | 1. Open | Verify one scent and one pack, plus label directions |
| Body Moisturizers | Lightweight Daily Body Lotion | `body-lotion` | 1. Open | Bilingual texture, skin feel and intended use are missing. Verify one scent and one pack |
| Body Moisturizers | Rich Body Cream for Dry Skin | `body-cream` | 1. Open | Bilingual texture, skin feel and intended use are missing. Verify one scent and one pack |
| Underarm Care | Odor-control Deodorant | `deodorant` | 1. Open | Required odor-control function is missing. Verify one scent and one pack |
| Underarm Care | Sweat-control Antiperspirant | `antiperspirant` | 1. Open | Required sweat-control function is missing. Verify one scent and one pack |
| Vitamins & Multivitamins | General Adult Multivitamin | `multivitamin` | 1. Open | Pack count, serving size, servings per container, and declared nutrients and amounts per serving |
| Vitamins & Multivitamins | Vitamin D3 | `vitamin-d3` | 1. Open | Pack count, verified classification, exact strength, serving information, and label warnings |
| Minerals | Magnesium Bisglycinate | `magnesium-bisglycinate` | 1. Open | Pack count, serving information, elemental magnesium per serving, and separate compound weight when declared |
| Omega-3 | Omega-3 Fish Oil | `fish-oil` | 1. Open | Pack count, serving information, and separately declared EPA and DHA per serving |

## What blocks database entry

- All 31 slots lack a verified SKU, exact net content with units, approved EGP price and confirmed inventory. The database requires a unique SKU, and the admin validator requires a nonblank SKU, a positive single pack amount, and a price even for an inactive variant. Inventory must be a nonnegative count or explicitly unlimited. Zero stock and unlimited stock both carry operational meaning.
- The 30-serving targets describe servings per container. Enter net content, unit count where applicable, serving size and servings per container independently after checking the label.
- The four Health & Wellness drafts have no verification evidence. Each sourced exact SKU must be saved inactive, reviewed for its Egyptian classification, applicable registration or authorization, label, warnings, permitted claims and sales-channel eligibility, and approved by an owner before activation. Assess the exact Vitamin D3 SKU independently.
- Obtain exact SKU data and commercial confirmation from the sourcing record. Match each row to its existing product slug, validate it through the existing admin import dry run, and create eligible variant records inactive. Review publication separately against the existing gates.

## Changes and verification

The existing admin import dry run rolled back successfully. The subsequent import stored the 31 approved option plans in the existing product JSON on the 27 matching Neon drafts. It left IDs, product fields, taxonomy and status values intact and created zero commercial variants. A post-write read verified all expected option keys and relationships and found no duplicates.

The Products list shows saved SKU counts and the number of unsourced plans. The product editor opens the existing variant form from a selected plan. SKU, exact pack, price and stock start blank, and incomplete rows cannot be saved. An actual SKU can be linked to only one plan on its product, with the required planned flavor when applicable. Plans and plan links are private admin data.

The workspace app connected to Neon returned HTTP 200 with zero public products. A draft detail returned 404 and a dry run attempting to publish the draft without any active variant was rejected. An isolated test catalog verified eligible SKU, price, stock, and English and Arabic detail rendering, alongside private-field filtering. Public listing verification against sourced Qawam SKUs and hosted deployment verification remain open.

### Implementation references

- [Variant request validation](../server/modules/catalog/schemas.ts)
- [Catalog storage](../server/db/schema.ts)
- [Publication and label validation](../lib/catalog/rules.ts)
- [Admin save, dry-run import and verification](../server/modules/catalog/service.ts)
