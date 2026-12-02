ALTER TABLE "commerce"."party_bank_accounts" DROP CONSTRAINT "party_bank_accounts_number_or_iban_chk";--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ALTER COLUMN "account_number" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."party_bank_accounts" ALTER COLUMN "bank_name" SET NOT NULL;