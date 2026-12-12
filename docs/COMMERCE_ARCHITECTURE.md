# COD commerce architecture

This phase adds guest checkout for the existing sellable catalog variants. The original specification defines the Egyptian address, COD, 1,500 EGP free-shipping threshold, promotion arithmetic, and status graph. Existing category, publication, and exact-SKU verification rules apply at checkout.

## Lifecycle

1. The guest enters a name, Egyptian mobile number, optional email, governorate, city, street address, and optional landmark and notes. The server normalizes the phone to Egyptian E.164. Only configured, active governorates can accept orders.
2. A read-only quote calculates EGP line prices, stock, discount, delivery fee, ETA and the total. Free shipping uses the subtotal after discount. The quote identifier binds the reviewed SKU prices, quantities, totals and delivery terms. Changes require the guest to review a fresh quote.
3. Placement locks the idempotency key, shares the catalog write lock, and locks variant rows in UUID order. In one database transaction it checks publication, wellness approval, stock, zone, promotion limits and quote freshness, deducts finite stock, increments the catalog version, records snapshots and writes the initial status. An exact-key retry returns the original receipt without another deduction. Browsing and quotes do not hold stock.
4. An authenticated owner or staff member can confirm, ship, mark out for delivery, deliver or cancel using the status graph. The order row is locked before a status update. Staff and owners manage fulfillment, while owners configure rates and promotions. Tracking can show the courier name and customer-visible courier reference. Private fulfillment notes and cancellation reasons stay in admin. Delivery status records fulfillment and leaves cash reconciliation to a separate process.
5. Cancellation of a pending or confirmed order releases the original finite deductions exactly once. Cancellation following dispatch requires physical return confirmation before restoring stock. An originally unlimited SKU is never incremented. If a formerly finite SKU is currently unlimited, it stays unlimited and the actual restoration log records no increment. Cancellation also releases the original promotion use. Delivered and cancelled orders are final.
6. The guest receives a random order number and a signed, scoped tracking credential. The credential stays in session storage and is sent by POST. Guests on another device can recover access with their order number and normalized phone. Lookups are rate-limited and give a generic mismatch response. Public results allowlist the status timeline, item summary, totals, governorate, city and courier details. They omit phone, email, street, customer name, notes, and internal actor information.

### Internal Admin order alerts

The authenticated Admin shell polls every 10 seconds while visible. It reads committed `pending` creation events from the existing order history and returns a pending count, an unread count, and up to five unread order numbers. Placement holds the catalog write lock through commit, so a later creation event cannot become visible before an earlier one. Status changes update the pending count without creating additional arrival alerts. Courier details must remain present after dispatch and before delivery.

Unread acknowledgments and the sound preference are stored per Admin account in the browser. On a first visit, recorded arrivals are unread. Opening, reloading, or returning to a hidden tab establishes a silent baseline. Mark all as read acknowledges the arrivals in the current view. Tabs for the same account share this state and deduplicate live alerts using browser storage and Web Locks where supported. Separate browser profiles have independent state. Audio starts after browser interaction when supported, and the visual alert is available even when audio is muted or blocked. Multiple arrivals in one poll can share one alert.

The existing transactional email outbox remains separate from the Admin feed. WhatsApp and external order-status notification work are deferred to post-launch.

| Status | Allowed next states |
| --- | --- |
| Pending | Confirmed, Cancelled |
| Confirmed | Shipped, Cancelled |
| Shipped | Out for delivery, Delivered, Cancelled |
| Out for delivery | Delivered, Cancelled |
| Delivered, Cancelled | Final |

## Additive migration

| Table | Purpose |
| --- | --- |
| `delivery_zones` | Governorate code, EGP fee, minimum/maximum delivery days, enabled flag. Seed the 27 names as inactive with rates and ETAs unset. |
| `commerce_promos` | Unique uppercase code, percentage/fixed discount, minimum subtotal, expiry, use cap, enabled flag and counter. |
| `commerce_orders` | Unique UUID idempotency key and public number, address/contact snapshot, status, fulfillment metadata, COD, immutable price/delivery snapshots, and optional promotion reference. |
| `commerce_order_items` | Order relationship, catalog variant reference, bilingual product/options snapshots, SKU, image, unit price, quantity, deducted units and restored units. |
| `commerce_order_events` | Append-only status history with timestamp, admin actor and internal cancellation details. |
| `commerce_tracking_limits` | Expiring hashed client buckets for persistent lookup throttling. |

The migration creates commerce tables, indexes, constraints and inactive zones. It leaves catalog and authentication schemas intact, needs no catalog backfill and creates no orders. Review generated SQL and test migrations and transactions against an isolated database before a live release. Production delivery stays disabled until an owner enters approved rates and ETAs. For application rollback, retain the new tables and any order history.

## Verification milestones

- Architecture and additive schema with no live data writes.
- Server quote and transactional placement, including idempotency and concurrent finite stock.
- Bilingual checkout and success, with stale-price and stock feedback.
- Authenticated admin queue, status, fulfillment, cancellation and shipping configuration.
- Guest tracking, privacy and throttling.
- Database integration tests and bilingual browser checks. Bundles, transactional messaging and notification providers remain tracked separately.

## Request boundaries

| Endpoint | Access and behavior |
| --- | --- |
| `GET /api/delivery-zones` | Active, configured governorates only. |
| `POST /api/quote` | Guest quote from variant IDs, quantities, governorate and optional promo. Reads the current catalog and performs no inventory write. |
| `POST /api/orders` | Guest placement with a reviewed quote and UUID idempotency key. Returns the order number, tracking credential, total and purchased quantities. |
| `POST /api/orders/receipt` | Recovers a committed receipt using the same idempotency key. |
| `POST /api/orders/track`, `POST /api/orders/tracking` | Phone-plus-number lookup and signed-credential detail read. Private tracking responses use `Cache-Control: no-store`. |
| `/api/admin/orders` | Existing admin session protection and CSRF checks for mutations. Exposes the protected queue, details, status and fulfillment. |
| `GET /api/admin/orders/notifications` | Owner and Staff only. Accepts an acknowledged creation-event ID and returns a noncached feed with counts and recent unread order numbers. |
| `/api/admin/delivery`, `/api/admin/promos` | Owner-only shipping and promotion configuration. |

The current implementation shares a transaction-level catalog write lock with product, taxonomy and regulatory changes. This favors consistent stock and publication snapshots at launch volume. If volume warrants reducing lock contention, retain deterministic SKU row ordering and catalog version protections when replacing the shared lock.
