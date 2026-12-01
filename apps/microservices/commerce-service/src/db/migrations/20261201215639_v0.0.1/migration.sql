ALTER TABLE "commerce"."party_bank_accounts" ADD COLUMN "country_code" varchar(2) NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ADD COLUMN "currency_code" varchar(3);--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ADD COLUMN "iban" varchar(34);--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ADD COLUMN "bank_code" varchar(20);--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ADD COLUMN "swift_code" varchar(11);--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ADD COLUMN "branch_name" varchar(255);--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" DROP COLUMN "ifsc_code";--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ALTER COLUMN "account_number" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ADD CONSTRAINT "uq_party_bank_accounts_party_iban" UNIQUE("party_id","iban");--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ADD CONSTRAINT "party_bank_accounts_number_or_iban_chk" CHECK ("account_number" IS NOT NULL OR "iban" IS NOT NULL);