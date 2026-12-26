CREATE TYPE "commerce"."uom_measure" AS ENUM('WEIGHT', 'VOLUME');--> statement-breakpoint
ALTER TYPE "commerce"."price_calculation" ADD VALUE 'AMOUNT_PER_GROSS_WEIGHT';--> statement-breakpoint
ALTER TYPE "commerce"."price_calculation" ADD VALUE 'AMOUNT_PER_NET_WEIGHT';--> statement-breakpoint
ALTER TYPE "commerce"."price_calculation" ADD VALUE 'AMOUNT_PER_VOLUME';--> statement-breakpoint
ALTER TYPE "commerce"."price_scale_basis" ADD VALUE 'GROSS_WEIGHT';--> statement-breakpoint
ALTER TYPE "commerce"."price_scale_basis" ADD VALUE 'NET_WEIGHT';--> statement-breakpoint
ALTER TYPE "commerce"."price_scale_basis" ADD VALUE 'VOLUME';--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD COLUMN "net_weight" numeric(12,3);--> statement-breakpoint
ALTER TABLE "commerce"."uom_dimensions" ADD COLUMN "measure" "commerce"."uom_measure";--> statement-breakpoint
ALTER TABLE "commerce"."uom_dimensions" ADD COLUMN "measure_base_size" numeric(18,6);--> statement-breakpoint
CREATE UNIQUE INDEX "uq_uom_dimensions_org_measure" ON "commerce"."uom_dimensions" ("organization_id","measure") WHERE "measure" is not null;--> statement-breakpoint
ALTER TABLE "commerce"."uom_dimensions" ADD CONSTRAINT "uom_dimensions_measure_chk" CHECK (("measure" is null) = ("measure_base_size" is null)
        and ("measure" is null or "is_physical")
        and ("measure_base_size" is null or "measure_base_size" > 0));--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" DROP CONSTRAINT "inventory_items_measures_chk", ADD CONSTRAINT "inventory_items_measures_chk" CHECK (("weight" IS NULL OR "weight" > 0)
        AND ("net_weight" IS NULL OR "net_weight" > 0)
        AND ("net_weight" IS NULL OR "weight" IS NULL OR "net_weight" <= "weight")
        AND ("volume" IS NULL OR "volume" > 0)
        AND ("length" IS NULL OR "length" > 0)
        AND ("width" IS NULL OR "width" > 0)
        AND ("height" IS NULL OR "height" > 0));