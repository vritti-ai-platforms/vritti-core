ALTER TABLE "commerce"."orders" ALTER COLUMN "status" SET DEFAULT 'UNFULFILLED'::"commerce"."order_status";--> statement-breakpoint
-- An order's address was one line of text; it moves whole into line1, and city, state and pincode stay empty until staff
-- fill them in. A blank one becomes no address
ALTER TABLE "commerce"."orders" ALTER COLUMN "delivery_address" SET DATA TYPE jsonb USING (
  CASE WHEN "delivery_address" IS NULL OR btrim("delivery_address") = '' THEN NULL
  ELSE jsonb_build_object('line1', btrim("delivery_address")) END
);