# Cloudinary and Resend integrations

## Status

Cloudinary upload, ownership/reference tracking, deletion queue, and Resend outbox/dispatch are implemented. Unit and local verification status is recorded in the implementation checklist. Production readiness is **blocked**: no Production database migration or environment change was performed, and the Resend sender domain is not verified.

## Cloudinary

The Admin upload endpoint is owner-only and accepts JPEG, PNG, and WebP images up to 4 MiB. It verifies file signatures as well as MIME type, stores the Cloudinary public ID and secure transformed URL, and assigns UUID-based IDs under `qawam/products/`. The 4 MiB cap leaves room for multipart overhead below the common 4.5 MiB serverless request limit; avoid enabling a platform beta body-size feature as a dependency. The product editor keeps image order; the first image is primary. Product and taxonomy saves attach referenced assets and queue removed assets only after checking current product, variant, taxonomy, and order snapshot references. Failed upload registration is compensated with a provider deletion attempt; if compensation also fails, the asset is re-registered as `delete_pending` for the cleanup sweep. Old unattached uploads are swept after 24 hours.

Set `CLOUDINARY_URL` on the server only. Do not expose the API secret to browser code. Keep `MEDIA_ASSETS_ENABLED=false` until migrations `0003` and `0004` are applied to that environment; media registry work, upload, and cleanup stay disabled by default so catalog writes and the scheduled sweep do not query an absent table. The configured Free plan includes 25 monthly credits; no paid upgrade is required by this implementation. Transformations use bounded dimensions and automatic format/quality; transformed delivery may consume credits, so review Cloudinary usage before enabling bulk imports or repeated transformations.

## Resend

Order confirmation, owner notification, and order status changes are inserted into `commerce_email_outbox` in the same database transaction as their corresponding order event. Delivery happens after the response on a best-effort basis, with the outbox retaining pending work, plus a protected scheduled sweep. Provider idempotency keys derive from each event and remain stable across retries. The current policy makes at most four attempts, with backoff and a 23-hour retry window so no retry is sent after Resend's 24-hour idempotency window. Final failures and missing recipients remain visible in the owner-only `GET /api/admin/email/outbox` response. It reports counts and safe event metadata, not addresses or message content.

Use `EMAIL_FROM`, `RESEND_API_KEY`, and explicitly set `EMAIL_ENABLED=true` only after migrations `0003` and `0004` are applied to that environment. COD order placement writes outbox rows transactionally even when email sending is disabled, so enabling real orders requires the outbox migration. `EMAIL_FROM_VERIFIED=true` is required in Production, and `@resend.dev` is rejected as a Production sender. With `onboarding@resend.dev`, the integration only permits Resend's documented `delivered@resend.dev` simulation address; it does not represent delivery to a real mailbox. Do not use customer/owner addresses with this restricted sender. `MAIL_FROM` is still accepted as a legacy sender fallback.

Email content uses the order's saved Arabic or English locale, with escaped user/catalog content and responsive inline HTML. Customer email events without an address and owner events without `STORE_EMAIL` stay queued and are reported as pending with a safe reason.

## Environment setup

Add values separately to local Development, Vercel Preview, and Vercel Production settings. `.env.example` contains placeholders only. Never copy Production secrets into a local file or commit credentials.

```dotenv
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
MEDIA_ASSETS_ENABLED=false
RESEND_API_KEY=re_...
EMAIL_FROM=onboarding@resend.dev
EMAIL_ENABLED=false
EMAIL_FROM_VERIFIED=false
STORE_EMAIL=
CRON_SECRET=<long-random-secret>
```

Keep email disabled until the sender and recipient policy for that environment is configured. Set `EMAIL_FROM_VERIFIED=true` only after verifying the sending domain in Resend. A Vercel deployment URL is not an email sending domain.

The scheduled route `/api/cron/integrations` requires `Authorization: Bearer <CRON_SECRET>`. `vercel.json` schedules a daily sweep, suitable for Vercel Hobby's daily schedule limit. The after-response dispatch improves latency but is best effort; the daily cron means this setup does not promise a short retry SLA. Upgrade the scheduling/worker arrangement only when operational retry latency requires it.

## Database and release steps

The additive migrations `0003_fearless_peter_quill.sql` and `0004_huge_scarlet_witch.sql` create the media asset registry, email outbox, and retry-window timestamp. They have **not** been applied to any database in this task. Review the SQL, back up the target environment, and apply them through the approved release process to Development, then Preview, before considering Production. Keep `MEDIA_ASSETS_ENABLED=false` and `EMAIL_ENABLED=false` until the migrations exist in each environment. Demo quote-only launch does not need these migrations; real COD order placement does because it records email events even with delivery disabled.

## Verification

Automated tests cover signature/MIME validation, size limits, template language/escaping, and sender configuration behavior. A live Cloudinary test uploaded one tiny synthetic image and successfully deleted the exact generated test asset. Resend accepted a synthetic no-customer-data email to `delivered@resend.dev`; Resend documents this address for simulating a successful delivery event, so it does not prove delivery to a human inbox. This provider test was successful, but browser verification and database-backed outbox integration require an authenticated non-Production Admin session and an isolated database with the migrations applied. No browser runner or disposable local database is available in this workspace.

## Remaining gates

- Apply and verify the additive migration in each non-Production environment.
- Add Cloudinary and Resend credentials to separate Vercel environment scopes.
- Configure `STORE_EMAIL` and an authorized Resend test recipient policy.
- Acquire and verify an owned sending domain before Production customer email is enabled.
- Confirm Vercel cron execution and monitor outbox/media failures.
- Perform authenticated Admin and Storefront browser checks with a non-Production database.
