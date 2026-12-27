ALTER TYPE "commerce"."delivery_cost_calculation" ADD VALUE 'PER_GROSS_WEIGHT';--> statement-breakpoint
ALTER TYPE "commerce"."delivery_cost_calculation" ADD VALUE 'PER_NET_WEIGHT';--> statement-breakpoint
ALTER TYPE "commerce"."delivery_cost_calculation" ADD VALUE 'PER_VOLUME';--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ADD COLUMN "exchange_ratio" jsonb DEFAULT '{"fromUnits":1,"toUnits":1}' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD COLUMN "exchange_ratio" jsonb DEFAULT '{"fromUnits":1,"toUnits":1}' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD COLUMN "exchange_ratio" jsonb;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "exchange_ratio" jsonb DEFAULT '{"fromUnits":1,"toUnits":1}' NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD COLUMN "exchange_rate_fixed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ADD CONSTRAINT "checkout_lines_exchange_ratio_chk" CHECK (("exchange_ratio"->>'fromUnits')::int > 0 and ("exchange_ratio"->>'toUnits')::int > 0);--> statement-breakpoint
ALTER TABLE "commerce"."customer_billing" ADD CONSTRAINT "customer_billing_exchange_ratio_chk" CHECK (("exchange_ratio"->>'fromUnits')::int > 0 and ("exchange_ratio"->>'toUnits')::int > 0);--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_exchange_ratio_chk" CHECK ("exchange_ratio" is null or (("exchange_ratio"->>'fromUnits')::int > 0 and ("exchange_ratio"->>'toUnits')::int > 0));--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "orders_exchange_ratio_chk" CHECK (("exchange_ratio"->>'fromUnits')::int > 0 and ("exchange_ratio"->>'toUnits')::int > 0);--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_delivery_costs" DROP CONSTRAINT "purchase_order_delivery_costs_rate_chk", ADD CONSTRAINT "purchase_order_delivery_costs_rate_chk" CHECK (case
        when "calculation"::text = 'PERCENT' then "percent" > 0 and "amount" is null and "uom_id" is null
        when "calculation"::text = 'FIXED' then "amount" > 0 and "percent" is null and "uom_id" is null
        else "amount" > 0 and "percent" is null and "uom_id" is not null end);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_delivery_costs" DROP CONSTRAINT "supplier_delivery_costs_rate_chk", ADD CONSTRAINT "supplier_delivery_costs_rate_chk" CHECK (case
        when "calculation"::text = 'PERCENT' then "percent" > 0 and "amount" is null and "uom_id" is null
        when "calculation"::text = 'FIXED' then "amount" > 0 and "percent" is null and "uom_id" is null
        else "amount" > 0 and "percent" is null and "uom_id" is not null end);