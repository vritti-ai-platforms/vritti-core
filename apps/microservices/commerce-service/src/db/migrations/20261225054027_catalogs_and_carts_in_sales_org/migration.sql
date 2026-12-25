CREATE TABLE "commerce"."catalog_price_records" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_organization_id" uuid DEFAULT cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) NOT NULL,
	"catalog_id" uuid NOT NULL,
	"price_element_id" uuid NOT NULL,
	"party_id" uuid,
	"site_id" uuid,
	"price_list_id" uuid,
	"offering_variant_id" uuid,
	"category_id" uuid,
	"amount" bigint,
	"currency_code" varchar(3),
	"percent" numeric(7,4),
	"valid_from" date NOT NULL,
	"valid_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalog_price_records_who_chk" CHECK (num_nonnulls("party_id", "site_id", "price_list_id") <= 1),
	CONSTRAINT "catalog_price_records_what_chk" CHECK (num_nonnulls("offering_variant_id", "category_id") <= 1),
	CONSTRAINT "catalog_price_records_value_chk" CHECK (("amount" is null) <> ("percent" is null) and ("amount" is null) = ("currency_code" is null)),
	CONSTRAINT "catalog_price_records_percent_chk" CHECK ("percent" is null or ("percent" > 0 and "percent" <= 1000)),
	CONSTRAINT "catalog_price_records_amount_chk" CHECK ("amount" is null or "amount" >= 0),
	CONSTRAINT "catalog_price_records_validity_chk" CHECK ("valid_to" is null or "valid_to" >= "valid_from")
);
--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."price_list_members" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"sales_organization_id" uuid DEFAULT cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) NOT NULL,
	"catalog_id" uuid NOT NULL,
	"price_list_id" uuid NOT NULL,
	"party_id" uuid,
	"site_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "price_list_members_member_chk" CHECK (num_nonnulls("party_id", "site_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "commerce"."price_list_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP POLICY "cart_reach" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "cart_reach_site" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "cart_reach_so" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "cart_reach_po" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "cart_reach_le" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "cart_reach_org" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "cart_reach_insert" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "cart_reach_update" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "cart_reach_delete" ON "commerce"."carts";--> statement-breakpoint
DROP POLICY "catalog_listing_reach" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_listing_reach_site" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_listing_reach_so" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_listing_reach_po" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_listing_reach_le" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_listing_reach_org" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_listing_reach_insert" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_listing_reach_update" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_listing_reach_delete" ON "commerce"."catalog_listings";--> statement-breakpoint
DROP POLICY "catalog_reach" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "catalog_reach_site" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "catalog_reach_so" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "catalog_reach_po" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "catalog_reach_le" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "catalog_reach_org" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "catalog_reach_insert" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "catalog_reach_update" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "catalog_reach_delete" ON "commerce"."catalogs";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach_site" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach_so" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach_po" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach_le" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach_org" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach_insert" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach_update" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "catalog_channel_reach_delete" ON "commerce"."catalog_channels";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."catalog_currencies";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."catalog_currencies";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."catalog_currencies";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."catalog_currencies";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."catalog_currencies";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."catalog_listing_channel_exclusions";--> statement-breakpoint
DROP POLICY "reach_read" ON "commerce"."catalog_listing_channel_exclusions";--> statement-breakpoint
DROP POLICY "owner_insert" ON "commerce"."catalog_listing_channel_exclusions";--> statement-breakpoint
DROP POLICY "owner_update" ON "commerce"."catalog_listing_channel_exclusions";--> statement-breakpoint
DROP POLICY "owner_delete" ON "commerce"."catalog_listing_channel_exclusions";--> statement-breakpoint
DROP POLICY "org_isolation" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach_site" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach_so" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach_po" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach_le" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach_org" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach_insert" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach_update" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
DROP POLICY "catalog_listing_price_reach_delete" ON "commerce"."catalog_listing_prices";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listing_channel_exclusions" DROP CONSTRAINT "catalog_listing_channel_exclusions_XuZwSQKzpJWV_fkey";--> statement-breakpoint
DROP TABLE "commerce"."catalog_channels";--> statement-breakpoint
DROP TABLE "commerce"."catalog_currencies";--> statement-breakpoint
DROP TABLE "commerce"."catalog_listing_channel_exclusions";--> statement-breakpoint
DROP TABLE "commerce"."catalog_listing_prices";--> statement-breakpoint
ALTER TABLE "commerce"."carts" DROP CONSTRAINT "uq_carts_party_workspace";--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" DROP CONSTRAINT "uq_catalogs_owner_name";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" DROP CONSTRAINT "ck_catalog_listings_site_needs_le";--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" DROP CONSTRAINT "ck_catalogs_site_needs_le";--> statement-breakpoint
DROP INDEX "commerce"."idx_catalogs_org";--> statement-breakpoint
DROP INDEX "commerce"."idx_catalog_listings_catalog";--> statement-breakpoint
ALTER TABLE "commerce"."cart_items" ADD COLUMN "sales_organization_id" uuid DEFAULT cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."cart_items" ADD COLUMN "delivering_site_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."carts" ADD COLUMN "sales_organization_id" uuid DEFAULT cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."carts" ADD COLUMN "distribution_channel_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."carts" ADD COLUMN "selected_site_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ADD COLUMN "sales_organization_id" uuid DEFAULT cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ADD COLUMN "delivering_site_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" ADD COLUMN "sales_organization_id" uuid DEFAULT cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" ADD COLUMN "distribution_channel_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" ADD COLUMN "currency_code" varchar(3) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" ADD COLUMN "pricing_scheme_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."checkouts" ADD COLUMN "sales_organization_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."checkouts" ADD COLUMN "distribution_channel_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "sales_organization_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD COLUMN "distribution_channel_id" uuid;--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" DROP COLUMN "legal_entity_id";--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" DROP COLUMN "site_id";--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" DROP COLUMN "filter_mode";--> statement-breakpoint
ALTER TABLE "commerce"."carts" ALTER COLUMN "site_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ALTER COLUMN "legal_entity_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ALTER COLUMN "site_id" DROP DEFAULT;--> statement-breakpoint
DROP INDEX "commerce"."idx_carts_party";--> statement-breakpoint
CREATE INDEX "idx_carts_party" ON "commerce"."carts" ("organization_id","party_id");--> statement-breakpoint
ALTER TABLE "commerce"."carts" ADD CONSTRAINT "uq_carts_party_channel" UNIQUE("sales_organization_id","distribution_channel_id","party_id");--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" ADD CONSTRAINT "uq_catalogs_sales_org_channel" UNIQUE("sales_organization_id","distribution_channel_id");--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" ADD CONSTRAINT "uq_catalogs_sales_org_name" UNIQUE("sales_organization_id","name");--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" DROP CONSTRAINT "uq_catalog_listings";--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ADD CONSTRAINT "uq_catalog_listings" UNIQUE NULLS NOT DISTINCT("catalog_id","offering_variant_id","inventory_item_mrp_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_lookup" ON "commerce"."catalog_price_records" ("catalog_id","price_element_id","offering_variant_id","category_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_party" ON "commerce"."catalog_price_records" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_price_list" ON "commerce"."catalog_price_records" ("price_list_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_element" ON "commerce"."catalog_price_records" ("price_element_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_variant" ON "commerce"."catalog_price_records" ("offering_variant_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_price_records_category" ON "commerce"."catalog_price_records" ("category_id");--> statement-breakpoint
CREATE INDEX "idx_catalogs_pricing_scheme" ON "commerce"."catalogs" ("pricing_scheme_id");--> statement-breakpoint
CREATE INDEX "idx_orders_sales_org" ON "commerce"."orders" ("sales_organization_id","distribution_channel_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_price_list_members_catalog_party" ON "commerce"."price_list_members" ("catalog_id","party_id") WHERE "party_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_price_list_members_catalog_site" ON "commerce"."price_list_members" ("catalog_id","site_id") WHERE "site_id" is not null;--> statement-breakpoint
CREATE INDEX "idx_price_list_members_price_list" ON "commerce"."price_list_members" ("price_list_id");--> statement-breakpoint
CREATE INDEX "idx_price_list_members_party" ON "commerce"."price_list_members" ("party_id");--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_catalog_id_catalogs_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "commerce"."catalogs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_price_element_id_price_elements_id_fkey" FOREIGN KEY ("price_element_id") REFERENCES "commerce"."price_elements"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_price_list_id_price_lists_id_fkey" FOREIGN KEY ("price_list_id") REFERENCES "commerce"."price_lists"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_cOUmdSeVEp3j_fkey" FOREIGN KEY ("offering_variant_id") REFERENCES "commerce"."offering_variants"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_price_records" ADD CONSTRAINT "catalog_price_records_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "commerce"."categories"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" ADD CONSTRAINT "catalogs_pricing_scheme_id_pricing_schemes_id_fkey" FOREIGN KEY ("pricing_scheme_id") REFERENCES "commerce"."pricing_schemes"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."price_list_members" ADD CONSTRAINT "price_list_members_catalog_id_catalogs_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "commerce"."catalogs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."price_list_members" ADD CONSTRAINT "price_list_members_price_list_id_price_lists_id_fkey" FOREIGN KEY ("price_list_id") REFERENCES "commerce"."price_lists"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."price_list_members" ADD CONSTRAINT "price_list_members_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "reach_read_site_po_le" ON "commerce"."cart_items" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_purchasing_org", "vritti_ws_site" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."cart_items" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_po_le" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_purchasing_org", "vritti_ws_site" USING (false);--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."carts" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."carts" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."carts" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_le" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_purchasing_org" USING (false);--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."catalog_price_records" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_le" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_purchasing_org" USING (false);--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."catalog_price_records" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_le" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_purchasing_org" USING (false);--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."catalogs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."catalogs" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."catalogs" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."price_list_members" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."price_list_members" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."price_list_members" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (sales_organization_id = any(string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_so" ON "commerce"."price_list_members" AS RESTRICTIVE FOR SELECT TO "vritti_ws_sales_org" USING (sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_le" ON "commerce"."price_list_members" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_purchasing_org" USING (false);--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."price_list_members" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."price_list_members" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."price_list_members" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "reach_read" ON "commerce"."cart_items" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_insert" ON "commerce"."cart_items" TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_update" ON "commerce"."cart_items" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
ALTER POLICY "owner_delete" ON "commerce"."cart_items" TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.sales_org_id', true), '') as uuid) is not null then sales_organization_id = cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));