CREATE SCHEMA "commerce";
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS ltree SCHEMA "commerce";
--> statement-breakpoint
CREATE OR REPLACE FUNCTION commerce.format_ltree_path(path commerce.ltree)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT string_agg(initcap(replace(label, '_', ' ')), ' › ' ORDER BY ord)
  FROM unnest(string_to_array(path::text, '.')) WITH ORDINALITY AS segments(label, ord);
$$;
--> statement-breakpoint
CREATE TYPE "commerce"."catalog_channel_type" AS ENUM('APP', 'POS', 'B2B');--> statement-breakpoint
CREATE TYPE "commerce"."catalog_filter_mode" AS ENUM('STATIC', 'NARROWING');--> statement-breakpoint
CREATE TYPE "commerce"."category_role" AS ENUM('GROUP', 'CATEGORY');--> statement-breakpoint
CREATE TYPE "commerce"."checkout_status" AS ENUM('OPEN', 'PAID', 'CONVERTED', 'EXPIRED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."conversion_status" AS ENUM('DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."cost_category_kind" AS ENUM('ITEM', 'FREIGHT', 'DUTY', 'INSURANCE', 'SERVICE', 'OTHER');--> statement-breakpoint
CREATE TYPE "commerce"."cost_distribution_method" AS ENUM('BY_VALUE', 'BY_QUANTITY', 'EQUAL');--> statement-breakpoint
CREATE TYPE "commerce"."cost_source_type" AS ENUM('GOODS_RECEIPT', 'STOCK_ADJUSTMENT', 'STOCK_TRANSFER', 'MANUAL_ADJUSTMENT', 'SUPPLIER_BILLING');--> statement-breakpoint
CREATE TYPE "commerce"."fulfilment_type" AS ENUM('STOCK', 'ASSEMBLY', 'COMPOSITE', 'SERVICE');--> statement-breakpoint
CREATE TYPE "commerce"."goods_receipt_status" AS ENUM('DRAFT', 'POSTED');--> statement-breakpoint
CREATE TYPE "commerce"."govt_id_type" AS ENUM('PAN', 'AADHAAR', 'PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID', 'CIVIL_ID', 'NATIONAL_ID');--> statement-breakpoint
CREATE TYPE "commerce"."inbound_delivery_source" AS ENUM('ANNOUNCED', 'GOODS_RECEIPT', 'SUPPLIER_BILLING');--> statement-breakpoint
CREATE TYPE "commerce"."inbound_delivery_status" AS ENUM('PLANNED', 'IN_TRANSIT', 'ARRIVED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."inventory_item_ledger_reference_type" AS ENUM('GOODS_RECEIPT', 'STOCK_ADJUSTMENT', 'CONVERSION', 'STOCK_TRANSFER', 'ORDER');--> statement-breakpoint
CREATE TYPE "commerce"."inventory_item_ledger_type" AS ENUM('GOODS_RECEIPT', 'ORDER_RESERVE', 'ORDER_DEDUCT', 'ORDER_CANCEL', 'ADJUSTMENT', 'CONVERSION_INPUT', 'CONVERSION_OUTPUT', 'TRANSFER_OUT', 'TRANSFER_IN', 'OPENING_STOCK');--> statement-breakpoint
CREATE TYPE "commerce"."inventory_item_type" AS ENUM('RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE');--> statement-breakpoint
CREATE TYPE "commerce"."inventory_pick_strategy" AS ENUM('NONE', 'FIFO', 'FEFO');--> statement-breakpoint
CREATE TYPE "commerce"."inventory_tracking" AS ENUM('QUANTITY', 'LOT', 'LOT_SERIAL', 'SERIAL');--> statement-breakpoint
CREATE TYPE "commerce"."location_role" AS ENUM('STORAGE', 'RESERVED_STORAGE', 'ZONE', 'SHIPPING');--> statement-breakpoint
CREATE TYPE "commerce"."messaging_app" AS ENUM('WHATSAPP', 'TELEGRAM', 'SIGNAL', 'IMO', 'VIBER', 'WECHAT');--> statement-breakpoint
CREATE TYPE "commerce"."order_payment_status" AS ENUM('PAID', 'PARTIALLY_PAID', 'COD', 'COD_PAID', 'REFUND_INITIATED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'REFUND_FAILED');--> statement-breakpoint
CREATE TYPE "commerce"."order_shipment_status" AS ENUM('NOT_SHIPPED', 'PICKUP_PENDING', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNING', 'RETURNED', 'LOST', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."order_source" AS ENUM('ONLINE', 'WALK_IN');--> statement-breakpoint
CREATE TYPE "commerce"."order_status" AS ENUM('UNFULFILLED', 'PACKING_IN_PROGRESS', 'SHIPMENT_PENDING', 'READY_FOR_PICKUP', 'FULFILLED', 'PARTIALLY_FULFILLED', 'CANCELLED_BEFORE_FULFILLMENT', 'CANCELLED_AFTER_FULFILLMENT', 'RETURN_INITIATED', 'RETURNED');--> statement-breakpoint
CREATE TYPE "commerce"."order_type" AS ENUM('DINE_IN', 'TAKEAWAY', 'DELIVERY');--> statement-breakpoint
CREATE TYPE "commerce"."party_communication_channel" AS ENUM('EMAIL', 'PHONE', 'WEB_APP');--> statement-breakpoint
CREATE TYPE "commerce"."party_function_type" AS ENUM('REGISTERED', 'BILLING', 'SHIPPING', 'ORDERING', 'ORDER', 'ACCOUNTS', 'LOGISTICS', 'ESCALATION');--> statement-breakpoint
CREATE TYPE "commerce"."party_identifier_type" AS ENUM('PAN', 'AADHAAR', 'PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID', 'CIVIL_ID', 'NATIONAL_ID', 'DUNS', 'LEI', 'CIN', 'TIN', 'EIN', 'UTR', 'ABN');--> statement-breakpoint
CREATE TYPE "commerce"."party_license_type" AS ENUM('DRUG', 'EXCISE', 'FSSAI', 'OTHER');--> statement-breakpoint
CREATE TYPE "commerce"."party_type" AS ENUM('PERSON', 'COMPANY');--> statement-breakpoint
CREATE TYPE "commerce"."payment_term_baseline" AS ENUM('INVOICE_DATE', 'GOODS_RECEIPT_DATE', 'END_OF_MONTH');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_item_source" AS ENUM('MANUAL');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_order_invoice_status" AS ENUM('NOTHING_TO_INVOICE', 'TO_INVOICE', 'PARTIAL', 'INVOICED');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_order_receipt_status" AS ENUM('NOT_RECEIVED', 'PARTIAL', 'RECEIVED');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_order_status" AS ENUM('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'DRAFT', 'SENT', 'CONFIRMED', 'DELIVERY_COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_quotation_change_type" AS ENUM('ENABLED', 'DISABLED', 'MINIMUM_CHANGED');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_status" AS ENUM('OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."purchase_type" AS ENUM('DIRECT_PURCHASE', 'DIRECT_RECEIPT', 'ORDER_INVOICE_WITH_GOODS', 'STANDARD', 'ANNOUNCED', 'PREPAID', 'SELF_INVOICING');--> statement-breakpoint
CREATE TYPE "commerce"."replenishment_method" AS ENUM('MANUAL', 'REORDER_POINT');--> statement-breakpoint
CREATE TYPE "commerce"."quant_item_status" AS ENUM('AVAILABLE', 'RESERVED', 'CONSUMED', 'DAMAGED');--> statement-breakpoint
CREATE TYPE "commerce"."site_item_status" AS ENUM('ACTIVE', 'BLOCKED');--> statement-breakpoint
CREATE TYPE "commerce"."social_platform" AS ENUM('INSTAGRAM', 'FACEBOOK', 'LINKEDIN', 'X', 'YOUTUBE', 'TIKTOK', 'WEBSITE');--> statement-breakpoint
CREATE TYPE "commerce"."stock_adjustment_status" AS ENUM('DRAFT', 'PUBLISHED');--> statement-breakpoint
CREATE TYPE "commerce"."stock_adjustment_type" AS ENUM('WASTE', 'DAMAGE', 'THEFT', 'EXPIRED', 'CORRECTION', 'OPENING_STOCK');--> statement-breakpoint
CREATE TYPE "commerce"."stock_transfer_status" AS ENUM('REQUESTED', 'IN_TRANSIT', 'RECEIVED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."storage_capacity_check" AS ENUM('NONE', 'WARN', 'BLOCK');--> statement-breakpoint
CREATE TYPE "commerce"."supplier_billing_document_type" AS ENUM('INVOICE', 'CREDIT_NOTE', 'DEBIT_NOTE', 'DOWN_PAYMENT_REQUEST');--> statement-breakpoint
CREATE TYPE "commerce"."supplier_billing_hold_code" AS ENUM('PRICE_DIFFERS', 'QTY_NOT_RECEIVED', 'INVOICED_MORE_THAN_ORDERED', 'FREE_SHORT', 'RATE_DIFFERS', 'QTY_NOT_RELEASED', 'SHORT_EXPIRY', 'MRP_DIFFERS');--> statement-breakpoint
CREATE TYPE "commerce"."supplier_billing_hold_status" AS ENUM('OPEN', 'RELEASED', 'RESOLVED');--> statement-breakpoint
CREATE TYPE "commerce"."supplier_billing_line_type" AS ENUM('ITEM', 'CHARGE');--> statement-breakpoint
CREATE TYPE "commerce"."supplier_billing_payment_status" AS ENUM('UNPAID', 'PARTIAL', 'PAID');--> statement-breakpoint
CREATE TYPE "commerce"."supplier_billing_source" AS ENUM('ENTERED', 'SELF_INVOICED');--> statement-breakpoint
CREATE TYPE "commerce"."supplier_billing_status" AS ENUM('DRAFT', 'POSTED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "commerce"."supplier_price_source" AS ENUM('QUOTATION', 'MANUAL', 'PURCHASE_ORDER');--> statement-breakpoint
CREATE TYPE "commerce"."tax_authority_level" AS ENUM('FEDERAL', 'STATE', 'COUNTY', 'CITY', 'SPECIAL');--> statement-breakpoint
CREATE TYPE "commerce"."tax_base" AS ENUM('PRICE', 'PRICE_PLUS_PREVIOUS', 'MRP');--> statement-breakpoint
CREATE TYPE "commerce"."tax_calculation" AS ENUM('PERCENT', 'AMOUNT_PER_MEASURE');--> statement-breakpoint
CREATE TYPE "commerce"."tax_id_type" AS ENUM('GST', 'VAT', 'EIN', 'SALES_TAX', 'OTHER');--> statement-breakpoint
CREATE TYPE "commerce"."tax_jurisdiction_check" AS ENUM('SAME', 'DIFFERENT');--> statement-breakpoint
CREATE TYPE "commerce"."tax_jurisdiction_level" AS ENUM('STATE', 'COUNTY', 'CITY', 'DISTRICT');--> statement-breakpoint
CREATE TYPE "commerce"."tax_measure" AS ENUM('UNIT', 'LITRE', 'PURE_ALCOHOL_LITRE', 'KG');--> statement-breakpoint
CREATE TYPE "commerce"."tax_registration_scheme" AS ENUM('REGULAR', 'COMPOSITION', 'SEZ');--> statement-breakpoint
CREATE TYPE "commerce"."tax_registration_type" AS ENUM('GSTIN', 'VAT', 'TIN', 'OTHER');--> statement-breakpoint
CREATE TYPE "commerce"."tax_treatment" AS ENUM('TAXABLE', 'ZERO_RATED', 'EXEMPT', 'OUT_OF_SCOPE');--> statement-breakpoint
CREATE SEQUENCE "commerce"."goods_receipt_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "commerce"."inbound_delivery_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "commerce"."order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "commerce"."purchase_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "commerce"."purchase_order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "commerce"."self_invoice_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "commerce"."stock_adjustment_code_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "commerce"."attribute_template_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"template_id" uuid NOT NULL,
	"code" varchar(50) NOT NULL,
	"value" varchar(100) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_attribute_template_values_template_value" UNIQUE("template_id","value"),
	CONSTRAINT "uq_attribute_template_values_template_code" UNIQUE("template_id","code"),
	CONSTRAINT "attribute_template_values_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."attribute_template_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."attribute_templates" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid),
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" varchar(500),
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_attribute_templates_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_attribute_templates_owner_name" UNIQUE NULLS NOT DISTINCT("organization_id","legal_entity_id","site_id","name"),
	CONSTRAINT "attribute_templates_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "attribute_templates_owner_chk" CHECK ("site_id" is null or "legal_entity_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."attribute_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."cart_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"cart_id" uuid NOT NULL,
	"code" varchar(200) NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_cart_items_cart_variant" UNIQUE("cart_id","code"),
	CONSTRAINT "ck_cart_items_quantity" CHECK ("quantity" > 0 and "quantity" <= 99)
);
--> statement-breakpoint
ALTER TABLE "commerce"."cart_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."carts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"party_id" uuid NOT NULL,
	"checkout_started_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_carts_party_workspace" UNIQUE NULLS NOT DISTINCT("organization_id","legal_entity_id","site_id","party_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."carts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."catalog_channels" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid),
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"catalog_id" uuid NOT NULL,
	"type" "commerce"."catalog_channel_type" NOT NULL,
	"app_id" uuid,
	"terminal_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_catalog_channels_scope" UNIQUE NULLS NOT DISTINCT("type","organization_id","legal_entity_id","site_id","app_id","terminal_id"),
	CONSTRAINT "ck_catalog_channels_target_matches_type" CHECK (case
            when "type" = 'POS' then "app_id" is null
            else "terminal_id" is null
          end),
	CONSTRAINT "ck_catalog_channels_terminal_needs_site" CHECK ("terminal_id" is null or "site_id" is not null),
	CONSTRAINT "ck_catalog_channels_site_needs_le" CHECK ("site_id" is null or "legal_entity_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."catalog_channels" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."catalog_currencies" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"catalog_id" uuid NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_catalog_currencies" UNIQUE("catalog_id","currency_code")
);
--> statement-breakpoint
ALTER TABLE "commerce"."catalog_currencies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."catalog_listing_channel_exclusions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"catalog_listing_id" uuid NOT NULL,
	"catalog_channel_id" uuid NOT NULL,
	"app_id" uuid,
	"terminal_id" uuid,
	"currency_code" varchar(3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_catalog_listing_channel_exclusions" UNIQUE NULLS NOT DISTINCT("catalog_listing_id","catalog_channel_id","app_id","terminal_id","currency_code"),
	CONSTRAINT "catalog_listing_channel_exclusions_one_target_chk" CHECK ("app_id" is null or "terminal_id" is null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listing_channel_exclusions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."catalog_listing_prices" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid),
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"catalog_listing_id" uuid NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_catalog_listing_prices_scope" UNIQUE NULLS NOT DISTINCT("catalog_listing_id","currency_code","legal_entity_id","site_id"),
	CONSTRAINT "ck_catalog_listing_prices_site_needs_le" CHECK ("site_id" is null or "legal_entity_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listing_prices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."catalog_listings" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid),
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"catalog_id" uuid NOT NULL,
	"offering_variant_id" uuid NOT NULL,
	"inventory_item_mrp_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_catalog_listings" UNIQUE NULLS NOT DISTINCT("catalog_id","offering_variant_id","legal_entity_id","site_id","inventory_item_mrp_id"),
	CONSTRAINT "ck_catalog_listings_site_needs_le" CHECK ("site_id" is null or "legal_entity_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."catalogs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid),
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"name" varchar(255) NOT NULL,
	"tax_inclusive" boolean DEFAULT false NOT NULL,
	"filter_mode" "commerce"."catalog_filter_mode" DEFAULT 'STATIC'::"commerce"."catalog_filter_mode" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_catalogs_owner_name" UNIQUE NULLS NOT DISTINCT("organization_id","legal_entity_id","site_id","name"),
	CONSTRAINT "ck_catalogs_site_needs_le" CHECK ("site_id" is null or "legal_entity_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."catalogs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."categories" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"name" varchar(255) NOT NULL,
	"image" varchar(255),
	"parent_id" uuid,
	"category_role" "commerce"."category_role" DEFAULT 'CATEGORY'::"commerce"."category_role" NOT NULL,
	"path_label" varchar(255) NOT NULL,
	"path" commerce.ltree NOT NULL,
	"path_breadcrumb" text GENERATED ALWAYS AS (commerce.format_ltree_path(path)) STORED,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"default_tax_class_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_categories_parent_path_label" UNIQUE("parent_id","path_label")
);
--> statement-breakpoint
ALTER TABLE "commerce"."categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."checkout_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"checkout_id" uuid NOT NULL,
	"site_id" uuid NOT NULL,
	"legal_entity_id" uuid NOT NULL,
	"offering_id" uuid NOT NULL,
	"offering_variant_id" uuid NOT NULL,
	"name" varchar(500) NOT NULL,
	"code" varchar(200) NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" bigint NOT NULL,
	"line_total" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."checkouts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"app_id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"status" "commerce"."checkout_status" DEFAULT 'OPEN'::"commerce"."checkout_status" NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"total_amount" bigint NOT NULL,
	"checkout_key" varchar(100) NOT NULL,
	"customer_name" varchar(255),
	"customer_phone" varchar(20),
	"customer_email" varchar(200),
	"party_address_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"replaced_by_checkout_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."checkouts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."cost_categories" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"kind" "commerce"."cost_category_kind" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_cost_categories_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "cost_categories_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."cost_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."customers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"name" varchar(255) NOT NULL,
	"phone" varchar(32),
	"email" varchar(255),
	"notes" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."customers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."dimension_template_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"template_id" uuid NOT NULL,
	"code" varchar(50) NOT NULL,
	"value" varchar(100) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_dimension_template_values_template_value" UNIQUE("template_id","value"),
	CONSTRAINT "uq_dimension_template_values_template_code" UNIQUE("template_id","code"),
	CONSTRAINT "dimension_template_values_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."dimension_template_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."dimension_templates" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid),
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" varchar(500),
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_dimension_templates_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_dimension_templates_owner_name" UNIQUE NULLS NOT DISTINCT("organization_id","legal_entity_id","site_id","name"),
	CONSTRAINT "dimension_templates_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "dimension_templates_owner_chk" CHECK ("site_id" is null or "legal_entity_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."dimension_templates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."document_counters" (
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"counter_key" varchar(120) NOT NULL,
	"last_number" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."document_counters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."goods_receipt_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"goods_receipt_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"uom_id" uuid NOT NULL,
	"purchase_order_item_id" uuid NOT NULL,
	"inbound_delivery_line_id" uuid NOT NULL,
	"received_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"rejected_quantity" numeric(12,3) DEFAULT '0' NOT NULL,
	"received_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"rejected_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_goods_receipt_items_gr_po_item" UNIQUE("goods_receipt_id","purchase_order_item_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."goods_receipt_line_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"goods_receipt_line_id" uuid NOT NULL,
	"serial_number" varchar(100) NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_goods_receipt_line_items_line_serial" UNIQUE("goods_receipt_line_id","serial_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_line_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."goods_receipt_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"goods_receipt_item_id" uuid NOT NULL,
	"goods_receipt_lot_id" uuid,
	"location_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"primary_uom_qty" numeric(12,3) NOT NULL,
	"resolved_quant_id" uuid,
	"is_balanced" boolean DEFAULT true NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_goods_receipt_lines_item_lot_location" UNIQUE NULLS NOT DISTINCT("goods_receipt_item_id","goods_receipt_lot_id","location_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."goods_receipt_lots" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"goods_receipt_item_id" uuid NOT NULL,
	"lot_number" varchar(100) NOT NULL,
	"manufacturing_date" timestamp with time zone,
	"expiry_date" timestamp with time zone NOT NULL,
	"resolved_lot_id" uuid,
	"mrp" bigint,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_goods_receipt_lots_item_lot" UNIQUE("goods_receipt_item_id","lot_number"),
	CONSTRAINT "ck_goods_receipt_lots_expiry_after_mfg" CHECK ("manufacturing_date" IS NULL OR "expiry_date" > "manufacturing_date")
);
--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."goods_receipts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"gr_number" varchar(50) NOT NULL,
	"status" "commerce"."goods_receipt_status" DEFAULT 'DRAFT'::"commerce"."goods_receipt_status" NOT NULL,
	"inbound_delivery_id" uuid NOT NULL,
	"received_date" timestamp with time zone NOT NULL,
	"notes" text,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"posted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_goods_receipts_org_gr_number" UNIQUE("organization_id","gr_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inbound_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"delivery_number" varchar(50) NOT NULL,
	"status" "commerce"."inbound_delivery_status" DEFAULT 'PLANNED'::"commerce"."inbound_delivery_status" NOT NULL,
	"source" "commerce"."inbound_delivery_source" DEFAULT 'ANNOUNCED'::"commerce"."inbound_delivery_source" NOT NULL,
	"expected_delivery_date" date NOT NULL,
	"carrier" varchar(100),
	"tracking_number" varchar(100),
	"supplier_delivery_note_number" varchar(100),
	"supplier_delivery_note_date" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inbound_deliveries_org_delivery_number" UNIQUE("organization_id","delivery_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inbound_delivery_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"inbound_delivery_id" uuid NOT NULL,
	"purchase_order_item_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"primary_uom_qty" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inbound_delivery_lines_delivery_po_item" UNIQUE("inbound_delivery_id","purchase_order_item_id"),
	CONSTRAINT "inbound_delivery_lines_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."inbound_delivery_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_costs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"category_id" uuid NOT NULL,
	"total_amount" bigint NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"source_type" "commerce"."cost_source_type" NOT NULL,
	"source_id" uuid NOT NULL,
	"distribution_method" "commerce"."cost_distribution_method" DEFAULT 'BY_VALUE'::"commerce"."cost_distribution_method" NOT NULL,
	"unallocated_amount" bigint DEFAULT 0 NOT NULL,
	"vendor_ref" varchar(100),
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_costs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_ledger" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"type" "commerce"."inventory_item_ledger_type" NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"reference_type" "commerce"."inventory_item_ledger_reference_type",
	"reference_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_ledger" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_locations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"location_id" uuid NOT NULL,
	"is_preferred" boolean DEFAULT false NOT NULL,
	"is_blocked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inventory_item_locations" UNIQUE("inventory_item_id","location_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_locations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_lots" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"lot_number" varchar(100) NOT NULL,
	"manufacturing_date" timestamp with time zone,
	"expiry_date" timestamp with time zone NOT NULL,
	"mrp" bigint,
	"mrp_currency_code" varchar(3),
	"mrp_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inventory_item_lots_org_item_number" UNIQUE("organization_id","inventory_item_id","lot_number"),
	CONSTRAINT "ck_inventory_item_lots_expiry_after_mfg" CHECK ("manufacturing_date" IS NULL OR "expiry_date" > "manufacturing_date"),
	CONSTRAINT "ck_inventory_item_lots_mrp_currency" CHECK (("mrp" IS NULL) = ("mrp_currency_code" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_lots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_mrps" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"uom_id" uuid NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"amount" bigint NOT NULL,
	"source_lot_id" uuid,
	"sourced_at" timestamp with time zone,
	"is_current" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inventory_item_mrps_item_uom_currency_amount" UNIQUE("inventory_item_id","uom_id","currency_code","amount")
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_mrps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_quant_costs" (
	"quant_id" uuid,
	"cost_id" uuid,
	"allocated_amount" bigint NOT NULL,
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pk_inventory_item_quant_costs" PRIMARY KEY("quant_id","cost_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quant_costs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_quants" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"location_id" uuid NOT NULL,
	"lot_id" uuid,
	"pack_uom_id" uuid,
	"supplier_id" uuid,
	"quantity" numeric(12,3) DEFAULT '0' NOT NULL,
	"reserved_quantity" numeric(12,3) DEFAULT '0' NOT NULL,
	"unit_cost" bigint NOT NULL,
	"cost_currency" varchar(3),
	"quant_cost" bigint DEFAULT 0 NOT NULL,
	"quant_value" bigint DEFAULT 0 NOT NULL,
	"source_type" "commerce"."cost_source_type",
	"source_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ck_inventory_item_quants_unit_cost_positive" CHECK ("unit_cost" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_serials" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"inventory_item_quant_id" uuid,
	"inventory_item_id" uuid NOT NULL,
	"serial_number" varchar(100) NOT NULL,
	"status" "commerce"."quant_item_status" DEFAULT 'AVAILABLE'::"commerce"."quant_item_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inventory_item_serials_serial" UNIQUE("organization_id","inventory_item_id","serial_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_serials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_sites" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"status" "commerce"."site_item_status" DEFAULT 'ACTIVE'::"commerce"."site_item_status" NOT NULL,
	"blocked_reason" text,
	"blocked_at" timestamp with time zone,
	"replenishment" "commerce"."replenishment_method" DEFAULT 'REORDER_POINT'::"commerce"."replenishment_method" NOT NULL,
	"safety_stock" numeric(12,3),
	"reorder_point" numeric(12,3),
	"max_stock" numeric(12,3),
	"supplier_items_required" boolean DEFAULT false NOT NULL,
	"purchasing_group_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inventory_item_sites" UNIQUE("inventory_item_id","site_id"),
	CONSTRAINT "inventory_item_sites_replenishment_chk" CHECK (case "replenishment"
        when 'MANUAL' then "safety_stock" is null and "reorder_point" is null and "max_stock" is null
        else "reorder_point" > 0 and "max_stock" >= "reorder_point"
          and ("safety_stock" is null or ("safety_stock" >= 0 and "safety_stock" <= "reorder_point"))
      end),
	CONSTRAINT "inventory_item_sites_blocked_chk" CHECK ("status" <> 'BLOCKED' or "blocked_reason" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_storage_types" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"storage_type_id" uuid NOT NULL,
	"max_quantity" numeric(12,3) NOT NULL,
	"uom_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inventory_item_storage_types_item_type" UNIQUE("inventory_item_id","storage_type_id"),
	CONSTRAINT "inventory_item_storage_types_max_quantity_chk" CHECK ("max_quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_storage_types" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_item_uom_conversions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"uom_id" uuid NOT NULL,
	"primary_uom_qty" integer NOT NULL,
	"uom_qty" integer NOT NULL,
	"weight" numeric(12,3),
	"volume" numeric(12,3),
	"length" numeric(12,3),
	"width" numeric(12,3),
	"height" numeric(12,3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_iiuc_primary_uom_qty_positive" CHECK ("primary_uom_qty" > 0),
	CONSTRAINT "chk_iiuc_uom_qty_positive" CHECK ("uom_qty" > 0),
	CONSTRAINT "chk_iiuc_size_exact" CHECK (("primary_uom_qty"::bigint * 1000) % "uom_qty" = 0),
	CONSTRAINT "inventory_item_uom_conversions_measures_chk" CHECK (("weight" IS NULL OR "weight" > 0)
        AND ("volume" IS NULL OR "volume" > 0)
        AND ("length" IS NULL OR "length" > 0)
        AND ("width" IS NULL OR "width" > 0)
        AND ("height" IS NULL OR "height" > 0))
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."inventory_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"name" varchar(255) NOT NULL,
	"sku" varchar(100) NOT NULL,
	"type" "commerce"."inventory_item_type" NOT NULL,
	"tracking" "commerce"."inventory_tracking" DEFAULT 'LOT'::"commerce"."inventory_tracking" NOT NULL,
	"pick_strategy" "commerce"."inventory_pick_strategy" DEFAULT 'NONE'::"commerce"."inventory_pick_strategy" NOT NULL,
	"category_id" uuid NOT NULL,
	"description" varchar(500),
	"uom_id" uuid NOT NULL,
	"display_uom_id" uuid NOT NULL,
	"cascade_units" boolean DEFAULT false NOT NULL,
	"hsn_code" varchar(20),
	"tax_class_id" uuid NOT NULL,
	"metadata" jsonb DEFAULT '{}' NOT NULL,
	"weight" numeric(12,3),
	"volume" numeric(12,3),
	"length" numeric(12,3),
	"width" numeric(12,3),
	"height" numeric(12,3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_inventory_items_org_sku" UNIQUE("organization_id","sku"),
	CONSTRAINT "inventory_items_sku_chk" CHECK ("sku" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "inventory_items_measures_chk" CHECK (("weight" IS NULL OR "weight" > 0)
        AND ("volume" IS NULL OR "volume" > 0)
        AND ("length" IS NULL OR "length" > 0)
        AND ("width" IS NULL OR "width" > 0)
        AND ("height" IS NULL OR "height" > 0))
);
--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."locations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"name" varchar(100) NOT NULL,
	"code" varchar(50) NOT NULL,
	"parent_id" uuid,
	"path" commerce.ltree NOT NULL,
	"path_breadcrumb" text GENERATED ALWAYS AS (commerce.format_ltree_path(path)) STORED,
	"sort_order" integer DEFAULT 1 NOT NULL,
	"area" varchar(100),
	"manager_id" uuid,
	"location_role" "commerce"."location_role" DEFAULT 'STORAGE'::"commerce"."location_role" NOT NULL,
	"storage_type_id" uuid,
	"is_storage_type_overridden" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_locations_bu_parent_code" UNIQUE("site_id","parent_id","code")
);
--> statement-breakpoint
ALTER TABLE "commerce"."locations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_attribute_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"attribute_id" uuid NOT NULL,
	"code" varchar(50) NOT NULL,
	"value" varchar(100) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_attribute_values_attribute_code" UNIQUE("attribute_id","code"),
	CONSTRAINT "uq_offering_attribute_values_attribute_value" UNIQUE("attribute_id","value"),
	CONSTRAINT "offering_attribute_values_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_attribute_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_attributes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"offering_id" uuid NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" varchar(500),
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_attributes_offering_code" UNIQUE("offering_id","code"),
	CONSTRAINT "uq_offering_attributes_offering_name" UNIQUE("offering_id","name"),
	CONSTRAINT "offering_attributes_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_attributes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_dimension_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"dimension_id" uuid NOT NULL,
	"code" varchar(50) NOT NULL,
	"value" varchar(100) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_dimension_values_dimension_code" UNIQUE("dimension_id","code"),
	CONSTRAINT "uq_offering_dimension_values_dimension_value" UNIQUE("dimension_id","value"),
	CONSTRAINT "offering_dimension_values_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_dimension_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_dimensions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"offering_id" uuid NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" varchar(500),
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_dimensions_offering_code" UNIQUE("offering_id","code"),
	CONSTRAINT "uq_offering_dimensions_offering_name" UNIQUE("offering_id","name"),
	CONSTRAINT "offering_dimensions_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_dimensions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_bom" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"variant_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"quantity" numeric(12,3) DEFAULT '1' NOT NULL,
	"uom_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_bom_variant_item_uom" UNIQUE("variant_id","inventory_item_id","uom_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_bom" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_variant_attribute_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"variant_id" uuid NOT NULL,
	"attribute_id" uuid NOT NULL,
	"value_id" uuid NOT NULL,
	CONSTRAINT "uq_offering_variant_attribute_values_variant_value" UNIQUE("variant_id","value_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_attribute_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_variant_values" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"variant_id" uuid NOT NULL,
	"dimension_id" uuid NOT NULL,
	"value_id" uuid NOT NULL,
	CONSTRAINT "uq_offering_variant_values_variant_dimension" UNIQUE("variant_id","dimension_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offering_variants" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"offering_id" uuid NOT NULL,
	"code" varchar(200) NOT NULL,
	"external_sku" varchar(100),
	"dimensions" jsonb DEFAULT '[]' NOT NULL,
	"attributes" jsonb DEFAULT '[]' NOT NULL,
	"sales_uom_id" uuid NOT NULL,
	"tax_class_id" uuid NOT NULL,
	"is_tax_class_overridden" boolean DEFAULT false NOT NULL,
	"fulfilment_type" "commerce"."fulfilment_type" NOT NULL,
	"is_fulfilment_overridden" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_offering_active" boolean DEFAULT false NOT NULL,
	"combination_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offering_variants_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_offering_variants_offering_combination" UNIQUE("offering_id","combination_key"),
	CONSTRAINT "uq_offering_variants_org_external_sku" UNIQUE("organization_id","external_sku"),
	CONSTRAINT "offering_variants_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."offerings" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid),
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text,
	"category_id" uuid,
	"fulfilment_type" "commerce"."fulfilment_type" NOT NULL,
	"tax_class_id" uuid NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_offerings_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_offerings_owner_name" UNIQUE NULLS NOT DISTINCT("organization_id","legal_entity_id","site_id","name"),
	CONSTRAINT "offerings_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "offerings_owner_chk" CHECK ("site_id" is null or "legal_entity_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."offerings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."order_package_inventory_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_package_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"from_type" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_package_inventory_items_package_item" UNIQUE("order_package_id","inventory_item_id"),
	CONSTRAINT "order_package_inventory_items_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_package_inventory_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."order_package_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_package_id" uuid NOT NULL,
	"order_item_id" uuid NOT NULL,
	"allocation_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_package_items_package_allocation" UNIQUE("order_package_id","allocation_id"),
	CONSTRAINT "order_package_items_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."order_packages" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"order_id" uuid NOT NULL,
	"sequence" integer NOT NULL,
	"packaging_type_id" uuid,
	"length" numeric(12,3),
	"width" numeric(12,3),
	"height" numeric(12,3),
	"weight_grams" integer,
	"sealed_at" timestamp with time zone,
	"shipping_location_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_order_packages_order_sequence" UNIQUE("order_id","sequence"),
	CONSTRAINT "order_packages_measures_chk" CHECK (("length" IS NULL OR "length" > 0)
        AND ("width" IS NULL OR "width" > 0)
        AND ("height" IS NULL OR "height" > 0)
        AND ("weight_grams" IS NULL OR "weight_grams" > 0)),
	CONSTRAINT "order_packages_sealed_chk" CHECK ("sealed_at" IS NULL OR "weight_grams" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."order_item_quant_allocations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_id" uuid NOT NULL,
	"order_item_id" uuid,
	"inventory_item_id" uuid NOT NULL,
	"quant_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"serial_id" uuid,
	"packed_at" timestamp with time zone,
	"issued_at" timestamp with time zone,
	"verified_at" timestamp with time zone,
	"order_package_inventory_item_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."order_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"order_id" uuid NOT NULL,
	"offering_id" uuid NOT NULL,
	"offering_variant_id" uuid NOT NULL,
	"name" varchar(500) NOT NULL,
	"code" varchar(200),
	"quantity" integer DEFAULT 1 NOT NULL,
	"fulfilled_quantity" integer DEFAULT 0 NOT NULL,
	"allocated_quantity" integer DEFAULT 0 NOT NULL,
	"unit_price" bigint NOT NULL,
	"tax_rate" numeric(5,2) NOT NULL,
	"tax_amount" bigint NOT NULL,
	"subtotal" bigint NOT NULL,
	"total" bigint NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "commerce"."orders" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"order_number" varchar(50) NOT NULL,
	"type" "commerce"."order_type" NOT NULL,
	"channel" "commerce"."order_source" NOT NULL,
	"status" "commerce"."order_status" DEFAULT 'UNFULFILLED'::"commerce"."order_status" NOT NULL,
	"shipment_status" "commerce"."order_shipment_status",
	"payment_status" "commerce"."order_payment_status" NOT NULL,
	"on_hold" boolean DEFAULT false NOT NULL,
	"hold_reason" text,
	"customer_id" uuid,
	"party_id" uuid,
	"customer_name" varchar(255),
	"customer_phone" varchar(20),
	"shipment_address" jsonb,
	"shipment_pincode" varchar(10),
	"subtotal" bigint DEFAULT 0 NOT NULL,
	"tax_amount" bigint DEFAULT 0 NOT NULL,
	"service_charge" bigint DEFAULT 0 NOT NULL,
	"delivery_charge" bigint DEFAULT 0 NOT NULL,
	"discount_amount" bigint DEFAULT 0 NOT NULL,
	"total_amount" bigint DEFAULT 0 NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"notes" text,
	"placed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"fulfilled_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancelled_by_customer" boolean,
	"payment_intent_id" uuid,
	"needs_review" boolean DEFAULT false NOT NULL,
	"checkout_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_orders_org_number" UNIQUE("organization_id","order_number"),
	CONSTRAINT "uq_orders_payment_intent" UNIQUE("payment_intent_id","site_id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."packaging_type_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"packaging_type_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_packaging_type_items_type_item" UNIQUE("packaging_type_id","inventory_item_id"),
	CONSTRAINT "packaging_type_items_quantity_chk" CHECK ("quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."packaging_type_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."packaging_types" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"length" numeric(12,3) NOT NULL,
	"width" numeric(12,3) NOT NULL,
	"height" numeric(12,3) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_packaging_types_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uq_packaging_types_org_name" UNIQUE("organization_id","name"),
	CONSTRAINT "packaging_types_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "packaging_types_measures_chk" CHECK ("length" > 0 AND "width" > 0 AND "height" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."packaging_types" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."parties" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_type" "commerce"."party_type" NOT NULL,
	"display_name" varchar(255) NOT NULL,
	"legal_name" varchar(255),
	"country_code" varchar(2) NOT NULL,
	"first_name" varchar(120),
	"last_name" varchar(120),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."parties" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_addresses" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"line1" varchar(255) NOT NULL,
	"line2" varchar(255),
	"city" varchar(120) NOT NULL,
	"region" varchar(120),
	"postal_code" varchar(20),
	"country_code" varchar(2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_addresses_party_id" UNIQUE("party_id","id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_bank_accounts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"account_name" varchar(255) NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"account_number" varchar(50) NOT NULL,
	"iban" varchar(34),
	"bank_code" varchar(20),
	"swift_code" varchar(11),
	"bank_name" varchar(255) NOT NULL,
	"branch_name" varchar(255),
	"upi_id" varchar(100),
	"is_primary" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_bank_accounts_party_number" UNIQUE("party_id","account_number"),
	CONSTRAINT "uq_party_bank_accounts_party_iban" UNIQUE("party_id","iban")
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_communication_apps" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"communication_id" uuid NOT NULL,
	"app" "commerce"."messaging_app" NOT NULL,
	"handle" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_communication_apps_comm_app" UNIQUE("communication_id","app")
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_communication_apps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_communications" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"channel" "commerce"."party_communication_channel" NOT NULL,
	"value" varchar(255) NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_communications_party_channel_value" UNIQUE("party_id","channel","value"),
	CONSTRAINT "uq_party_communications_party_id" UNIQUE("party_id","id"),
	CONSTRAINT "party_communications_primary_channel_chk" CHECK (is_primary = false OR channel IN ('EMAIL', 'PHONE'))
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_communications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_functions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"function" "commerce"."party_function_type" NOT NULL,
	"party_address_id" uuid,
	"party_relationship_id" uuid,
	"party_communication_id" uuid,
	"is_primary" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_functions_relationship_function" UNIQUE("party_relationship_id","function"),
	CONSTRAINT "uq_party_functions_address_function" UNIQUE("party_address_id","function"),
	CONSTRAINT "uq_party_functions_communication_function" UNIQUE("party_communication_id","function"),
	CONSTRAINT "party_functions_target_chk" CHECK (("function" IN ('REGISTERED','BILLING','SHIPPING','ORDERING') AND party_address_id IS NOT NULL AND party_relationship_id IS NULL AND party_communication_id IS NULL) OR ("function" IN ('ORDER','ACCOUNTS','LOGISTICS','ESCALATION') AND party_relationship_id IS NOT NULL AND party_address_id IS NULL AND party_communication_id IS NULL) OR ("function" = 'ORDERING' AND party_communication_id IS NOT NULL AND party_address_id IS NULL AND party_relationship_id IS NULL))
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_functions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_identifiers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"id_type" "commerce"."party_identifier_type" NOT NULL,
	"id_value" varchar(100) NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_identifiers_org_type_value" UNIQUE("organization_id","id_type","id_value")
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_identifiers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_licenses" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"license_type" "commerce"."party_license_type" NOT NULL,
	"license_number" varchar(100) NOT NULL,
	"region" varchar(120),
	"valid_to" date,
	"notes" varchar(500),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_licenses_org_type_number" UNIQUE("organization_id","license_type","license_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_licenses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_relationships" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"parent_party_id" uuid NOT NULL,
	"child_party_id" uuid NOT NULL,
	"job_title" varchar(100),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_rel_parent_child" UNIQUE("parent_party_id","child_party_id"),
	CONSTRAINT "uq_party_rel_parent_id" UNIQUE("parent_party_id","id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_relationships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_social_profiles" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"platform" "commerce"."social_platform" NOT NULL,
	"url" varchar(500) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_social_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."party_tax_registrations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"jurisdiction_id" uuid,
	"registration_number" varchar(50) NOT NULL,
	"registration_type" "commerce"."tax_registration_type" NOT NULL,
	"scheme" "commerce"."tax_registration_scheme" DEFAULT 'REGULAR'::"commerce"."tax_registration_scheme" NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_tax_reg_party_country_juris" UNIQUE NULLS NOT DISTINCT("party_id","country_code","jurisdiction_id"),
	CONSTRAINT "uq_party_tax_reg_org_number" UNIQUE("organization_id","registration_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_tax_registrations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."payment_term_rules" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"payment_term_id" uuid NOT NULL,
	"percent" numeric(5,2) NOT NULL,
	"due_days" integer NOT NULL,
	"discount_percent" numeric(5,2),
	"discount_days" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_payment_term_rules_term_due_days" UNIQUE("payment_term_id","due_days"),
	CONSTRAINT "payment_term_rules_percent_chk" CHECK ("percent" > 0 AND "percent" <= 100),
	CONSTRAINT "payment_term_rules_due_days_chk" CHECK ("due_days" >= 0),
	CONSTRAINT "payment_term_rules_discount_chk" CHECK (("discount_percent" IS NULL) = ("discount_days" IS NULL)
        AND ("discount_percent" IS NULL OR ("discount_percent" > 0 AND "discount_percent" < 100))
        AND ("discount_days" IS NULL OR ("discount_days" >= 0 AND "discount_days" <= "due_days")))
);
--> statement-breakpoint
ALTER TABLE "commerce"."payment_term_rules" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."payment_terms" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"name" varchar(255) NOT NULL,
	"baseline" "commerce"."payment_term_baseline" DEFAULT 'INVOICE_DATE'::"commerce"."payment_term_baseline" NOT NULL,
	"description" varchar(500),
	"is_published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."payment_terms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."pos_terminals" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"name" varchar(100) NOT NULL,
	"code" varchar(50) NOT NULL,
	"location_id" uuid NOT NULL,
	"description" varchar(500),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_pos_terminals_bu_code" UNIQUE("site_id","code")
);
--> statement-breakpoint
ALTER TABLE "commerce"."pos_terminals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchase_item_allocations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_item_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"supplier_quotation_item_id" uuid,
	"uom_id" uuid NOT NULL,
	"uom_qty" numeric(12,3) NOT NULL,
	"primary_uom_qty" numeric(12,3) NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"unit_price" bigint,
	"scheme_buy_qty" numeric(12,3),
	"scheme_free_qty" numeric(12,3),
	"has_scheme" boolean DEFAULT false NOT NULL,
	"free_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchase_item_allocations_item_supplier" UNIQUE("purchase_item_id","supplier_id"),
	CONSTRAINT "purchase_item_allocations_qty_chk" CHECK ("uom_qty" > 0 AND "primary_uom_qty" > 0),
	CONSTRAINT "purchase_item_allocations_scheme_chk" CHECK (("scheme_buy_qty" IS NULL) = ("scheme_free_qty" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchase_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_id" uuid NOT NULL,
	"site_id" uuid NOT NULL,
	"purchasing_group_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"primary_qty" numeric(12,3) NOT NULL,
	"source" "commerce"."purchase_item_source" DEFAULT 'MANUAL'::"commerce"."purchase_item_source" NOT NULL,
	"source_id" uuid,
	"needed_by" date,
	"notes" text,
	"released_at" timestamp with time zone,
	"released_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchase_items_purchase_site_item" UNIQUE("purchase_id","site_id","inventory_item_id"),
	CONSTRAINT "purchase_items_primary_qty_chk" CHECK ("primary_qty" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchase_order_schedule_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_order_item_id" uuid NOT NULL,
	"purchase_item_allocation_id" uuid,
	"delivery_date" date NOT NULL,
	"uom_qty" numeric(12,3) NOT NULL,
	"primary_uom_qty" numeric(12,3) NOT NULL,
	"cancelled_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchase_order_schedule_lines_item_allocation" UNIQUE NULLS NOT DISTINCT("purchase_order_item_id","purchase_item_allocation_id"),
	CONSTRAINT "purchase_order_schedule_lines_qty_chk" CHECK ("primary_uom_qty" > 0 AND "uom_qty" > 0 AND "cancelled_primary_qty" BETWEEN 0 AND "primary_uom_qty")
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_schedule_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchase_order_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_order_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"expected_delivery_date" date NOT NULL,
	"tax_date" date NOT NULL,
	"is_tax_date_overridden" boolean DEFAULT false NOT NULL,
	"uom_id" uuid NOT NULL,
	"uom_qty" numeric(12,3) NOT NULL,
	"mrp_id" uuid,
	"scheme_buy_qty" numeric(12,3),
	"scheme_free_qty" numeric(12,3),
	"has_scheme" boolean DEFAULT false NOT NULL,
	"primary_uom_qty" numeric(12,3) NOT NULL,
	"free_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"received_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"rejected_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"invoiced_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"returned_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"cancelled_primary_qty" numeric(12,3) DEFAULT '0' NOT NULL,
	"primary_uom_unit_price" bigint NOT NULL,
	"unit_price" bigint NOT NULL,
	"total_price" bigint NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"source_currency_code" varchar(3),
	"source_unit_price" bigint,
	CONSTRAINT "uq_purchase_order_items_po_item_price" UNIQUE NULLS NOT DISTINCT("purchase_order_id","inventory_item_id","uom_id","mrp_id","unit_price","scheme_buy_qty","scheme_free_qty")
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchase_orders" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid),
	"purchasing_group_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"po_number" varchar(50) NOT NULL,
	"status" "commerce"."purchase_order_status" DEFAULT 'DRAFT'::"commerce"."purchase_order_status" NOT NULL,
	"receipt_status" "commerce"."purchase_order_receipt_status" DEFAULT 'NOT_RECEIVED'::"commerce"."purchase_order_receipt_status" NOT NULL,
	"invoice_status" "commerce"."purchase_order_invoice_status" DEFAULT 'NOTHING_TO_INVOICE'::"commerce"."purchase_order_invoice_status" NOT NULL,
	"payment_term_id" uuid NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"exchange_rate" numeric(18,6) DEFAULT '1' NOT NULL,
	"conversion_rates" jsonb DEFAULT '{}' NOT NULL,
	"order_date" date NOT NULL,
	"tax_date" date NOT NULL,
	"notes" text,
	"total_amount" bigint DEFAULT 0 NOT NULL,
	"purchase_type" "commerce"."purchase_type" DEFAULT 'STANDARD'::"commerce"."purchase_type" NOT NULL,
	"approval_enabled" boolean DEFAULT false NOT NULL,
	"approval_threshold" bigint,
	"approval_currency_code" varchar(3),
	"quality_check_enabled" boolean DEFAULT false NOT NULL,
	"send_requested_by" uuid,
	"send_requested_at" timestamp with time zone,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"rejection_reason" text,
	"rejected_by" uuid,
	"rejected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchase_orders_org_po_number" UNIQUE("organization_id","po_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchase_quotation_changes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchase_id" uuid NOT NULL,
	"type" "commerce"."purchase_quotation_change_type" NOT NULL,
	"from_min_quotations" smallint,
	"to_min_quotations" smallint,
	"reason" text,
	"changed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchase_quotation_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchases" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"purchase_number" varchar(50) NOT NULL,
	"quotations_required" boolean DEFAULT false NOT NULL,
	"min_quotations" smallint DEFAULT 1 NOT NULL,
	"status" "commerce"."purchase_status" DEFAULT 'OPEN'::"commerce"."purchase_status" NOT NULL,
	"notes" text,
	"receiving_closed_at" timestamp with time zone,
	"close_reason" text,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancel_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_purchases_org_purchase_number" UNIQUE("organization_id","purchase_number"),
	CONSTRAINT "purchases_min_quotations_chk" CHECK ("min_quotations" > 0),
	CONSTRAINT "purchases_closed_chk" CHECK ("status"::text <> 'CLOSED' or "receiving_closed_at" is not null)
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchasing_groups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(100) NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(255),
	"phone" varchar(50),
	"is_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "purchasing_groups_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchasing_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."purchasing_org_supplier_settings" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL CONSTRAINT "uq_purchasing_org_supplier_settings_purchasing_org" UNIQUE,
	"quotations_add_supplier_items" boolean DEFAULT true NOT NULL,
	"purchase_orders_add_supplier_items" boolean DEFAULT true NOT NULL,
	"quotations_add_mrps" boolean DEFAULT true NOT NULL,
	"purchase_orders_add_mrps" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."purchasing_org_supplier_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."site_purchasing_settings" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL CONSTRAINT "uq_site_purchasing_settings_site" UNIQUE,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"supplier_items_required" boolean DEFAULT false NOT NULL,
	"update_supplier_items_from_orders" boolean DEFAULT false NOT NULL,
	"quarantine_location_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."site_purchasing_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_adjustment_line_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"stock_adjustment_line_id" uuid NOT NULL,
	"serial_number" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_stock_adjustment_line_items_line_serial" UNIQUE("stock_adjustment_line_id","serial_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_line_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_adjustment_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"stock_adjustment_id" uuid NOT NULL,
	"stock_adjustment_lot_id" uuid,
	"location_id" uuid,
	"quant_id" uuid,
	"uom_id" uuid NOT NULL,
	"uom_qty" numeric(12,3) NOT NULL,
	"primary_uom_qty" numeric(12,3) NOT NULL,
	"resolved_quant_id" uuid,
	"is_balanced" boolean DEFAULT true NOT NULL,
	"write_off_amount" bigint DEFAULT 0 NOT NULL,
	"write_off_currency" varchar(3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_line_intent" CHECK (("location_id" IS NOT NULL AND "quant_id" IS NULL)
       OR ("location_id" IS NULL AND "quant_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_adjustment_lots" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"stock_adjustment_id" uuid NOT NULL,
	"lot_number" varchar(100) NOT NULL,
	"manufacturing_date" timestamp with time zone,
	"expiry_date" timestamp with time zone NOT NULL,
	"resolved_lot_id" uuid,
	"mrp" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_stock_adjustment_lots_adj_lot" UNIQUE("stock_adjustment_id","lot_number"),
	CONSTRAINT "ck_stock_adjustment_lots_expiry_after_mfg" CHECK ("manufacturing_date" IS NULL OR "expiry_date" > "manufacturing_date")
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_adjustments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"code" varchar(50) NOT NULL,
	"type" "commerce"."stock_adjustment_type" NOT NULL,
	"status" "commerce"."stock_adjustment_status" DEFAULT 'DRAFT'::"commerce"."stock_adjustment_status" NOT NULL,
	"reason" text,
	"unit_cost" bigint,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_stock_adjustments_org_code" UNIQUE("organization_id","code")
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."stock_transfers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"from_site_id" uuid NOT NULL,
	"to_site_id" uuid NOT NULL,
	"quantity" numeric(12,3) NOT NULL,
	"status" "commerce"."stock_transfer_status" DEFAULT 'REQUESTED'::"commerce"."stock_transfer_status" NOT NULL,
	"requested_by" uuid,
	"received_by" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."storage_types" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"max_weight" numeric(12,3),
	"max_volume" numeric(12,3),
	"length" numeric(12,3),
	"width" numeric(12,3),
	"height" numeric(12,3),
	"capacity_check" "commerce"."storage_capacity_check" DEFAULT 'BLOCK'::"commerce"."storage_capacity_check" NOT NULL,
	"allow_mixed_items" boolean DEFAULT true NOT NULL,
	"allow_mixed_batches" boolean DEFAULT false NOT NULL,
	"allow_addition_to_stock" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_storage_types_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "storage_types_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "storage_types_measures_chk" CHECK (("max_weight" IS NULL OR "max_weight" > 0)
        AND ("max_volume" IS NULL OR "max_volume" > 0)
        AND ("length" IS NULL OR "length" > 0)
        AND ("width" IS NULL OR "width" > 0)
        AND ("height" IS NULL OR "height" > 0))
);
--> statement-breakpoint
ALTER TABLE "commerce"."storage_types" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_billing" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid),
	"supplier_id" uuid NOT NULL,
	"party_tax_registration_id" uuid,
	"document_type" "commerce"."supplier_billing_document_type" DEFAULT 'INVOICE'::"commerce"."supplier_billing_document_type" NOT NULL,
	"corrects_billing_id" uuid,
	"settles_billing_id" uuid,
	"purchase_order_id" uuid,
	"document_number" varchar(100) NOT NULL,
	"document_date" date NOT NULL,
	"tax_date" date NOT NULL,
	"source" "commerce"."supplier_billing_source" DEFAULT 'ENTERED'::"commerce"."supplier_billing_source" NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"exchange_rate" numeric(18,6) DEFAULT '1' NOT NULL,
	"payment_term_id" uuid NOT NULL,
	"due_date" date NOT NULL,
	"status" "commerce"."supplier_billing_status" DEFAULT 'DRAFT'::"commerce"."supplier_billing_status" NOT NULL,
	"payment_status" "commerce"."supplier_billing_payment_status" DEFAULT 'UNPAID'::"commerce"."supplier_billing_payment_status" NOT NULL,
	"subtotal" bigint DEFAULT 0 NOT NULL,
	"discount_amount" bigint DEFAULT 0 NOT NULL,
	"tax_amount" bigint DEFAULT 0 NOT NULL,
	"total_amount" bigint DEFAULT 0 NOT NULL,
	"open_hold_count" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"posted_by" uuid,
	"posted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_billing_supplier_type_number" UNIQUE("supplier_id","document_type","document_number"),
	CONSTRAINT "supplier_billing_corrects_chk" CHECK (("corrects_billing_id" IS NOT NULL) = ("document_type" IN ('CREDIT_NOTE', 'DEBIT_NOTE'))),
	CONSTRAINT "supplier_billing_settles_chk" CHECK ("settles_billing_id" IS NULL OR "document_type" = 'CREDIT_NOTE'),
	CONSTRAINT "supplier_billing_purchase_order_chk" CHECK (("purchase_order_id" IS NOT NULL) = ("document_type" = 'DOWN_PAYMENT_REQUEST'))
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_billing_holds" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"supplier_billing_id" uuid NOT NULL,
	"supplier_billing_line_id" uuid,
	"code" "commerce"."supplier_billing_hold_code" NOT NULL,
	"detail" text NOT NULL,
	"blocks_payment" boolean NOT NULL,
	"status" "commerce"."supplier_billing_hold_status" DEFAULT 'OPEN'::"commerce"."supplier_billing_hold_status" NOT NULL,
	"released_by" uuid,
	"released_at" timestamp with time zone,
	"release_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_billing_holds_invoice_line_code" UNIQUE NULLS NOT DISTINCT("supplier_billing_id","supplier_billing_line_id","code"),
	CONSTRAINT "supplier_billing_holds_release_chk" CHECK ("status" <> 'RELEASED' OR ("release_reason" IS NOT NULL AND "released_by" IS NOT NULL AND "released_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_holds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_billing_lines" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"supplier_billing_id" uuid NOT NULL,
	"line_type" "commerce"."supplier_billing_line_type" DEFAULT 'ITEM'::"commerce"."supplier_billing_line_type" NOT NULL,
	"purchase_order_item_id" uuid,
	"goods_receipt_item_id" uuid,
	"goods_receipt_lot_id" uuid,
	"inventory_item_id" uuid,
	"uom_id" uuid,
	"invoiced_qty" numeric(12,3),
	"free_qty" numeric(12,3),
	"invoiced_primary_qty" numeric(12,3),
	"free_primary_qty" numeric(12,3),
	"cost_category_id" uuid,
	"description" varchar(200),
	"unit_price" bigint NOT NULL,
	"discount_amount" bigint DEFAULT 0 NOT NULL,
	"tax_amount" bigint DEFAULT 0 NOT NULL,
	"line_total" bigint NOT NULL,
	"variance_amount" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_billing_lines_item_chk" CHECK ("line_type" <> 'ITEM' OR ("purchase_order_item_id" IS NOT NULL AND "inventory_item_id" IS NOT NULL AND "uom_id" IS NOT NULL AND "invoiced_qty" IS NOT NULL AND "free_qty" IS NOT NULL AND "invoiced_primary_qty" IS NOT NULL AND "free_primary_qty" IS NOT NULL AND "cost_category_id" IS NULL)),
	CONSTRAINT "supplier_billing_lines_charge_chk" CHECK ("line_type" <> 'CHARGE' OR ("cost_category_id" IS NOT NULL AND "purchase_order_item_id" IS NULL AND "goods_receipt_item_id" IS NULL AND "goods_receipt_lot_id" IS NULL AND "inventory_item_id" IS NULL)),
	CONSTRAINT "supplier_billing_lines_receipt_chk" CHECK ("goods_receipt_lot_id" IS NULL OR "goods_receipt_item_id" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_item_prices" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"site_id" uuid,
	"supplier_item_id" uuid NOT NULL,
	"unit_price" bigint NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"mrp_id" uuid,
	"scheme_buy_qty" numeric(12,3),
	"scheme_free_qty" numeric(12,3),
	"valid_from" date NOT NULL,
	"valid_to" date,
	"source" "commerce"."supplier_price_source" DEFAULT 'MANUAL'::"commerce"."supplier_price_source" NOT NULL,
	"quotation_id" uuid,
	"note" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_item_purchasing_orgs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"site_id" uuid,
	"supplier_item_id" uuid NOT NULL,
	"lead_time_days" integer,
	"min_order_quantity" numeric(12,3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_item_purchasing_orgs_lead_time_chk" CHECK ("lead_time_days" between 0 and 365),
	CONSTRAINT "supplier_item_purchasing_orgs_min_order_chk" CHECK ("min_order_quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_orgs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_le_enrollments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"default_payment_term_id" uuid NOT NULL,
	"preferred_bank_account_id" uuid,
	"preferred_payment_method" varchar(30),
	"payment_blocked" boolean DEFAULT false NOT NULL,
	"posting_blocked" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_le_enrollments" UNIQUE("supplier_id","legal_entity_id"),
	CONSTRAINT "supplier_le_enrollments_preferred_payment_chk" CHECK ("preferred_payment_method" IS NULL OR "preferred_bank_account_id" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_po_enrollments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"currency_codes" varchar(3)[] NOT NULL,
	"payment_term_id" uuid NOT NULL,
	"purchase_type" "commerce"."purchase_type" DEFAULT 'STANDARD'::"commerce"."purchase_type" NOT NULL,
	"approval_enabled" boolean DEFAULT false NOT NULL,
	"approver_user_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"approval_threshold" bigint,
	"quality_check_enabled" boolean DEFAULT false NOT NULL,
	"price_tolerance_pct" numeric(5,2) DEFAULT '0' NOT NULL,
	"qty_tolerance_pct" numeric(5,2) DEFAULT '0' NOT NULL,
	"amount_tolerance" bigint DEFAULT 0 NOT NULL,
	"order_relationship_id" uuid,
	"order_email_communication_id" uuid,
	"order_phone_communication_id" uuid,
	"incoterms" varchar(3),
	"incoterms_place" varchar(100),
	"min_order_value" bigint,
	"confirmation_required" boolean DEFAULT false NOT NULL,
	"purchasing_blocked" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_po_enrollments" UNIQUE("supplier_id","purchasing_organization_id"),
	CONSTRAINT "supplier_po_enrollments_default_currency_chk" CHECK ("currency_code" = ANY("currency_codes")),
	CONSTRAINT "supplier_po_enrollments_approvers_chk" CHECK (NOT "approval_enabled" OR cardinality("approver_user_ids") > 0),
	CONSTRAINT "supplier_po_enrollments_tolerances_chk" CHECK ("price_tolerance_pct" >= 0 AND "qty_tolerance_pct" >= 0 AND "amount_tolerance" >= 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_quotation_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"quotation_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"uom_id" uuid NOT NULL,
	"purchase_item_id" uuid,
	"supplier_item_code" varchar(100),
	"unit_price" bigint NOT NULL,
	"mrp_id" uuid,
	"scheme_buy_qty" numeric(12,3),
	"scheme_free_qty" numeric(12,3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_quotation_items_scheme_chk" CHECK (("scheme_buy_qty" IS NULL) = ("scheme_free_qty" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_quotations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"purchase_id" uuid,
	"quotation_number" varchar(100) NOT NULL,
	"currency_code" varchar(3) NOT NULL,
	"quotation_date" date NOT NULL,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"note" varchar(500),
	"posted_at" timestamp with time zone,
	"posted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_quotations_validity_chk" CHECK ("valid_to" IS NULL OR "valid_to" >= "valid_from")
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_source_list" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"site_id" uuid DEFAULT cast(nullif(current_setting('app.site_id', true), '') as uuid) NOT NULL,
	"purchasing_organization_id" uuid DEFAULT cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) NOT NULL,
	"supplier_item_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"is_preferred" boolean DEFAULT false NOT NULL,
	"is_blocked" boolean DEFAULT false NOT NULL,
	"valid_from" date,
	"valid_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_supplier_source_list" UNIQUE("supplier_item_id","site_id"),
	CONSTRAINT "supplier_source_list_validity_chk" CHECK ("valid_to" IS NULL OR "valid_from" IS NULL OR "valid_to" >= "valid_from")
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_source_list" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."supplier_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"supplier_id" uuid NOT NULL,
	"inventory_item_id" uuid NOT NULL,
	"supplier_item_code" varchar(100),
	"min_order_quantity" numeric(12,3),
	"default_lead_time_days" integer DEFAULT 0 NOT NULL,
	"uom_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_items_default_lead_time_chk" CHECK ("default_lead_time_days" between 0 and 365)
);
--> statement-breakpoint
ALTER TABLE "commerce"."supplier_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."suppliers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"party_id" uuid NOT NULL,
	"code" varchar(100) NOT NULL,
	"notes" varchar(500),
	"purchasing_blocked" boolean DEFAULT false NOT NULL,
	"posting_blocked" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."tax_class_groups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"tax_class_id" uuid NOT NULL,
	"tax_group_id" uuid NOT NULL,
	"max_unit_price" bigint,
	"currency_code" varchar(3),
	"valid_from" date NOT NULL,
	"valid_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tax_class_groups_price_limit_chk" CHECK (("max_unit_price" is null) = ("currency_code" is null)),
	CONSTRAINT "tax_class_groups_validity_chk" CHECK ("valid_to" is null or "valid_to" >= "valid_from")
);
--> statement-breakpoint
ALTER TABLE "commerce"."tax_class_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."tax_classes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_tax_classes_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "tax_classes_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."tax_classes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."tax_components" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"authority_level" "commerce"."tax_authority_level" NOT NULL,
	"stands_in_for_id" uuid,
	"is_recoverable" boolean DEFAULT true NOT NULL,
	"is_withholding" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_tax_components_org_country_code" UNIQUE("organization_id","country_code","code"),
	CONSTRAINT "tax_components_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$'),
	CONSTRAINT "tax_components_stands_in_for_chk" CHECK ("stands_in_for_id" <> "id")
);
--> statement-breakpoint
ALTER TABLE "commerce"."tax_components" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."tax_group_rates" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"tax_group_id" uuid NOT NULL,
	"tax_component_id" uuid NOT NULL,
	"jurisdiction_id" uuid,
	"jurisdiction_check" "commerce"."tax_jurisdiction_check",
	"calculation" "commerce"."tax_calculation" NOT NULL,
	"rate" numeric(7,4),
	"amount" bigint,
	"currency_code" varchar(3),
	"measure" "commerce"."tax_measure",
	"base" "commerce"."tax_base" DEFAULT 'PRICE'::"commerce"."tax_base" NOT NULL,
	"sequence" integer DEFAULT 0 NOT NULL,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tax_group_rates_calculation_chk" CHECK (("calculation" = 'PERCENT' and "rate" is not null and "amount" is null and "currency_code" is null and "measure" is null)
        or ("calculation" = 'AMOUNT_PER_MEASURE' and "rate" is null and "amount" is not null and "currency_code" is not null and "measure" is not null)),
	CONSTRAINT "tax_group_rates_validity_chk" CHECK ("valid_to" is null or "valid_to" >= "valid_from")
);
--> statement-breakpoint
ALTER TABLE "commerce"."tax_group_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."tax_groups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"treatment" "commerce"."tax_treatment" NOT NULL,
	"legal_text" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_tax_groups_org_country_code" UNIQUE("organization_id","country_code","code"),
	CONSTRAINT "tax_groups_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."tax_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."tax_jurisdictions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(255) NOT NULL,
	"level" "commerce"."tax_jurisdiction_level" NOT NULL,
	"parent_id" uuid,
	"country_code" varchar(2) NOT NULL,
	"region_code" varchar(10),
	"tax_union" varchar(50),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_tax_jurisdictions_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "tax_jurisdictions_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."tax_jurisdictions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."tax_registrations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"legal_entity_id" uuid DEFAULT cast(nullif(current_setting('app.le_id', true), '') as uuid) NOT NULL,
	"country_code" varchar(2) NOT NULL,
	"jurisdiction_id" uuid,
	"registration_number" varchar(50) NOT NULL,
	"registration_type" "commerce"."tax_registration_type" NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_tax_registrations_le_country_juris" UNIQUE NULLS NOT DISTINCT("legal_entity_id","country_code","jurisdiction_id"),
	CONSTRAINT "uq_tax_registrations_org_number" UNIQUE("organization_id","registration_number")
);
--> statement-breakpoint
ALTER TABLE "commerce"."tax_registrations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."uom" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"dimension_id" uuid NOT NULL,
	"name" varchar(50) NOT NULL,
	"symbol" varchar(10) NOT NULL,
	"base_unit_id" uuid,
	"base_uom_qty" integer DEFAULT 1 NOT NULL,
	"uom_qty" integer DEFAULT 1 NOT NULL,
	"allow_decimal" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_uom_base_uom_qty_positive" CHECK ("base_uom_qty" > 0),
	CONSTRAINT "chk_uom_uom_qty_positive" CHECK ("uom_qty" > 0)
);
--> statement-breakpoint
ALTER TABLE "commerce"."uom" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."uom_dimensions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_uom_dimensions_org_code" UNIQUE("organization_id","code"),
	CONSTRAINT "uom_dimensions_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."uom_dimensions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."wishlist_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"app_id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"code" varchar(200) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_wishlist_items_party_variant" UNIQUE("organization_id","app_id","party_id","code")
);
--> statement-breakpoint
ALTER TABLE "commerce"."wishlist_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "idx_attribute_template_values_template" ON "commerce"."attribute_template_values" ("template_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_attribute_templates_org" ON "commerce"."attribute_templates" ("organization_id","name");--> statement-breakpoint
CREATE INDEX "idx_attribute_templates_le" ON "commerce"."attribute_templates" ("organization_id","legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_attribute_templates_site" ON "commerce"."attribute_templates" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_carts_party" ON "commerce"."carts" ("organization_id","legal_entity_id","site_id","party_id");--> statement-breakpoint
CREATE INDEX "idx_carts_abandoned" ON "commerce"."carts" ("updated_at");--> statement-breakpoint
CREATE INDEX "idx_catalog_channels_catalog" ON "commerce"."catalog_channels" ("catalog_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_channels_resolve" ON "commerce"."catalog_channels" ("type","organization_id","legal_entity_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_currencies_catalog" ON "commerce"."catalog_currencies" ("catalog_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_catalog_listing_channel_exclusions_listing" ON "commerce"."catalog_listing_channel_exclusions" ("catalog_listing_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_listing_channel_exclusions_channel" ON "commerce"."catalog_listing_channel_exclusions" ("catalog_channel_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_listing_prices_listing" ON "commerce"."catalog_listing_prices" ("catalog_listing_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_listing_prices_resolve" ON "commerce"."catalog_listing_prices" ("catalog_listing_id","currency_code","site_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_listings_catalog" ON "commerce"."catalog_listings" ("catalog_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_listings_variant" ON "commerce"."catalog_listings" ("offering_variant_id");--> statement-breakpoint
CREATE INDEX "idx_catalog_listings_mrp" ON "commerce"."catalog_listings" ("inventory_item_mrp_id");--> statement-breakpoint
CREATE INDEX "idx_catalogs_org" ON "commerce"."catalogs" ("organization_id","name");--> statement-breakpoint
CREATE INDEX "idx_categories_org" ON "commerce"."categories" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_categories_parent" ON "commerce"."categories" ("parent_id");--> statement-breakpoint
CREATE INDEX "idx_categories_path" ON "commerce"."categories" USING gist ("path");--> statement-breakpoint
CREATE INDEX "idx_checkout_lines_checkout_site" ON "commerce"."checkout_lines" ("checkout_id","site_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_checkouts_one_open_per_party" ON "commerce"."checkouts" ("organization_id","party_id") WHERE status = 'OPEN';--> statement-breakpoint
CREATE INDEX "idx_checkouts_party_key" ON "commerce"."checkouts" ("organization_id","party_id","checkout_key");--> statement-breakpoint
CREATE INDEX "idx_checkouts_party" ON "commerce"."checkouts" ("organization_id","party_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_checkouts_status" ON "commerce"."checkouts" ("status");--> statement-breakpoint
CREATE INDEX "idx_checkouts_open_expiry" ON "commerce"."checkouts" ("status","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_cost_categories_org_kind_item" ON "commerce"."cost_categories" ("organization_id") WHERE "kind" = 'ITEM';--> statement-breakpoint
CREATE INDEX "idx_cost_categories_org" ON "commerce"."cost_categories" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_cost_categories_kind" ON "commerce"."cost_categories" ("kind");--> statement-breakpoint
CREATE INDEX "idx_customers_site" ON "commerce"."customers" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_customers_phone" ON "commerce"."customers" ("phone");--> statement-breakpoint
CREATE INDEX "idx_customers_email" ON "commerce"."customers" ("email");--> statement-breakpoint
CREATE INDEX "idx_dimension_template_values_template" ON "commerce"."dimension_template_values" ("template_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_dimension_templates_org" ON "commerce"."dimension_templates" ("organization_id","name");--> statement-breakpoint
CREATE INDEX "idx_dimension_templates_le" ON "commerce"."dimension_templates" ("organization_id","legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_dimension_templates_site" ON "commerce"."dimension_templates" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_items_po_item" ON "commerce"."goods_receipt_items" ("purchase_order_item_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_items_delivery_line" ON "commerce"."goods_receipt_items" ("inbound_delivery_line_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_items_receipt" ON "commerce"."goods_receipt_items" ("goods_receipt_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_items_inventory" ON "commerce"."goods_receipt_items" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_items_uom" ON "commerce"."goods_receipt_items" ("uom_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_line_items_line" ON "commerce"."goods_receipt_line_items" ("goods_receipt_line_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_lines_item" ON "commerce"."goods_receipt_lines" ("goods_receipt_item_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_lines_lot" ON "commerce"."goods_receipt_lines" ("goods_receipt_lot_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_lines_location" ON "commerce"."goods_receipt_lines" ("location_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_lines_resolved" ON "commerce"."goods_receipt_lines" ("resolved_quant_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_lots_item" ON "commerce"."goods_receipt_lots" ("goods_receipt_item_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipt_lots_resolved" ON "commerce"."goods_receipt_lots" ("resolved_lot_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipts_supplier" ON "commerce"."goods_receipts" ("supplier_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipts_inbound_delivery" ON "commerce"."goods_receipts" ("inbound_delivery_id");--> statement-breakpoint
CREATE INDEX "idx_goods_receipts_site" ON "commerce"."goods_receipts" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_inbound_deliveries_site" ON "commerce"."inbound_deliveries" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_inbound_deliveries_supplier" ON "commerce"."inbound_deliveries" ("supplier_id");--> statement-breakpoint
CREATE INDEX "idx_inbound_deliveries_supplier_note" ON "commerce"."inbound_deliveries" ("supplier_id","supplier_delivery_note_number");--> statement-breakpoint
CREATE INDEX "idx_inbound_delivery_lines_po_item" ON "commerce"."inbound_delivery_lines" ("purchase_order_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_costs_source" ON "commerce"."inventory_item_costs" ("source_type","source_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_costs_category" ON "commerce"."inventory_item_costs" ("category_id","source_type","source_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_costs_created_at" ON "commerce"."inventory_item_costs" ("created_at");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_ledger_item" ON "commerce"."inventory_item_ledger" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_ledger_site" ON "commerce"."inventory_item_ledger" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_ledger_ref" ON "commerce"."inventory_item_ledger" ("reference_type","reference_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_ledger_created" ON "commerce"."inventory_item_ledger" ("inventory_item_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_iil_one_preferred" ON "commerce"."inventory_item_locations" ("inventory_item_id","site_id") WHERE is_preferred = true;--> statement-breakpoint
CREATE INDEX "idx_inventory_item_locations_item" ON "commerce"."inventory_item_locations" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_locations_location" ON "commerce"."inventory_item_locations" ("location_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_lots_item" ON "commerce"."inventory_item_lots" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_lots_expiry" ON "commerce"."inventory_item_lots" ("expiry_date");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_lots_mrp" ON "commerce"."inventory_item_lots" ("mrp_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_inventory_item_mrps_current" ON "commerce"."inventory_item_mrps" ("inventory_item_id","uom_id","currency_code") WHERE "is_current";--> statement-breakpoint
CREATE INDEX "idx_inventory_item_mrps_uom" ON "commerce"."inventory_item_mrps" ("uom_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quant_costs_cost" ON "commerce"."inventory_item_quant_costs" ("cost_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_item" ON "commerce"."inventory_item_quants" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_location" ON "commerce"."inventory_item_quants" ("location_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_item_location" ON "commerce"."inventory_item_quants" ("inventory_item_id","location_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_item_location_lot" ON "commerce"."inventory_item_quants" ("inventory_item_id","location_id","lot_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_lot" ON "commerce"."inventory_item_quants" ("lot_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_supplier" ON "commerce"."inventory_item_quants" ("supplier_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_source" ON "commerce"."inventory_item_quants" ("source_type","source_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_active" ON "commerce"."inventory_item_quants" ("inventory_item_id","location_id") WHERE "quantity" > 0;--> statement-breakpoint
CREATE INDEX "idx_inventory_item_quants_site_item_active" ON "commerce"."inventory_item_quants" ("site_id","inventory_item_id") WHERE "quantity" > 0;--> statement-breakpoint
CREATE INDEX "idx_inventory_item_serials_quant" ON "commerce"."inventory_item_serials" ("inventory_item_quant_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_serials_item" ON "commerce"."inventory_item_serials" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_serials_quant_status" ON "commerce"."inventory_item_serials" ("inventory_item_quant_id","status");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_sites_site_item" ON "commerce"."inventory_item_sites" ("site_id","inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_item_storage_types_type" ON "commerce"."inventory_item_storage_types" ("storage_type_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_iiuc_item_uom" ON "commerce"."inventory_item_uom_conversions" ("inventory_item_id","uom_id");--> statement-breakpoint
CREATE INDEX "idx_iiuc_item" ON "commerce"."inventory_item_uom_conversions" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_items_category" ON "commerce"."inventory_items" ("category_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_items_tax_class" ON "commerce"."inventory_items" ("tax_class_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_items_display_uom" ON "commerce"."inventory_items" ("display_uom_id");--> statement-breakpoint
CREATE INDEX "idx_inventory_items_feed" ON "commerce"."inventory_items" ("organization_id","created_at" DESC NULLS LAST,"id");--> statement-breakpoint
CREATE INDEX "idx_inventory_items_name" ON "commerce"."inventory_items" ("organization_id","name","id");--> statement-breakpoint
CREATE INDEX "idx_inventory_items_sku_sort" ON "commerce"."inventory_items" ("organization_id","sku","id");--> statement-breakpoint
CREATE INDEX "idx_locations_site" ON "commerce"."locations" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_locations_parent" ON "commerce"."locations" ("parent_id");--> statement-breakpoint
CREATE INDEX "idx_locations_path" ON "commerce"."locations" USING gist ("path");--> statement-breakpoint
CREATE INDEX "idx_locations_storage_type" ON "commerce"."locations" ("storage_type_id");--> statement-breakpoint
CREATE INDEX "idx_offering_attribute_values_attribute" ON "commerce"."offering_attribute_values" ("attribute_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_offering_attributes_offering" ON "commerce"."offering_attributes" ("offering_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_offering_dimension_values_dimension" ON "commerce"."offering_dimension_values" ("dimension_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_offering_dimensions_offering" ON "commerce"."offering_dimensions" ("offering_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_offering_bom_variant" ON "commerce"."offering_bom" ("variant_id","sort_order");--> statement-breakpoint
CREATE INDEX "idx_offering_bom_item" ON "commerce"."offering_bom" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variant_attribute_values_value" ON "commerce"."offering_variant_attribute_values" ("value_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variant_attribute_values_attribute" ON "commerce"."offering_variant_attribute_values" ("attribute_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variant_values_value" ON "commerce"."offering_variant_values" ("value_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variant_values_dimension" ON "commerce"."offering_variant_values" ("dimension_id");--> statement-breakpoint
CREATE INDEX "idx_offering_variants_offering" ON "commerce"."offering_variants" ("offering_id","code");--> statement-breakpoint
CREATE INDEX "idx_offerings_org" ON "commerce"."offerings" ("organization_id","name");--> statement-breakpoint
CREATE INDEX "idx_offerings_le" ON "commerce"."offerings" ("organization_id","legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_offerings_site" ON "commerce"."offerings" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_offerings_category" ON "commerce"."offerings" ("category_id");--> statement-breakpoint
CREATE INDEX "idx_order_package_items_allocation" ON "commerce"."order_package_items" ("allocation_id");--> statement-breakpoint
CREATE INDEX "idx_order_packages_order" ON "commerce"."order_packages" ("organization_id","order_id");--> statement-breakpoint
CREATE INDEX "idx_order_item_quant_allocations_order" ON "commerce"."order_item_quant_allocations" ("order_id");--> statement-breakpoint
CREATE INDEX "idx_order_item_quant_allocations_package_material" ON "commerce"."order_item_quant_allocations" ("order_package_inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_order_items_order" ON "commerce"."order_items" ("order_id");--> statement-breakpoint
CREATE INDEX "idx_order_items_variant" ON "commerce"."order_items" ("offering_variant_id");--> statement-breakpoint
CREATE INDEX "idx_orders_party" ON "commerce"."orders" ("organization_id","party_id");--> statement-breakpoint
CREATE INDEX "idx_orders_site" ON "commerce"."orders" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_orders_status" ON "commerce"."orders" ("status");--> statement-breakpoint
CREATE INDEX "idx_orders_checkout" ON "commerce"."orders" ("checkout_id");--> statement-breakpoint
CREATE INDEX "idx_packaging_type_items_type" ON "commerce"."packaging_type_items" ("packaging_type_id");--> statement-breakpoint
CREATE INDEX "idx_packaging_types_org" ON "commerce"."packaging_types" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_parties_org" ON "commerce"."parties" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_parties_type" ON "commerce"."parties" ("party_type");--> statement-breakpoint
CREATE INDEX "idx_party_addresses_party" ON "commerce"."party_addresses" ("party_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_party_bank_accounts_primary" ON "commerce"."party_bank_accounts" ("party_id") WHERE is_primary = true;--> statement-breakpoint
CREATE INDEX "idx_party_bank_accounts_party" ON "commerce"."party_bank_accounts" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_party_communication_apps_comm" ON "commerce"."party_communication_apps" ("communication_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_party_communications_primary" ON "commerce"."party_communications" ("party_id","channel") WHERE is_primary = true;--> statement-breakpoint
CREATE INDEX "idx_party_communications_party" ON "commerce"."party_communications" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_party_communications_lookup" ON "commerce"."party_communications" ("organization_id","channel",lower("value"));--> statement-breakpoint
CREATE UNIQUE INDEX "uq_party_functions_primary" ON "commerce"."party_functions" ("party_id","function") WHERE is_primary = true AND party_communication_id IS NULL;--> statement-breakpoint
CREATE INDEX "idx_party_functions_party_function" ON "commerce"."party_functions" ("party_id","function");--> statement-breakpoint
CREATE INDEX "idx_party_identifiers_party" ON "commerce"."party_identifiers" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_party_licenses_party" ON "commerce"."party_licenses" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_party_rel_parent" ON "commerce"."party_relationships" ("parent_party_id");--> statement-breakpoint
CREATE INDEX "idx_party_social_profiles_party" ON "commerce"."party_social_profiles" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_party_tax_reg_party" ON "commerce"."party_tax_registrations" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_payment_terms_org" ON "commerce"."payment_terms" ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_payment_terms_org_name" ON "commerce"."payment_terms" ("organization_id",lower("name"));--> statement-breakpoint
CREATE INDEX "idx_payment_terms_org_published" ON "commerce"."payment_terms" ("organization_id","is_published");--> statement-breakpoint
CREATE INDEX "idx_pos_terminals_site" ON "commerce"."pos_terminals" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_pos_terminals_location" ON "commerce"."pos_terminals" ("location_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_item_allocations_supplier" ON "commerce"."purchase_item_allocations" ("supplier_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_item_allocations_quotation_item" ON "commerce"."purchase_item_allocations" ("supplier_quotation_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_purchase_items_source" ON "commerce"."purchase_items" ("source","source_id") WHERE "source_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_purchase_items_inventory_item" ON "commerce"."purchase_items" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_items_site" ON "commerce"."purchase_items" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_items_purchasing_group" ON "commerce"."purchase_items" ("purchasing_group_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_schedule_lines_allocation" ON "commerce"."purchase_order_schedule_lines" ("purchase_item_allocation_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_schedule_lines_item" ON "commerce"."purchase_order_schedule_lines" ("purchase_order_item_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_items_po" ON "commerce"."purchase_order_items" ("purchase_order_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_order_items_item" ON "commerce"."purchase_order_items" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_orders_site" ON "commerce"."purchase_orders" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_orders_purchasing_org" ON "commerce"."purchase_orders" ("organization_id","purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_orders_purchasing_group" ON "commerce"."purchase_orders" ("purchasing_group_id");--> statement-breakpoint
CREATE INDEX "idx_purchase_orders_site_open" ON "commerce"."purchase_orders" ("organization_id","site_id") WHERE "status" not in ('CANCELLED', 'REJECTED', 'DELIVERY_COMPLETED');--> statement-breakpoint
CREATE INDEX "idx_purchase_orders_supplier" ON "commerce"."purchase_orders" ("supplier_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_purchase_orders_open_draft" ON "commerce"."purchase_orders" ("organization_id","site_id","supplier_id",coalesce("purchasing_group_id", '00000000-0000-0000-0000-000000000000'::uuid),"currency_code") WHERE "status" = 'DRAFT';--> statement-breakpoint
CREATE INDEX "idx_purchase_quotation_changes_purchase" ON "commerce"."purchase_quotation_changes" ("purchase_id");--> statement-breakpoint
CREATE INDEX "idx_purchases_purchasing_org" ON "commerce"."purchases" ("organization_id","purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_purchases_status" ON "commerce"."purchases" ("organization_id","status");--> statement-breakpoint
CREATE INDEX "idx_purchases_purchasing_org_open" ON "commerce"."purchases" ("organization_id","purchasing_organization_id") WHERE "status" = 'OPEN' and "receiving_closed_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_purchasing_groups_org_code" ON "commerce"."purchasing_groups" ("organization_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_purchasing_groups_org_default" ON "commerce"."purchasing_groups" ("organization_id") WHERE "is_default";--> statement-breakpoint
CREATE INDEX "idx_purchasing_groups_org" ON "commerce"."purchasing_groups" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_sa_line_items_line" ON "commerce"."stock_adjustment_line_items" ("stock_adjustment_line_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustment_lines_adjustment" ON "commerce"."stock_adjustment_lines" ("stock_adjustment_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustment_lines_lot" ON "commerce"."stock_adjustment_lines" ("stock_adjustment_lot_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustment_lines_quant" ON "commerce"."stock_adjustment_lines" ("quant_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustment_lines_resolved" ON "commerce"."stock_adjustment_lines" ("resolved_quant_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustment_lines_uom" ON "commerce"."stock_adjustment_lines" ("uom_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_stock_adjustment_lines_lot_location_uom" ON "commerce"."stock_adjustment_lines" ("stock_adjustment_id","stock_adjustment_lot_id","location_id","uom_id") WHERE "quant_id" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_stock_adjustment_lots_adj" ON "commerce"."stock_adjustment_lots" ("stock_adjustment_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustment_lots_resolved" ON "commerce"."stock_adjustment_lots" ("resolved_lot_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustments_site" ON "commerce"."stock_adjustments" ("organization_id","site_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustments_item" ON "commerce"."stock_adjustments" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_stock_adjustments_status" ON "commerce"."stock_adjustments" ("status");--> statement-breakpoint
CREATE INDEX "idx_stock_transfers_item" ON "commerce"."stock_transfers" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfers_from_site" ON "commerce"."stock_transfers" ("from_site_id");--> statement-breakpoint
CREATE INDEX "idx_stock_transfers_to_site" ON "commerce"."stock_transfers" ("to_site_id");--> statement-breakpoint
CREATE INDEX "idx_storage_types_org" ON "commerce"."storage_types" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_le" ON "commerce"."supplier_billing" ("legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_site" ON "commerce"."supplier_billing" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_supplier" ON "commerce"."supplier_billing" ("supplier_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_corrects" ON "commerce"."supplier_billing" ("corrects_billing_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_settles" ON "commerce"."supplier_billing" ("settles_billing_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_purchase_order" ON "commerce"."supplier_billing" ("purchase_order_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_holds_invoice" ON "commerce"."supplier_billing_holds" ("supplier_billing_id","status");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_lines_invoice" ON "commerce"."supplier_billing_lines" ("supplier_billing_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_lines_po_item" ON "commerce"."supplier_billing_lines" ("purchase_order_item_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_lines_gr_item" ON "commerce"."supplier_billing_lines" ("goods_receipt_item_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_billing_lines_gr_lot" ON "commerce"."supplier_billing_lines" ("goods_receipt_lot_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_prices_from" ON "commerce"."supplier_item_prices" ("supplier_item_id","purchasing_organization_id",coalesce("site_id", '00000000-0000-0000-0000-000000000000'::uuid),coalesce("mrp_id", '00000000-0000-0000-0000-000000000000'::uuid),"valid_from");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_prices_open" ON "commerce"."supplier_item_prices" ("supplier_item_id","purchasing_organization_id",coalesce("site_id", '00000000-0000-0000-0000-000000000000'::uuid),coalesce("mrp_id", '00000000-0000-0000-0000-000000000000'::uuid)) WHERE "valid_to" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_supplier_item_prices_item" ON "commerce"."supplier_item_prices" ("supplier_item_id","valid_from");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_prices_purchasing_org" ON "commerce"."supplier_item_prices" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_prices_site" ON "commerce"."supplier_item_prices" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_prices_mrp" ON "commerce"."supplier_item_prices" ("mrp_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_prices_quotation" ON "commerce"."supplier_item_prices" ("quotation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_item_purchasing_orgs_item" ON "commerce"."supplier_item_purchasing_orgs" ("supplier_item_id","purchasing_organization_id",coalesce("site_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "idx_supplier_item_purchasing_orgs_site" ON "commerce"."supplier_item_purchasing_orgs" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_item_purchasing_orgs_purchasing_org" ON "commerce"."supplier_item_purchasing_orgs" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_le_enrollments_le" ON "commerce"."supplier_le_enrollments" ("organization_id","legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_po_enrollments_purchasing_org" ON "commerce"."supplier_po_enrollments" ("organization_id","purchasing_organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_quotation_items_item_uom_mrp" ON "commerce"."supplier_quotation_items" ("quotation_id","inventory_item_id","uom_id",coalesce("mrp_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "idx_supplier_quotation_items_inventory_item" ON "commerce"."supplier_quotation_items" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_quotation_items_purchase_item" ON "commerce"."supplier_quotation_items" ("purchase_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_quotations_supplier_number" ON "commerce"."supplier_quotations" ("purchasing_organization_id","supplier_id","quotation_number");--> statement-breakpoint
CREATE INDEX "idx_supplier_quotations_supplier" ON "commerce"."supplier_quotations" ("supplier_id","valid_from");--> statement-breakpoint
CREATE INDEX "idx_supplier_quotations_purchasing_org" ON "commerce"."supplier_quotations" ("purchasing_organization_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_quotations_purchase" ON "commerce"."supplier_quotations" ("purchase_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_source_list_preferred" ON "commerce"."supplier_source_list" ("inventory_item_id","site_id") WHERE is_preferred = true;--> statement-breakpoint
CREATE INDEX "idx_supplier_source_list_site" ON "commerce"."supplier_source_list" ("site_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_source_list_item" ON "commerce"."supplier_source_list" ("inventory_item_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_source_list_le" ON "commerce"."supplier_source_list" ("legal_entity_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_source_list_purchasing_org" ON "commerce"."supplier_source_list" ("purchasing_organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_supplier_items_supplier_item_uom" ON "commerce"."supplier_items" ("supplier_id","inventory_item_id","uom_id");--> statement-breakpoint
CREATE INDEX "idx_supplier_items_supplier" ON "commerce"."supplier_items" ("supplier_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_suppliers_org_code" ON "commerce"."suppliers" ("organization_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_suppliers_org_party" ON "commerce"."suppliers" ("organization_id","party_id");--> statement-breakpoint
CREATE INDEX "idx_suppliers_party" ON "commerce"."suppliers" ("party_id");--> statement-breakpoint
CREATE INDEX "idx_tax_class_groups_org_country_class" ON "commerce"."tax_class_groups" ("organization_id","country_code","tax_class_id");--> statement-breakpoint
CREATE INDEX "idx_tax_class_groups_group" ON "commerce"."tax_class_groups" ("tax_group_id");--> statement-breakpoint
CREATE INDEX "idx_tax_classes_org" ON "commerce"."tax_classes" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_tax_components_org_country" ON "commerce"."tax_components" ("organization_id","country_code");--> statement-breakpoint
CREATE INDEX "idx_tax_group_rates_group" ON "commerce"."tax_group_rates" ("tax_group_id");--> statement-breakpoint
CREATE INDEX "idx_tax_group_rates_component" ON "commerce"."tax_group_rates" ("tax_component_id");--> statement-breakpoint
CREATE INDEX "idx_tax_group_rates_jurisdiction" ON "commerce"."tax_group_rates" ("jurisdiction_id");--> statement-breakpoint
CREATE INDEX "idx_tax_groups_org_country" ON "commerce"."tax_groups" ("organization_id","country_code");--> statement-breakpoint
CREATE INDEX "idx_tax_jurisdictions_org" ON "commerce"."tax_jurisdictions" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_tax_jurisdictions_parent" ON "commerce"."tax_jurisdictions" ("parent_id");--> statement-breakpoint
CREATE INDEX "idx_tax_registrations_le" ON "commerce"."tax_registrations" ("legal_entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_uom_org_symbol" ON "commerce"."uom" ("organization_id","symbol");--> statement-breakpoint
CREATE INDEX "idx_uom_org" ON "commerce"."uom" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_uom_dimension" ON "commerce"."uom" ("dimension_id");--> statement-breakpoint
CREATE INDEX "idx_uom_dimensions_org" ON "commerce"."uom_dimensions" ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_wishlist_items_party" ON "commerce"."wishlist_items" ("organization_id","app_id","party_id","created_at");--> statement-breakpoint
ALTER TABLE "commerce"."attribute_template_values" ADD CONSTRAINT "attribute_template_values_2Xa35izpHiaU_fkey" FOREIGN KEY ("template_id") REFERENCES "commerce"."attribute_templates"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."cart_items" ADD CONSTRAINT "cart_items_cart_id_carts_id_fkey" FOREIGN KEY ("cart_id") REFERENCES "commerce"."carts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."cart_items" ADD CONSTRAINT "fk_cart_items_variant_code" FOREIGN KEY ("organization_id","code") REFERENCES "commerce"."offering_variants"("organization_id","code") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."carts" ADD CONSTRAINT "carts_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_channels" ADD CONSTRAINT "catalog_channels_catalog_id_catalogs_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "commerce"."catalogs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_channels" ADD CONSTRAINT "catalog_channels_terminal_id_pos_terminals_id_fkey" FOREIGN KEY ("terminal_id") REFERENCES "commerce"."pos_terminals"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_currencies" ADD CONSTRAINT "catalog_currencies_catalog_id_catalogs_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "commerce"."catalogs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listing_channel_exclusions" ADD CONSTRAINT "catalog_listing_channel_exclusions_2n0JvlQkoTGv_fkey" FOREIGN KEY ("catalog_listing_id") REFERENCES "commerce"."catalog_listings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listing_channel_exclusions" ADD CONSTRAINT "catalog_listing_channel_exclusions_XuZwSQKzpJWV_fkey" FOREIGN KEY ("catalog_channel_id") REFERENCES "commerce"."catalog_channels"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listing_channel_exclusions" ADD CONSTRAINT "catalog_listing_channel_exclusions_CqHCYKGHblhu_fkey" FOREIGN KEY ("terminal_id") REFERENCES "commerce"."pos_terminals"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listing_prices" ADD CONSTRAINT "catalog_listing_prices_emwaAwei2Km8_fkey" FOREIGN KEY ("catalog_listing_id") REFERENCES "commerce"."catalog_listings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ADD CONSTRAINT "catalog_listings_catalog_id_catalogs_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "commerce"."catalogs"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ADD CONSTRAINT "catalog_listings_offering_variant_id_offering_variants_id_fkey" FOREIGN KEY ("offering_variant_id") REFERENCES "commerce"."offering_variants"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."catalog_listings" ADD CONSTRAINT "catalog_listings_LU4oACJfLXku_fkey" FOREIGN KEY ("inventory_item_mrp_id") REFERENCES "commerce"."inventory_item_mrps"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."categories" ADD CONSTRAINT "categories_default_tax_class_id_tax_classes_id_fkey" FOREIGN KEY ("default_tax_class_id") REFERENCES "commerce"."tax_classes"("id");--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ADD CONSTRAINT "checkout_lines_checkout_id_checkouts_id_fkey" FOREIGN KEY ("checkout_id") REFERENCES "commerce"."checkouts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ADD CONSTRAINT "checkout_lines_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id");--> statement-breakpoint
ALTER TABLE "commerce"."checkout_lines" ADD CONSTRAINT "checkout_lines_offering_variant_id_offering_variants_id_fkey" FOREIGN KEY ("offering_variant_id") REFERENCES "commerce"."offering_variants"("id");--> statement-breakpoint
ALTER TABLE "commerce"."checkouts" ADD CONSTRAINT "checkouts_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."checkouts" ADD CONSTRAINT "checkouts_party_address_id_party_addresses_id_fkey" FOREIGN KEY ("party_address_id") REFERENCES "commerce"."party_addresses"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."checkouts" ADD CONSTRAINT "checkouts_replaced_by_checkout_id_checkouts_id_fkey" FOREIGN KEY ("replaced_by_checkout_id") REFERENCES "commerce"."checkouts"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."dimension_template_values" ADD CONSTRAINT "dimension_template_values_d22FK07Iumx2_fkey" FOREIGN KEY ("template_id") REFERENCES "commerce"."dimension_templates"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_goods_receipt_id_goods_receipts_id_fkey" FOREIGN KEY ("goods_receipt_id") REFERENCES "commerce"."goods_receipts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_LfHoAU3Xn983_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_Mds23MnmYPBb_fkey" FOREIGN KEY ("inbound_delivery_line_id") REFERENCES "commerce"."inbound_delivery_lines"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_line_items" ADD CONSTRAINT "goods_receipt_line_items_xPce4mspmdCq_fkey" FOREIGN KEY ("goods_receipt_line_id") REFERENCES "commerce"."goods_receipt_lines"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_LCQNKaQNEtiW_fkey" FOREIGN KEY ("goods_receipt_item_id") REFERENCES "commerce"."goods_receipt_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_V70jEkCkMhay_fkey" FOREIGN KEY ("goods_receipt_lot_id") REFERENCES "commerce"."goods_receipt_lots"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "commerce"."locations"("id");--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lines" ADD CONSTRAINT "goods_receipt_lines_bDwzM4gXMdkg_fkey" FOREIGN KEY ("resolved_quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lots" ADD CONSTRAINT "goods_receipt_lots_CLiJ36meIGXj_fkey" FOREIGN KEY ("goods_receipt_item_id") REFERENCES "commerce"."goods_receipt_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipt_lots" ADD CONSTRAINT "goods_receipt_lots_resolved_lot_id_inventory_item_lots_id_fkey" FOREIGN KEY ("resolved_lot_id") REFERENCES "commerce"."inventory_item_lots"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipts" ADD CONSTRAINT "goods_receipts_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id");--> statement-breakpoint
ALTER TABLE "commerce"."goods_receipts" ADD CONSTRAINT "goods_receipts_inbound_delivery_id_inbound_deliveries_id_fkey" FOREIGN KEY ("inbound_delivery_id") REFERENCES "commerce"."inbound_deliveries"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inbound_deliveries" ADD CONSTRAINT "inbound_deliveries_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inbound_delivery_lines" ADD CONSTRAINT "inbound_delivery_lines_qANCNy01QHh6_fkey" FOREIGN KEY ("inbound_delivery_id") REFERENCES "commerce"."inbound_deliveries"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inbound_delivery_lines" ADD CONSTRAINT "inbound_delivery_lines_QrkhvM1WANUL_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_costs" ADD CONSTRAINT "inventory_item_costs_category_id_cost_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "commerce"."cost_categories"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_ledger" ADD CONSTRAINT "inventory_item_ledger_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_locations" ADD CONSTRAINT "inventory_item_locations_a712NwWdDuJg_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_locations" ADD CONSTRAINT "inventory_item_locations_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "commerce"."locations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_lots" ADD CONSTRAINT "inventory_item_lots_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_lots" ADD CONSTRAINT "inventory_item_lots_mrp_id_inventory_item_mrps_id_fkey" FOREIGN KEY ("mrp_id") REFERENCES "commerce"."inventory_item_mrps"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_mrps" ADD CONSTRAINT "inventory_item_mrps_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_mrps" ADD CONSTRAINT "inventory_item_mrps_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_mrps" ADD CONSTRAINT "inventory_item_mrps_source_lot_id_inventory_item_lots_id_fkey" FOREIGN KEY ("source_lot_id") REFERENCES "commerce"."inventory_item_lots"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quant_costs" ADD CONSTRAINT "inventory_item_quant_costs_c3KpiPKUQ4N1_fkey" FOREIGN KEY ("quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quant_costs" ADD CONSTRAINT "inventory_item_quant_costs_cost_id_inventory_item_costs_id_fkey" FOREIGN KEY ("cost_id") REFERENCES "commerce"."inventory_item_costs"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ADD CONSTRAINT "inventory_item_quants_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ADD CONSTRAINT "inventory_item_quants_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "commerce"."locations"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ADD CONSTRAINT "inventory_item_quants_lot_id_inventory_item_lots_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "commerce"."inventory_item_lots"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ADD CONSTRAINT "inventory_item_quants_pack_uom_id_uom_id_fkey" FOREIGN KEY ("pack_uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_quants" ADD CONSTRAINT "inventory_item_quants_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_serials" ADD CONSTRAINT "inventory_item_serials_s63VhASWzVvD_fkey" FOREIGN KEY ("inventory_item_quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_serials" ADD CONSTRAINT "inventory_item_serials_OfOoSAD2LK8t_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD CONSTRAINT "inventory_item_sites_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_sites" ADD CONSTRAINT "inventory_item_sites_cFKsSUzyGfFQ_fkey" FOREIGN KEY ("purchasing_group_id") REFERENCES "commerce"."purchasing_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_storage_types" ADD CONSTRAINT "inventory_item_storage_types_WkXyCH81Nqqn_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_storage_types" ADD CONSTRAINT "inventory_item_storage_types_fzsfKMdZEFGT_fkey" FOREIGN KEY ("storage_type_id") REFERENCES "commerce"."storage_types"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_storage_types" ADD CONSTRAINT "inventory_item_storage_types_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD CONSTRAINT "inventory_item_uom_conversions_rzKG09lM3ksH_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_item_uom_conversions" ADD CONSTRAINT "inventory_item_uom_conversions_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD CONSTRAINT "inventory_items_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "commerce"."categories"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD CONSTRAINT "inventory_items_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD CONSTRAINT "inventory_items_display_uom_id_uom_id_fkey" FOREIGN KEY ("display_uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."inventory_items" ADD CONSTRAINT "inventory_items_tax_class_id_tax_classes_id_fkey" FOREIGN KEY ("tax_class_id") REFERENCES "commerce"."tax_classes"("id");--> statement-breakpoint
ALTER TABLE "commerce"."locations" ADD CONSTRAINT "locations_storage_type_id_storage_types_id_fkey" FOREIGN KEY ("storage_type_id") REFERENCES "commerce"."storage_types"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_attribute_values" ADD CONSTRAINT "offering_attribute_values_kCFzWyvjWtb6_fkey" FOREIGN KEY ("attribute_id") REFERENCES "commerce"."offering_attributes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_attributes" ADD CONSTRAINT "offering_attributes_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_dimension_values" ADD CONSTRAINT "offering_dimension_values_oa1uhT1oZcsq_fkey" FOREIGN KEY ("dimension_id") REFERENCES "commerce"."offering_dimensions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_dimensions" ADD CONSTRAINT "offering_dimensions_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_bom" ADD CONSTRAINT "offering_bom_variant_id_offering_variants_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "commerce"."offering_variants"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_bom" ADD CONSTRAINT "offering_bom_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_bom" ADD CONSTRAINT "offering_bom_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_attribute_values" ADD CONSTRAINT "offering_variant_attribute_values_KMpdjwhg8bzM_fkey" FOREIGN KEY ("variant_id") REFERENCES "commerce"."offering_variants"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_attribute_values" ADD CONSTRAINT "offering_variant_attribute_values_4nl8mxHLau68_fkey" FOREIGN KEY ("attribute_id") REFERENCES "commerce"."offering_attributes"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_attribute_values" ADD CONSTRAINT "offering_variant_attribute_values_d1iHPWC2oXoV_fkey" FOREIGN KEY ("value_id") REFERENCES "commerce"."offering_attribute_values"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_values" ADD CONSTRAINT "offering_variant_values_variant_id_offering_variants_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "commerce"."offering_variants"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_values" ADD CONSTRAINT "offering_variant_values_B8XGfRHQTL2B_fkey" FOREIGN KEY ("dimension_id") REFERENCES "commerce"."offering_dimensions"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variant_values" ADD CONSTRAINT "offering_variant_values_LAgGv6q1Xfy4_fkey" FOREIGN KEY ("value_id") REFERENCES "commerce"."offering_dimension_values"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ADD CONSTRAINT "offering_variants_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ADD CONSTRAINT "offering_variants_sales_uom_id_uom_id_fkey" FOREIGN KEY ("sales_uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."offering_variants" ADD CONSTRAINT "offering_variants_tax_class_id_tax_classes_id_fkey" FOREIGN KEY ("tax_class_id") REFERENCES "commerce"."tax_classes"("id");--> statement-breakpoint
ALTER TABLE "commerce"."offerings" ADD CONSTRAINT "offerings_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "commerce"."categories"("id");--> statement-breakpoint
ALTER TABLE "commerce"."offerings" ADD CONSTRAINT "offerings_tax_class_id_tax_classes_id_fkey" FOREIGN KEY ("tax_class_id") REFERENCES "commerce"."tax_classes"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_package_inventory_items" ADD CONSTRAINT "order_package_inventory_items_CjkSfdoZgevU_fkey" FOREIGN KEY ("order_package_id") REFERENCES "commerce"."order_packages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_package_inventory_items" ADD CONSTRAINT "order_package_inventory_items_WkmoV7BF6yPi_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" ADD CONSTRAINT "order_package_items_order_package_id_order_packages_id_fkey" FOREIGN KEY ("order_package_id") REFERENCES "commerce"."order_packages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" ADD CONSTRAINT "order_package_items_order_item_id_order_items_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "commerce"."order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_package_items" ADD CONSTRAINT "order_package_items_Bbmeahji3T9i_fkey" FOREIGN KEY ("allocation_id") REFERENCES "commerce"."order_item_quant_allocations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ADD CONSTRAINT "order_packages_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commerce"."orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ADD CONSTRAINT "order_packages_packaging_type_id_packaging_types_id_fkey" FOREIGN KEY ("packaging_type_id") REFERENCES "commerce"."packaging_types"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."order_packages" ADD CONSTRAINT "order_packages_shipping_location_id_locations_id_fkey" FOREIGN KEY ("shipping_location_id") REFERENCES "commerce"."locations"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commerce"."orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_order_item_id_order_items_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "commerce"."order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_qZED36pCgmPb_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_x5QGZ50TjgN8_fkey" FOREIGN KEY ("quant_id") REFERENCES "commerce"."inventory_item_quants"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_WB0jEQrdAb9O_fkey" FOREIGN KEY ("serial_id") REFERENCES "commerce"."inventory_item_serials"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_item_quant_allocations" ADD CONSTRAINT "order_item_quant_allocations_wZ99YKHevTZT_fkey" FOREIGN KEY ("order_package_inventory_item_id") REFERENCES "commerce"."order_package_inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "commerce"."orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD CONSTRAINT "order_items_offering_id_offerings_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "commerce"."offerings"("id");--> statement-breakpoint
ALTER TABLE "commerce"."order_items" ADD CONSTRAINT "order_items_offering_variant_id_offering_variants_id_fkey" FOREIGN KEY ("offering_variant_id") REFERENCES "commerce"."offering_variants"("id");--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "orders_customer_id_customers_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "commerce"."customers"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "orders_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."orders" ADD CONSTRAINT "orders_checkout_id_checkouts_id_fkey" FOREIGN KEY ("checkout_id") REFERENCES "commerce"."checkouts"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."packaging_type_items" ADD CONSTRAINT "packaging_type_items_packaging_type_id_packaging_types_id_fkey" FOREIGN KEY ("packaging_type_id") REFERENCES "commerce"."packaging_types"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."packaging_type_items" ADD CONSTRAINT "packaging_type_items_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" ADD CONSTRAINT "party_addresses_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ADD CONSTRAINT "party_bank_accounts_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_communication_apps" ADD CONSTRAINT "party_communication_apps_HpL6A3GLe64m_fkey" FOREIGN KEY ("communication_id") REFERENCES "commerce"."party_communications"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_communications" ADD CONSTRAINT "party_communications_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_functions" ADD CONSTRAINT "party_functions_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_functions" ADD CONSTRAINT "fk_party_functions_address" FOREIGN KEY ("party_id","party_address_id") REFERENCES "commerce"."party_addresses"("party_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_functions" ADD CONSTRAINT "fk_party_functions_relationship" FOREIGN KEY ("party_id","party_relationship_id") REFERENCES "commerce"."party_relationships"("parent_party_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_functions" ADD CONSTRAINT "fk_party_functions_communication" FOREIGN KEY ("party_id","party_communication_id") REFERENCES "commerce"."party_communications"("party_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_identifiers" ADD CONSTRAINT "party_identifiers_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_licenses" ADD CONSTRAINT "party_licenses_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_relationships" ADD CONSTRAINT "party_relationships_parent_party_id_parties_id_fkey" FOREIGN KEY ("parent_party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_relationships" ADD CONSTRAINT "party_relationships_child_party_id_parties_id_fkey" FOREIGN KEY ("child_party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_social_profiles" ADD CONSTRAINT "party_social_profiles_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_tax_registrations" ADD CONSTRAINT "party_tax_registrations_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."party_tax_registrations" ADD CONSTRAINT "party_tax_registrations_xGgR76RblL4y_fkey" FOREIGN KEY ("jurisdiction_id") REFERENCES "commerce"."tax_jurisdictions"("id");--> statement-breakpoint
ALTER TABLE "commerce"."payment_term_rules" ADD CONSTRAINT "payment_term_rules_payment_term_id_payment_terms_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."pos_terminals" ADD CONSTRAINT "pos_terminals_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "commerce"."locations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD CONSTRAINT "purchase_item_allocations_6KJXZCmf1sB0_fkey" FOREIGN KEY ("purchase_item_id") REFERENCES "commerce"."purchase_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD CONSTRAINT "purchase_item_allocations_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD CONSTRAINT "purchase_item_allocations_U2i4pr1bcH8W_fkey" FOREIGN KEY ("supplier_quotation_item_id") REFERENCES "commerce"."supplier_quotation_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_item_allocations" ADD CONSTRAINT "purchase_item_allocations_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD CONSTRAINT "purchase_items_purchase_id_purchases_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "commerce"."purchases"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD CONSTRAINT "purchase_items_purchasing_group_id_purchasing_groups_id_fkey" FOREIGN KEY ("purchasing_group_id") REFERENCES "commerce"."purchasing_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_items" ADD CONSTRAINT "purchase_items_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_schedule_lines" ADD CONSTRAINT "purchase_order_schedule_lines_61qaYSyhoqkD_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_schedule_lines" ADD CONSTRAINT "purchase_order_schedule_lines_1cwzbSlXopPV_fkey" FOREIGN KEY ("purchase_item_allocation_id") REFERENCES "commerce"."purchase_item_allocations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "purchase_order_items_purchase_order_id_purchase_orders_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "commerce"."purchase_orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "purchase_order_items_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "purchase_order_items_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_order_items" ADD CONSTRAINT "purchase_order_items_mrp_id_inventory_item_mrps_id_fkey" FOREIGN KEY ("mrp_id") REFERENCES "commerce"."inventory_item_mrps"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD CONSTRAINT "purchase_orders_purchasing_group_id_purchasing_groups_id_fkey" FOREIGN KEY ("purchasing_group_id") REFERENCES "commerce"."purchasing_groups"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id");--> statement-breakpoint
ALTER TABLE "commerce"."purchase_orders" ADD CONSTRAINT "purchase_orders_payment_term_id_payment_terms_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."purchase_quotation_changes" ADD CONSTRAINT "purchase_quotation_changes_purchase_id_purchases_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "commerce"."purchases"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."site_purchasing_settings" ADD CONSTRAINT "site_purchasing_settings_zvbvGDl7PBw4_fkey" FOREIGN KEY ("quarantine_location_id") REFERENCES "commerce"."locations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_line_items" ADD CONSTRAINT "stock_adjustment_line_items_BAKtyY4jjSIv_fkey" FOREIGN KEY ("stock_adjustment_line_id") REFERENCES "commerce"."stock_adjustment_lines"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lines" ADD CONSTRAINT "stock_adjustment_lines_V8pV4VOOh3IT_fkey" FOREIGN KEY ("stock_adjustment_id") REFERENCES "commerce"."stock_adjustments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lines" ADD CONSTRAINT "stock_adjustment_lines_DEs4DyxRxJef_fkey" FOREIGN KEY ("stock_adjustment_lot_id") REFERENCES "commerce"."stock_adjustment_lots"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lines" ADD CONSTRAINT "stock_adjustment_lines_location_id_locations_id_fkey" FOREIGN KEY ("location_id") REFERENCES "commerce"."locations"("id");--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lines" ADD CONSTRAINT "stock_adjustment_lines_quant_id_inventory_item_quants_id_fkey" FOREIGN KEY ("quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lines" ADD CONSTRAINT "stock_adjustment_lines_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lines" ADD CONSTRAINT "stock_adjustment_lines_0KyHHNwJ6NwT_fkey" FOREIGN KEY ("resolved_quant_id") REFERENCES "commerce"."inventory_item_quants"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lots" ADD CONSTRAINT "stock_adjustment_lots_QCXPZmh9zfIK_fkey" FOREIGN KEY ("stock_adjustment_id") REFERENCES "commerce"."stock_adjustments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustment_lots" ADD CONSTRAINT "stock_adjustment_lots_2xbHGAUPqlLg_fkey" FOREIGN KEY ("resolved_lot_id") REFERENCES "commerce"."inventory_item_lots"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."stock_adjustments" ADD CONSTRAINT "stock_adjustments_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."stock_transfers" ADD CONSTRAINT "stock_transfers_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_N1VvYCVhCMwn_fkey" FOREIGN KEY ("party_tax_registration_id") REFERENCES "commerce"."party_tax_registrations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_corrects_billing_id_supplier_billing_id_fkey" FOREIGN KEY ("corrects_billing_id") REFERENCES "commerce"."supplier_billing"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_settles_billing_id_supplier_billing_id_fkey" FOREIGN KEY ("settles_billing_id") REFERENCES "commerce"."supplier_billing"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_purchase_order_id_purchase_orders_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "commerce"."purchase_orders"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing" ADD CONSTRAINT "supplier_billing_payment_term_id_payment_terms_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_holds" ADD CONSTRAINT "supplier_billing_holds_qxEH8SXAaN2x_fkey" FOREIGN KEY ("supplier_billing_id") REFERENCES "commerce"."supplier_billing"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_holds" ADD CONSTRAINT "supplier_billing_holds_4jpFBv3yYxme_fkey" FOREIGN KEY ("supplier_billing_line_id") REFERENCES "commerce"."supplier_billing_lines"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_Na6leqqVUUHw_fkey" FOREIGN KEY ("supplier_billing_id") REFERENCES "commerce"."supplier_billing"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_DQ3i1NpNjrOZ_fkey" FOREIGN KEY ("purchase_order_item_id") REFERENCES "commerce"."purchase_order_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_3QizQr3aeJKb_fkey" FOREIGN KEY ("goods_receipt_item_id") REFERENCES "commerce"."goods_receipt_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_4Bb2EBnpb0in_fkey" FOREIGN KEY ("goods_receipt_lot_id") REFERENCES "commerce"."goods_receipt_lots"("id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_g59rajFFZ9yx_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id");--> statement-breakpoint
ALTER TABLE "commerce"."supplier_billing_lines" ADD CONSTRAINT "supplier_billing_lines_cost_category_id_cost_categories_id_fkey" FOREIGN KEY ("cost_category_id") REFERENCES "commerce"."cost_categories"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD CONSTRAINT "supplier_item_prices_supplier_item_id_supplier_items_id_fkey" FOREIGN KEY ("supplier_item_id") REFERENCES "commerce"."supplier_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD CONSTRAINT "supplier_item_prices_mrp_id_inventory_item_mrps_id_fkey" FOREIGN KEY ("mrp_id") REFERENCES "commerce"."inventory_item_mrps"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_prices" ADD CONSTRAINT "supplier_item_prices_quotation_id_supplier_quotations_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "commerce"."supplier_quotations"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_item_purchasing_orgs" ADD CONSTRAINT "supplier_item_purchasing_orgs_VicdisR9qNEC_fkey" FOREIGN KEY ("supplier_item_id") REFERENCES "commerce"."supplier_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" ADD CONSTRAINT "supplier_le_enrollments_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" ADD CONSTRAINT "supplier_le_enrollments_w0NQusU3Wpaf_fkey" FOREIGN KEY ("default_payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_le_enrollments" ADD CONSTRAINT "fk_supplier_le_enrollments_preferred_bank_account" FOREIGN KEY ("preferred_bank_account_id") REFERENCES "commerce"."party_bank_accounts"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "supplier_po_enrollments_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "supplier_po_enrollments_payment_term_id_payment_terms_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "commerce"."payment_terms"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "fk_supplier_po_enrollments_order_relationship" FOREIGN KEY ("order_relationship_id") REFERENCES "commerce"."party_relationships"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "fk_supplier_po_enrollments_order_email" FOREIGN KEY ("order_email_communication_id") REFERENCES "commerce"."party_communications"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_po_enrollments" ADD CONSTRAINT "fk_supplier_po_enrollments_order_phone" FOREIGN KEY ("order_phone_communication_id") REFERENCES "commerce"."party_communications"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD CONSTRAINT "supplier_quotation_items_d3uxSEtaVtCe_fkey" FOREIGN KEY ("quotation_id") REFERENCES "commerce"."supplier_quotations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD CONSTRAINT "supplier_quotation_items_coFEcctihZ5x_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD CONSTRAINT "supplier_quotation_items_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD CONSTRAINT "supplier_quotation_items_LrBa6X1qP5uZ_fkey" FOREIGN KEY ("purchase_item_id") REFERENCES "commerce"."purchase_items"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotation_items" ADD CONSTRAINT "supplier_quotation_items_mrp_id_inventory_item_mrps_id_fkey" FOREIGN KEY ("mrp_id") REFERENCES "commerce"."inventory_item_mrps"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" ADD CONSTRAINT "supplier_quotations_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_quotations" ADD CONSTRAINT "supplier_quotations_purchase_id_purchases_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "commerce"."purchases"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_source_list" ADD CONSTRAINT "supplier_source_list_supplier_item_id_supplier_items_id_fkey" FOREIGN KEY ("supplier_item_id") REFERENCES "commerce"."supplier_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_source_list" ADD CONSTRAINT "supplier_source_list_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_items" ADD CONSTRAINT "supplier_items_supplier_id_suppliers_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "commerce"."suppliers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_items" ADD CONSTRAINT "supplier_items_inventory_item_id_inventory_items_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "commerce"."inventory_items"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."supplier_items" ADD CONSTRAINT "supplier_items_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "commerce"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."suppliers" ADD CONSTRAINT "suppliers_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id");--> statement-breakpoint
ALTER TABLE "commerce"."tax_class_groups" ADD CONSTRAINT "tax_class_groups_tax_class_id_tax_classes_id_fkey" FOREIGN KEY ("tax_class_id") REFERENCES "commerce"."tax_classes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."tax_class_groups" ADD CONSTRAINT "tax_class_groups_tax_group_id_tax_groups_id_fkey" FOREIGN KEY ("tax_group_id") REFERENCES "commerce"."tax_groups"("id");--> statement-breakpoint
ALTER TABLE "commerce"."tax_components" ADD CONSTRAINT "tax_components_stands_in_for_id_tax_components_id_fkey" FOREIGN KEY ("stands_in_for_id") REFERENCES "commerce"."tax_components"("id");--> statement-breakpoint
ALTER TABLE "commerce"."tax_group_rates" ADD CONSTRAINT "tax_group_rates_tax_group_id_tax_groups_id_fkey" FOREIGN KEY ("tax_group_id") REFERENCES "commerce"."tax_groups"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."tax_group_rates" ADD CONSTRAINT "tax_group_rates_tax_component_id_tax_components_id_fkey" FOREIGN KEY ("tax_component_id") REFERENCES "commerce"."tax_components"("id");--> statement-breakpoint
ALTER TABLE "commerce"."tax_group_rates" ADD CONSTRAINT "tax_group_rates_jurisdiction_id_tax_jurisdictions_id_fkey" FOREIGN KEY ("jurisdiction_id") REFERENCES "commerce"."tax_jurisdictions"("id");--> statement-breakpoint
ALTER TABLE "commerce"."tax_jurisdictions" ADD CONSTRAINT "tax_jurisdictions_parent_id_tax_jurisdictions_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "commerce"."tax_jurisdictions"("id");--> statement-breakpoint
ALTER TABLE "commerce"."tax_registrations" ADD CONSTRAINT "tax_registrations_jurisdiction_id_tax_jurisdictions_id_fkey" FOREIGN KEY ("jurisdiction_id") REFERENCES "commerce"."tax_jurisdictions"("id");--> statement-breakpoint
ALTER TABLE "commerce"."uom" ADD CONSTRAINT "uom_dimension_id_uom_dimensions_id_fkey" FOREIGN KEY ("dimension_id") REFERENCES "commerce"."uom_dimensions"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."wishlist_items" ADD CONSTRAINT "wishlist_items_party_id_parties_id_fkey" FOREIGN KEY ("party_id") REFERENCES "commerce"."parties"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commerce"."wishlist_items" ADD CONSTRAINT "fk_wishlist_items_variant_code" FOREIGN KEY ("organization_id","code") REFERENCES "commerce"."offering_variants"("organization_id","code") ON DELETE CASCADE;--> statement-breakpoint
CREATE VIEW "commerce"."inventory_stock_levels" AS (select COALESCE("q"."inventory_item_id", "commerce"."inventory_item_locations"."inventory_item_id") as "inventory_item_id", COALESCE("q"."location_id", "commerce"."inventory_item_locations"."location_id") as "location_id", CAST(COALESCE("q"."stocked", 0) AS TEXT) as "stocked_quantity", CAST(COALESCE("q"."reserved", 0) AS TEXT) as "reserved_quantity", CAST(COALESCE("q"."available", 0) AS TEXT) as "available_quantity" from (select "inventory_item_id", "location_id", SUM("quantity") as "stocked", SUM("reserved_quantity") as "reserved", SUM("quantity" - "reserved_quantity") as "available" from "commerce"."inventory_item_quants" group by "commerce"."inventory_item_quants"."inventory_item_id", "commerce"."inventory_item_quants"."location_id") "q" full join "commerce"."inventory_item_locations" on "q"."inventory_item_id" = "commerce"."inventory_item_locations"."inventory_item_id" AND "q"."location_id" = "commerce"."inventory_item_locations"."location_id");--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."attribute_template_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."attribute_template_values" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.attribute_templates o where o.id = template_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."attribute_template_values" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.attribute_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."attribute_template_values" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.attribute_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."attribute_template_values" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.attribute_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."attribute_templates" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR SELECT TO public USING (
  case
    -- a site: org-owned rows, its own LE's rows, its own rows
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    -- a site group or purchasing org: org-owned rows plus whatever its sites own, and nothing else
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    -- an LE: org-owned rows, its own rows, and everything its sites own
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
    -- the org workspace: every row in the organization
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end);--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR UPDATE TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."attribute_templates" AS RESTRICTIVE FOR DELETE TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."cart_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."cart_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.carts o where o.id = cart_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."cart_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.carts o where o.id = cart_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."cart_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.carts o where o.id = cart_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."cart_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.carts o where o.id = cart_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."carts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "cart_reach" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "cart_reach_site" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "cart_reach_po_sg" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "cart_reach_le" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "cart_reach_org" ON "commerce"."carts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "cart_reach_insert" ON "commerce"."carts" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "cart_reach_update" ON "commerce"."carts" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "cart_reach_delete" ON "commerce"."carts" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."catalog_channels" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_site" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_po_sg" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_le" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_org" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_insert" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_update" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_channel_reach_delete" ON "commerce"."catalog_channels" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."catalog_currencies" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."catalog_currencies" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.catalogs o where o.id = catalog_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."catalog_currencies" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.catalogs o where o.id = catalog_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."catalog_currencies" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.catalogs o where o.id = catalog_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."catalog_currencies" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.catalogs o where o.id = catalog_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."catalog_listing_channel_exclusions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."catalog_listing_channel_exclusions" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.catalog_channels o where o.id = catalog_channel_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."catalog_listing_channel_exclusions" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.catalog_channels o where o.id = catalog_channel_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."catalog_listing_channel_exclusions" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.catalog_channels o where o.id = catalog_channel_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."catalog_listing_channel_exclusions" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.catalog_channels o where o.id = catalog_channel_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."catalog_listing_prices" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_site" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_po_sg" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_le" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_org" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_insert" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_update" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_listing_price_reach_delete" ON "commerce"."catalog_listing_prices" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."catalog_listings" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_site" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_po_sg" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_le" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_org" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_insert" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_update" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_listing_reach_delete" ON "commerce"."catalog_listings" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."catalogs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "catalog_reach" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_reach_site" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "catalog_reach_po_sg" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "catalog_reach_le" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null));--> statement-breakpoint
CREATE POLICY "catalog_reach_org" ON "commerce"."catalogs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_org" USING (legal_entity_id is null and site_id is null);--> statement-breakpoint
CREATE POLICY "catalog_reach_insert" ON "commerce"."catalogs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_reach_update" ON "commerce"."catalogs" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "catalog_reach_delete" ON "commerce"."catalogs" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."categories" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."checkout_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."checkouts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."cost_categories" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."customers" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_read" ON "commerce"."customers" AS PERMISSIVE FOR SELECT TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_write" ON "commerce"."customers" AS PERMISSIVE FOR INSERT TO public WITH CHECK (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_update" ON "commerce"."customers" AS PERMISSIVE FOR UPDATE TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_delete" ON "commerce"."customers" AS PERMISSIVE FOR DELETE TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."dimension_template_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."dimension_template_values" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.dimension_templates o where o.id = template_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."dimension_template_values" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.dimension_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."dimension_template_values" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.dimension_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."dimension_template_values" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.dimension_templates o where o.id = template_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."dimension_templates" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR SELECT TO public USING (
  case
    -- a site: org-owned rows, its own LE's rows, its own rows
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    -- a site group or purchasing org: org-owned rows plus whatever its sites own, and nothing else
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    -- an LE: org-owned rows, its own rows, and everything its sites own
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
    -- the org workspace: every row in the organization
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end);--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR UPDATE TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."dimension_templates" AS RESTRICTIVE FOR DELETE TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."document_counters" AS PERMISSIVE FOR ALL TO public USING ("commerce"."document_counters"."organization_id" = (select current_setting('app.org_id', true)::uuid)) WITH CHECK ("commerce"."document_counters"."organization_id" = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."goods_receipt_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."goods_receipt_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.goods_receipts o where o.id = goods_receipt_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."goods_receipt_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.goods_receipts o where o.id = goods_receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."goods_receipt_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.goods_receipts o where o.id = goods_receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."goods_receipt_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.goods_receipts o where o.id = goods_receipt_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."goods_receipt_line_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."goods_receipt_line_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.goods_receipt_lines p where p.id = goods_receipt_line_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."goods_receipt_line_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.goods_receipt_lines p join commerce.goods_receipt_items p2 on p2.id = p.goods_receipt_item_id join commerce.goods_receipts o on o.id = p2.goods_receipt_id where p.id = goods_receipt_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."goods_receipt_line_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.goods_receipt_lines p join commerce.goods_receipt_items p2 on p2.id = p.goods_receipt_item_id join commerce.goods_receipts o on o.id = p2.goods_receipt_id where p.id = goods_receipt_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."goods_receipt_line_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.goods_receipt_lines p join commerce.goods_receipt_items p2 on p2.id = p.goods_receipt_item_id join commerce.goods_receipts o on o.id = p2.goods_receipt_id where p.id = goods_receipt_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."goods_receipt_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."goods_receipt_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.goods_receipt_items p where p.id = goods_receipt_item_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."goods_receipt_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."goods_receipt_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."goods_receipt_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."goods_receipt_lots" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."goods_receipt_lots" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.goods_receipt_items p where p.id = goods_receipt_item_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."goods_receipt_lots" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."goods_receipt_lots" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."goods_receipt_lots" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.goods_receipt_items p join commerce.goods_receipts o on o.id = p.goods_receipt_id where p.id = goods_receipt_item_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."goods_receipts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."goods_receipts" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inbound_deliveries" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inbound_deliveries" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inbound_delivery_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inbound_delivery_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.inbound_deliveries o where o.id = inbound_delivery_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inbound_delivery_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.inbound_deliveries o where o.id = inbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inbound_delivery_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.inbound_deliveries o where o.id = inbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inbound_delivery_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.inbound_deliveries o where o.id = inbound_delivery_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_costs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_ledger" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inventory_item_ledger" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_locations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inventory_item_locations" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_lots" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_mrps" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "purchasing_org_insert" ON "commerce"."inventory_item_mrps" AS RESTRICTIVE FOR INSERT TO public WITH CHECK ((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or not (exists (select 1 from "commerce"."purchasing_org_supplier_settings" where (("commerce"."purchasing_org_supplier_settings"."purchasing_organization_id" = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) and (((not "commerce"."purchasing_org_supplier_settings"."quotations_add_mrps") and (not "commerce"."purchasing_org_supplier_settings"."purchase_orders_add_mrps"))))))));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_quant_costs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inventory_item_quant_costs" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.inventory_item_quants o where o.id = quant_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inventory_item_quant_costs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.inventory_item_quants o where o.id = quant_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inventory_item_quant_costs" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.inventory_item_quants o where o.id = quant_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inventory_item_quant_costs" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.inventory_item_quants o where o.id = quant_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_quants" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inventory_item_quants" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_serials" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_sites" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."inventory_item_sites" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_storage_types" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_item_uom_conversions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."inventory_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."locations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."locations" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."locations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."locations" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."locations" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."locations" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_attribute_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offering_attribute_values" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.offering_attributes p where p.id = attribute_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offering_attribute_values" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.offering_attributes p join commerce.offerings o on o.id = p.offering_id where p.id = attribute_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offering_attribute_values" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.offering_attributes p join commerce.offerings o on o.id = p.offering_id where p.id = attribute_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offering_attribute_values" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.offering_attributes p join commerce.offerings o on o.id = p.offering_id where p.id = attribute_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_attributes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offering_attributes" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offering_attributes" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offering_attributes" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offering_attributes" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_dimension_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offering_dimension_values" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.offering_dimensions p where p.id = dimension_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offering_dimension_values" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.offering_dimensions p join commerce.offerings o on o.id = p.offering_id where p.id = dimension_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offering_dimension_values" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.offering_dimensions p join commerce.offerings o on o.id = p.offering_id where p.id = dimension_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offering_dimension_values" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.offering_dimensions p join commerce.offerings o on o.id = p.offering_id where p.id = dimension_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_dimensions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offering_dimensions" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offering_dimensions" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offering_dimensions" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offering_dimensions" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_bom" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offering_bom" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.offering_variants p where p.id = variant_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offering_bom" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offering_bom" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offering_bom" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_variant_attribute_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offering_variant_attribute_values" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.offering_variants p where p.id = variant_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offering_variant_attribute_values" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offering_variant_attribute_values" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offering_variant_attribute_values" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_variant_values" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offering_variant_values" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.offering_variants p where p.id = variant_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offering_variant_values" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offering_variant_values" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offering_variant_values" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.offering_variants p join commerce.offerings o on o.id = p.offering_id where p.id = variant_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offering_variants" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offering_variants" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offering_variants" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offering_variants" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offering_variants" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.offerings o where o.id = offering_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."offerings" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."offerings" AS RESTRICTIVE FOR SELECT TO public USING (
  case
    -- a site: org-owned rows, its own LE's rows, its own rows
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    -- a site group or purchasing org: org-owned rows plus whatever its sites own, and nothing else
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then (legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]))
    -- an LE: org-owned rows, its own rows, and everything its sites own
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then (legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
    -- the org workspace: every row in the organization
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end);--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."offerings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING ((legal_entity_id is null and site_id is null)
      or (site_id is null and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid))
      or (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."offerings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING ((legal_entity_id is null and site_id is null)
      or (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."offerings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING ((legal_entity_id is null and site_id is null)
      or (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."offerings" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."offerings" AS RESTRICTIVE FOR UPDATE TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."offerings" AS RESTRICTIVE FOR DELETE TO public USING (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then legal_entity_id is null and site_id is null
    else false
  end);--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_package_inventory_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."order_package_inventory_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."order_package_inventory_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."order_package_inventory_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."order_package_inventory_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_package_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."order_package_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."order_package_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."order_package_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."order_package_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.order_packages o where o.id = order_package_id and 
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is null
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then o.legal_entity_id is null and o.site_id is null
    else false
  end));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_packages" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."order_packages" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."order_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."order_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."order_packages" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."order_packages" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."order_packages" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."order_packages" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."order_item_quant_allocations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."orders" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_read" ON "commerce"."orders" AS PERMISSIVE FOR SELECT TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_write" ON "commerce"."orders" AS PERMISSIVE FOR INSERT TO public WITH CHECK (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_update" ON "commerce"."orders" AS PERMISSIVE FOR UPDATE TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_delete" ON "commerce"."orders" AS PERMISSIVE FOR DELETE TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."packaging_type_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."packaging_types" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."parties" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_addresses" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_bank_accounts" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_communication_apps" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_communications" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_functions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_identifiers" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_licenses" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_relationships" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_social_profiles" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_tax_registrations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."payment_term_rules" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."payment_terms" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."pos_terminals" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_read" ON "commerce"."pos_terminals" AS PERMISSIVE FOR SELECT TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_write" ON "commerce"."pos_terminals" AS PERMISSIVE FOR INSERT TO public WITH CHECK (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_update" ON "commerce"."pos_terminals" AS PERMISSIVE FOR UPDATE TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "site_delete" ON "commerce"."pos_terminals" AS PERMISSIVE FOR DELETE TO public USING (site_id = (select current_setting('app.site_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_item_allocations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_item_allocations" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchase_items p where p.id = purchase_item_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_item_allocations" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false) and (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or p.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])))));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_item_allocations" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false) and (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or p.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])))));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_item_allocations" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchase_items p join commerce.purchases o on o.id = p.purchase_id where p.id = purchase_item_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false) and (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or p.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[])))));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) and (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) and (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) and (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_order_schedule_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_order_schedule_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchase_order_items p where p.id = purchase_order_item_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_order_schedule_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_order_schedule_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_order_schedule_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchase_order_items p join commerce.purchase_orders o on o.id = p.purchase_order_id where p.id = purchase_order_item_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_order_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_order_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_order_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_order_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_order_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchase_orders o where o.id = purchase_order_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or o.purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_orders" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_orders" AS RESTRICTIVE FOR DELETE TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[] is null or purchasing_group_id = any(string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]))), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchase_quotation_changes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchase_quotation_changes" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchase_quotation_changes" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchase_quotation_changes" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchase_quotation_changes" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.purchases o where o.id = purchase_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchases" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchases" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."purchases" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."purchases" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchases" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchases" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null and purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchases" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchasing_groups" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."purchasing_org_supplier_settings" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."purchasing_org_supplier_settings" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."purchasing_org_supplier_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."purchasing_org_supplier_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."purchasing_org_supplier_settings" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and purchasing_organization_id is not null, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."purchasing_org_supplier_settings" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and purchasing_organization_id is not null, false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and purchasing_organization_id is not null, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."purchasing_org_supplier_settings" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and purchasing_organization_id is not null, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."site_purchasing_settings" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."site_purchasing_settings" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_adjustment_line_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_adjustment_line_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.stock_adjustment_lines p where p.id = stock_adjustment_line_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_adjustment_line_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.stock_adjustment_lines p join commerce.stock_adjustments o on o.id = p.stock_adjustment_id where p.id = stock_adjustment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_adjustment_line_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.stock_adjustment_lines p join commerce.stock_adjustments o on o.id = p.stock_adjustment_id where p.id = stock_adjustment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."stock_adjustment_line_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.stock_adjustment_lines p join commerce.stock_adjustments o on o.id = p.stock_adjustment_id where p.id = stock_adjustment_line_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_adjustment_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_adjustment_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_adjustment_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_adjustment_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."stock_adjustment_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_adjustment_lots" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_adjustment_lots" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_adjustment_lots" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_adjustment_lots" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."stock_adjustment_lots" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.stock_adjustments o where o.id = stock_adjustment_id and coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_adjustments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false)) WITH CHECK (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."stock_adjustments" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."stock_transfers" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."storage_types" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_billing" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_billing" AS RESTRICTIVE FOR DELETE TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_billing_holds" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_billing_holds" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_billing_holds" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_billing_holds" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_billing_holds" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_billing_lines" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_billing_lines" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_billing_lines" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_billing_lines" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_billing_lines" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.supplier_billing o where o.id = supplier_billing_id and coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then o.site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid) and o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid) and o.site_id is not null
      and (string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[] is null or o.site_id = any(string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]))
    else false
  end) or (o.site_id is null and (
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then o.legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end)), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_item_prices" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_item_prices" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_item_purchasing_orgs" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid))
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]) and (site_id is null or site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_item_purchasing_orgs" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) and (site_id is null or site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_le_enrollments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_le_enrollments" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_le_enrollments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_le_enrollments" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end) or (cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and legal_entity_id is not null), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_le_enrollments" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end) or (cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and legal_entity_id is not null), false)) WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end) or (cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and legal_entity_id is not null), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_le_enrollments" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_po_enrollments" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_po_enrollments" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_po_enrollments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_po_enrollments" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_po_enrollments" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and purchasing_organization_id is not null), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_po_enrollments" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and purchasing_organization_id is not null), false)) WITH CHECK (coalesce((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) or (cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and purchasing_organization_id is not null), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_po_enrollments" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_quotation_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_quotation_items" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_quotation_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_quotation_items" AS RESTRICTIVE FOR UPDATE TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_quotation_items" AS RESTRICTIVE FOR DELETE TO public USING (exists (select 1 from commerce.supplier_quotations o where o.id = quotation_id and coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and o.purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_quotations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_quotations" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null then purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)
    when cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null then true
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site_le" ON "commerce"."supplier_quotations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le", "vritti_ws_site" USING (purchasing_organization_id = any(string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_po" ON "commerce"."supplier_quotations" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org" USING (purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_quotations" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_quotations" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_quotations" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_source_list" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "reach_read" ON "commerce"."supplier_source_list" AS RESTRICTIVE FOR SELECT TO public USING (coalesce(
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid)
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    when cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null then true
    else false
  end, false));--> statement-breakpoint
CREATE POLICY "reach_read_site" ON "commerce"."supplier_source_list" AS RESTRICTIVE FOR SELECT TO "vritti_ws_site" USING (site_id = cast(nullif(current_setting('app.site_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "reach_read_po_sg" ON "commerce"."supplier_source_list" AS RESTRICTIVE FOR SELECT TO "vritti_ws_purchasing_org", "vritti_ws_site_group" USING (site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]));--> statement-breakpoint
CREATE POLICY "reach_read_le" ON "commerce"."supplier_source_list" AS RESTRICTIVE FOR SELECT TO "vritti_ws_le" USING (legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid));--> statement-breakpoint
CREATE POLICY "owner_insert" ON "commerce"."supplier_source_list" AS RESTRICTIVE FOR INSERT TO public WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_update" ON "commerce"."supplier_source_list" AS RESTRICTIVE FOR UPDATE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false)) WITH CHECK (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "owner_delete" ON "commerce"."supplier_source_list" AS RESTRICTIVE FOR DELETE TO public USING (coalesce(cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null and site_id = any(string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[])
      and purchasing_organization_id = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid), false));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."supplier_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "purchasing_org_insert" ON "commerce"."supplier_items" AS RESTRICTIVE FOR INSERT TO public WITH CHECK ((cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is null or not (exists (select 1 from "commerce"."purchasing_org_supplier_settings" where (("commerce"."purchasing_org_supplier_settings"."purchasing_organization_id" = cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)) and (((not "commerce"."purchasing_org_supplier_settings"."quotations_add_supplier_items") and (not "commerce"."purchasing_org_supplier_settings"."purchase_orders_add_supplier_items"))))))));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."suppliers" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."tax_class_groups" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."tax_classes" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."tax_components" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."tax_group_rates" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."tax_groups" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."tax_jurisdictions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."tax_registrations" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."uom" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."uom_dimensions" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."wishlist_items" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));