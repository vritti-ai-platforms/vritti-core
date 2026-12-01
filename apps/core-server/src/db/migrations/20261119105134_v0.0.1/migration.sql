CREATE TABLE "core"."logistics_webhook_endpoints" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid NOT NULL,
	"provider_code" varchar(100) NOT NULL,
	"mode" "core"."logistics_account_mode" NOT NULL,
	"label" varchar(100) NOT NULL,
	"label_key" varchar(100) NOT NULL,
	"token" varchar(64) NOT NULL,
	"webhook_verified_at" timestamp,
	"last_webhook_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_logistics_webhook_endpoints_org_provider_mode_label" UNIQUE("organization_id","provider_code","mode","label_key"),
	CONSTRAINT "logistics_webhook_endpoints_provider_code_chk" CHECK ("provider_code" ~ '^[a-z0-9][a-z0-9-]*$')
);
--> statement-breakpoint
ALTER TABLE "core"."logistics_webhook_endpoints" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD COLUMN "webhook_endpoint_id" uuid;--> statement-breakpoint
ALTER TABLE "core"."logistics_provider_accounts" ADD CONSTRAINT "logistics_provider_accounts_VbZMjJvgOEWH_fkey" FOREIGN KEY ("webhook_endpoint_id") REFERENCES "core"."logistics_webhook_endpoints"("id");--> statement-breakpoint
ALTER TABLE "core"."logistics_webhook_endpoints" ADD CONSTRAINT "logistics_webhook_endpoints_8jkytz6lxP3x_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
CREATE POLICY "org_isolation" ON "core"."logistics_webhook_endpoints" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid));