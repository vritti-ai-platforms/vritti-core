ALTER TYPE "commerce"."supplier_quotation_posting_change_kind" ADD VALUE 'PRICE_SET';--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ADD COLUMN "site_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ADD COLUMN "previous_unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ADD COLUMN "previous_currency_code" varchar(3);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ADD COLUMN "unit_price" bigint;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" ADD COLUMN "currency_code" varchar(3);--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_posting_changes" DROP CONSTRAINT "supplier_quotation_posting_changes_kind_chk", ADD CONSTRAINT "supplier_quotation_posting_changes_kind_chk" CHECK (case "kind"::text
        when 'MRP_CREATED' then "mrp_id" is not null and "supplier_item_id" is null
        when 'PRICE_SET' then "supplier_item_id" is not null
          and "unit_price" is not null and "currency_code" is not null
          and ("previous_unit_price" is null) = ("previous_currency_code" is null)
        else "supplier_item_id" is not null and "mrp_id" is null
      end);