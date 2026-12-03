CREATE TYPE "public"."commerce_status" AS ENUM('pending', 'confirmed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."commerce_promo_kind" AS ENUM('percent', 'fixed');--> statement-breakpoint
CREATE TABLE "commerce_order_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"orderId" uuid NOT NULL,
	"status" "commerce_status" NOT NULL,
	"actorId" uuid,
	"note" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "commerce_order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"orderId" uuid NOT NULL,
	"variantId" uuid NOT NULL,
	"sku" text NOT NULL,
	"title" jsonb NOT NULL,
	"option" jsonb NOT NULL,
	"image" text,
	"unitPrice" bigint NOT NULL,
	"qty" integer NOT NULL,
	"deducted" integer NOT NULL,
	"restored" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "commerce_order_item_valid" CHECK ("commerce_order_items"."unitPrice" >= 0 and "commerce_order_items"."qty" between 1 and 20
    and "commerce_order_items"."deducted" between 0 and "commerce_order_items"."qty" and "commerce_order_items"."restored" between 0 and "commerce_order_items"."deducted")
);
--> statement-breakpoint
CREATE TABLE "commerce_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" text NOT NULL,
	"idempotencyKey" uuid NOT NULL,
	"status" "commerce_status" DEFAULT 'pending' NOT NULL,
	"locale" text NOT NULL,
	"payment" text DEFAULT 'cod' NOT NULL,
	"customerName" text NOT NULL,
	"phone" text NOT NULL,
	"email" text,
	"zoneCode" text NOT NULL,
	"zoneName" jsonb NOT NULL,
	"city" text NOT NULL,
	"address" text NOT NULL,
	"landmark" text,
	"notes" text,
	"daysMin" integer NOT NULL,
	"daysMax" integer NOT NULL,
	"subtotal" bigint NOT NULL,
	"discount" bigint NOT NULL,
	"deliveryFee" bigint NOT NULL,
	"total" bigint NOT NULL,
	"promoCode" text,
	"courier" text,
	"courierReference" text,
	"fulfillmentNote" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "commerce_orders_number_unique" UNIQUE("number"),
	CONSTRAINT "commerce_orders_idempotencyKey_unique" UNIQUE("idempotencyKey"),
	CONSTRAINT "commerce_order_totals_valid" CHECK ("commerce_orders"."subtotal" >= 0 and "commerce_orders"."discount" between 0 and "commerce_orders"."subtotal"
    and "commerce_orders"."deliveryFee" >= 0 and "commerce_orders"."total" = "commerce_orders"."subtotal" - "commerce_orders"."discount" + "commerce_orders"."deliveryFee"),
	CONSTRAINT "commerce_order_is_cod" CHECK ("commerce_orders"."payment" = 'cod')
);
--> statement-breakpoint
CREATE TABLE "commerce_promos" (
	"code" text PRIMARY KEY NOT NULL,
	"kind" "commerce_promo_kind" NOT NULL,
	"value" bigint NOT NULL,
	"minSubtotal" bigint DEFAULT 0 NOT NULL,
	"expiresAt" timestamp with time zone,
	"usageLimit" integer,
	"usedCount" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	CONSTRAINT "commerce_promo_valid" CHECK (
  "commerce_promos"."value" > 0 and ("commerce_promos"."kind" <> 'percent' or "commerce_promos"."value" <= 100)
  and "commerce_promos"."minSubtotal" >= 0 and "commerce_promos"."usedCount" >= 0
  and ("commerce_promos"."usageLimit" is null or ("commerce_promos"."usageLimit" > 0 and "commerce_promos"."usageLimit" >= "commerce_promos"."usedCount"))
)
);
--> statement-breakpoint
CREATE TABLE "commerce_tracking_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "delivery_zones" (
	"code" text PRIMARY KEY NOT NULL,
	"fee" bigint,
	"daysMin" integer,
	"daysMax" integer,
	"active" boolean DEFAULT false NOT NULL,
	CONSTRAINT "delivery_zone_valid" CHECK (
  ("delivery_zones"."fee" is null or "delivery_zones"."fee" >= 0)
  and ("delivery_zones"."daysMin" is null or "delivery_zones"."daysMin" > 0)
  and ("delivery_zones"."daysMax" is null or "delivery_zones"."daysMax" > 0)
  and ("delivery_zones"."daysMin" is null or "delivery_zones"."daysMax" is null or "delivery_zones"."daysMax" >= "delivery_zones"."daysMin")
  and (not "delivery_zones"."active" or ("delivery_zones"."fee" is not null and "delivery_zones"."daysMin" is not null and "delivery_zones"."daysMax" is not null))
)
);
--> statement-breakpoint
ALTER TABLE "commerce_order_events" ADD CONSTRAINT "commerce_order_events_orderId_commerce_orders_id_fk" FOREIGN KEY ("orderId") REFERENCES "public"."commerce_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commerce_order_events" ADD CONSTRAINT "commerce_order_events_actorId_admin_users_id_fk" FOREIGN KEY ("actorId") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commerce_order_items" ADD CONSTRAINT "commerce_order_items_orderId_commerce_orders_id_fk" FOREIGN KEY ("orderId") REFERENCES "public"."commerce_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commerce_order_items" ADD CONSTRAINT "commerce_order_items_variantId_catalog_variants_id_fk" FOREIGN KEY ("variantId") REFERENCES "public"."catalog_variants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commerce_orders" ADD CONSTRAINT "commerce_orders_zoneCode_delivery_zones_code_fk" FOREIGN KEY ("zoneCode") REFERENCES "public"."delivery_zones"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commerce_orders" ADD CONSTRAINT "commerce_orders_promoCode_commerce_promos_code_fk" FOREIGN KEY ("promoCode") REFERENCES "public"."commerce_promos"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "commerce_order_events_order_idx" ON "commerce_order_events" USING btree ("orderId","id");--> statement-breakpoint
CREATE INDEX "commerce_order_items_order_idx" ON "commerce_order_items" USING btree ("orderId");--> statement-breakpoint
CREATE INDEX "commerce_orders_status_created_idx" ON "commerce_orders" USING btree ("status","createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "commerce_orders_created_idx" ON "commerce_orders" USING btree ("createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "commerce_orders_phone_idx" ON "commerce_orders" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "commerce_tracking_expiry_idx" ON "commerce_tracking_limits" USING btree ("expiresAt");
--> statement-breakpoint
INSERT INTO "delivery_zones" ("code") VALUES
  ('cairo'),
  ('giza'),
  ('alexandria'),
  ('dakahlia'),
  ('red-sea'),
  ('beheira'),
  ('fayoum'),
  ('gharbia'),
  ('ismailia'),
  ('monufia'),
  ('minya'),
  ('qalyubia'),
  ('new-valley'),
  ('suez'),
  ('aswan'),
  ('asyut'),
  ('beni-suef'),
  ('port-said'),
  ('damietta'),
  ('sharqia'),
  ('south-sinai'),
  ('kafr-el-sheikh'),
  ('matrouh'),
  ('luxor'),
  ('qena'),
  ('north-sinai'),
  ('sohag');
