ALTER TYPE "commerce"."price_element_source" ADD VALUE 'TAX_RULES';--> statement-breakpoint
ALTER TABLE "commerce"."tax_group_rates" ADD COLUMN "origin_jurisdiction_id" uuid;--> statement-breakpoint
CREATE INDEX "idx_tax_group_rates_origin_jurisdiction" ON "commerce"."tax_group_rates" ("origin_jurisdiction_id");--> statement-breakpoint
ALTER TABLE "commerce"."tax_group_rates" ADD CONSTRAINT "tax_group_rates_B3YujEi90zFt_fkey" FOREIGN KEY ("origin_jurisdiction_id") REFERENCES "commerce"."tax_jurisdictions"("id");--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" DROP CONSTRAINT "price_elements_source_calculation_chk", ADD CONSTRAINT "price_elements_source_calculation_chk" CHECK ("source"::text = 'RECORD'
        or ("source"::text = 'TAX_RULES' and "calculation"::text in ('PERCENT', 'PERCENT_INCLUDED'))
        or ("source"::text in ('MRP', 'COST') and "calculation"::text = 'AMOUNT_PER_UNIT'));--> statement-breakpoint
ALTER TABLE "commerce"."price_elements" DROP CONSTRAINT "price_elements_source_kind_chk", ADD CONSTRAINT "price_elements_source_kind_chk" CHECK ("source"::text = 'RECORD'
        or ("source"::text = 'TAX_RULES' and "kind"::text = 'TAX')
        or ("source"::text in ('MRP', 'COST') and "kind"::text = 'PRICE'));