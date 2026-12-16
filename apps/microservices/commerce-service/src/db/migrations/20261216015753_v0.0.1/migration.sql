ALTER TABLE "commerce"."party_identifiers" ALTER COLUMN "id_type" SET DATA TYPE varchar(30) USING "id_type"::varchar(30);--> statement-breakpoint
DROP TYPE "commerce"."party_identifier_type";