CREATE TABLE "commerce_tracking_links" (
	"orderId" uuid PRIMARY KEY NOT NULL,
	"trackingTokenHash" text NOT NULL,
	"trackingTokenExpiresAt" timestamp with time zone,
	CONSTRAINT "commerce_tracking_links_trackingTokenHash_unique" UNIQUE("trackingTokenHash"),
	CONSTRAINT "commerce_tracking_hash_valid" CHECK ("commerce_tracking_links"."trackingTokenHash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "commerce_tracking_links" ADD CONSTRAINT "commerce_tracking_links_orderId_commerce_orders_id_fk" FOREIGN KEY ("orderId") REFERENCES "public"."commerce_orders"("id") ON DELETE cascade ON UPDATE no action;