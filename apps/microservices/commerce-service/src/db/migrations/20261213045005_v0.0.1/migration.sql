CREATE TYPE "commerce"."party_bank_account_holder_type" AS ENUM('PAYOUT_ACCOUNT', 'PAYOUT_CHANNEL');--> statement-breakpoint
CREATE TABLE "commerce"."party_bank_account_holds" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"organization_id" uuid DEFAULT cast(current_setting('app.org_id') as uuid) NOT NULL,
	"bank_account_id" uuid NOT NULL,
	"holder_type" "commerce"."party_bank_account_holder_type" NOT NULL,
	"holder_id" uuid NOT NULL,
	"gateway_code" varchar(100),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_party_bank_account_holds_holder" UNIQUE("holder_type","holder_id"),
	CONSTRAINT "party_bank_account_holds_gateway_chk" CHECK ((holder_type = 'PAYOUT_ACCOUNT') = (gateway_code IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_account_holds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "commerce"."parties" ADD COLUMN "legal_entity_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_parties_org_legal_entity" ON "commerce"."parties" ("organization_id","legal_entity_id") WHERE legal_entity_id IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_party_bank_account_holds_bank_account" ON "commerce"."party_bank_account_holds" ("bank_account_id");--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_account_holds" ADD CONSTRAINT "party_bank_account_holds_zSiIEen7jz6a_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "commerce"."party_bank_accounts"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "commerce"."parties" ADD CONSTRAINT "parties_legal_entity_company_chk" CHECK (legal_entity_id IS NULL OR party_type = 'COMPANY');--> statement-breakpoint
CREATE POLICY "org_isolation" ON "commerce"."party_bank_account_holds" AS PERMISSIVE FOR ALL TO public USING (organization_id = (select current_setting('app.org_id', true)::uuid));