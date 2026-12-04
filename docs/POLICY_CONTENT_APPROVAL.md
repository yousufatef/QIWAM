# Qawam policy and support content approval

Owner approval is pending. The English and Arabic routes display pending notices or existing order-tracking instructions. All six pages use `noindex, follow` and stay outside the sitemap until a publication decision is recorded.

## Existing content and routes

Before S4, the footer linked to departments, catalog, offers, comparison, bag and order tracking. No policy, contact or support page existed. The original specification lists footer policy links, public phone/WhatsApp/email and Instagram, Facebook and TikTok. Its settings and notification sections describe planned integrations. The repository contains no approved public support destination or bilingual legal policy copy. Supplier contacts in the sourcing records and private Admin or notification addresses are outside the customer-facing contact workflow.

| Page | English route | Arabic route | Current public content |
| --- | --- | --- | --- |
| Privacy Policy | `/privacy-policy` | `/ar/privacy-policy` | Pending-approval notice |
| Terms & Conditions | `/terms-and-conditions` | `/ar/terms-and-conditions` | Pending-approval notice |
| Shipping & Delivery Policy | `/shipping-and-delivery` | `/ar/shipping-and-delivery` | Pending-approval notice |
| Return & Refund Policy | `/returns-and-refunds` | `/ar/returns-and-refunds` | Pending-approval notice |
| Contact Us | `/contact` | `/ar/contact` | Pending channels and tracked-order help |
| Customer Support | `/support` | `/ar/support` | Order tracking and pending-channel state |

The support pages use the existing `/track` and `/ar/track` flow. It recovers a guest order using the order number and the mobile number used at checkout. Checkout supports guest COD and quotes delivery by governorate. Development shows examples. Neither those examples nor the internal stock-restoration workflow establishes published shipping or return terms. [Commerce architecture](COMMERCE_ARCHITECTURE.md)

## Business decisions and copy needed

Supply approved **Arabic and English** copy for each row, including the title, page introduction, body sections and public labels. Confirm the effective date and approval owner for each policy, and decide when each page may be indexed.

| Page or shared copy | Decisions needed before approval |
| --- | --- |
| **Store identity** | Confirm the legal seller name, trading name, registration and tax details to publish, jurisdiction and any approved business, correspondence or return addresses. Confirm which details appear across pages and which remain private. |
| **Privacy Policy** | Verify data collected by guest checkout, tracking, support and browser storage (including bag, wishlist, recent searches and tracking credentials). Confirm actual purposes, access, providers and sharing, security and retention practices, optional marketing or analytics, any applicable choices or requests, the handling process and a verified privacy contact. Review deployed services before writing public claims. |
| **Terms & Conditions** | Approve seller and customer responsibilities, purchase eligibility, order acceptance and cancellation, COD collection, prices, taxes and discounts, stock or price changes, product information, complaints and dispute terms. Confirm the effective date and the wording to show at checkout. |
| **Shipping & Delivery Policy** | Approve served locations, fees and free-shipping terms, estimated delivery ranges and cutoffs, handoff and tracking, address changes, failed attempts, damage or loss escalation, and COD handoff. Confirm which ranges are estimates and whether any commitment is approved. Coordinate with C2 and C4. |
| **Return & Refund Policy** | Confirm eligibility, product condition and any category-specific rules, time limits, evidence and request channels, return or collection procedure, fees, exchanges, damaged or incorrect items, refunds for COD, processing times and escalation. Coordinate with C4. |
| **Contact Us** | Approve the exact public contact details and intended purpose of each channel. Decide whether to publish a physical or mailing address, support hours and Cairo-time schedule, and an expected response time. Approve the customer-facing labels. |
| **Customer Support** | Approve support topics, available languages, escalation paths, what information guests should provide and which details they should avoid sharing, and which channels to use for orders, delivery, returns, privacy or general questions. Review the existing tracking instructions in both languages. |

## Public destinations to verify

| Destination | Required approval | Current state |
| --- | --- | --- |
| Phone | Confirm the public business number, ownership, purpose, display format and staffed hours if published. | Pending |
| Email and privacy contact | Confirm the public address or addresses, ownership, intended use and that incoming messages are monitored. | Pending |
| WhatsApp | Confirm the public customer-facing number, ownership and approved click-to-chat wording and templates. I1 implements customer-initiated chat. I4 independently manages private owner alerts and credentials. | Pending |
| Instagram, Facebook and TikTok | Confirm the official HTTPS profile URL for each channel selected for publication, and verify ownership. | Pending |
| Public business or return address | Confirm the exact approved address, purpose, and any published access or delivery instructions. | Pending |
| Order tracking | Use the existing internal, localized route. | Available |

## S4 acceptance after approval

1. Record the approved copy revision, approver, decision date and effective date per page. Review the Arabic and English versions against the same business decisions.
2. Enter approved contact destinations in the storefront contact configuration. Verify ownership and links on the intended target. Keep the public support details separate from notification recipients and credentials.
3. Replace the pending page copy with the approved version. Review canonical, alternate-language and indexing behavior on the intended environment and add approved pages to the sitemap if selected for indexing.
4. Verify all six pages, footer links, language switches, contact links and the tracking path in both locales. Close S4 only after copy, destinations and release-target verification are recorded.
