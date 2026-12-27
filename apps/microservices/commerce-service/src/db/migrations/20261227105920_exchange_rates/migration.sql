CREATE TABLE "commerce"."exchange_rate_settings" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL CONSTRAINT "uq_exchange_rate_settings_org" UNIQUE,
	"purchasing_rate_type_id" uuid NOT NULL,
	"sales_rate_type_id" uuid NOT NULL,
	"invoice_rate_type_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "commerce"."exchange_rate_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."exchange_rate_types" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"two_way" boolean DEFAULT true NOT NULL,
	"reference_currency_code" varchar(3),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_rate_types_code_chk" CHECK ("code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "commerce"."exchange_rate_types" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "commerce"."exchange_rates" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"rate_type_id" uuid NOT NULL,
	"from_currency_code" varchar(3) NOT NULL,
	"to_currency_code" varchar(3) NOT NULL,
	"from_units" integer NOT NULL,
	"to_units" integer NOT NULL,
	"valid_from" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_exchange_rates_from" UNIQUE("rate_type_id","from_currency_code","to_currency_code","valid_from"),
	CONSTRAINT "exchange_rates_units_chk" CHECK ("from_units" > 0 and "to_units" > 0),
	CONSTRAINT "exchange_rates_currencies_chk" CHECK ("from_currency_code" <> "to_currency_code")
);
--> statement-breakpoint
ALTER TABLE "commerce"."exchange_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_exchange_rate_types_org_code" ON "commerce"."exchange_rate_types" ("organization_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_exchange_rate_types_org_name" ON "commerce"."exchange_rate_types" ("organization_id",lower("name"));--> statement-breakpoint
CREATE INDEX "idx_exchange_rates_org" ON "commerce"."exchange_rates" ("organization_id");--> statement-breakpoint
ALTER TABLE "commerce"."exchange_rate_settings" ADD CONSTRAINT "exchange_rate_settings_nYtM6rMKmKp2_fkey" FOREIGN KEY ("purchasing_rate_type_id") REFERENCES "commerce"."exchange_rate_types"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."exchange_rate_settings" ADD CONSTRAINT "exchange_rate_settings_EKgPuJmQvl8U_fkey" FOREIGN KEY ("sales_rate_type_id") REFERENCES "commerce"."exchange_rate_types"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."exchange_rate_settings" ADD CONSTRAINT "exchange_rate_settings_5pU9YkziqLYV_fkey" FOREIGN KEY ("invoice_rate_type_id") REFERENCES "commerce"."exchange_rate_types"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."exchange_rates" ADD CONSTRAINT "exchange_rates_rate_type_id_exchange_rate_types_id_fkey" FOREIGN KEY ("rate_type_id") REFERENCES "commerce"."exchange_rate_types"("id") ON DELETE RESTRICT;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."exchange_rate_settings" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."exchange_rate_types" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."exchange_rates" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));