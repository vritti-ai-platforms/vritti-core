ALTER TABLE "commerce"."party_addresses" DROP COLUMN "city";--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" ADD COLUMN "city" varchar(120) GENERATED ALWAYS AS (("commerce"."party_addresses"."address" ->> 'city')) STORED;--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" DROP COLUMN "region";--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" ADD COLUMN "region" varchar(120) GENERATED ALWAYS AS (("commerce"."party_addresses"."address" ->> 'region')) STORED;--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" DROP COLUMN "postal_code";--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" ADD COLUMN "postal_code" varchar(20) GENERATED ALWAYS AS (("commerce"."party_addresses"."address" ->> 'postalCode')) STORED;--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" DROP COLUMN "country_code";--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" ADD COLUMN "country_code" varchar(2) GENERATED ALWAYS AS (("commerce"."party_addresses"."address" ->> 'countryCode')) STORED;--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" DROP COLUMN "line1";--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" DROP COLUMN "line2";--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" ALTER COLUMN "address" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "commerce"."party_addresses" ADD CONSTRAINT "party_addresses_address_chk" CHECK ("address" ?& array['countryCode', 'line1']);