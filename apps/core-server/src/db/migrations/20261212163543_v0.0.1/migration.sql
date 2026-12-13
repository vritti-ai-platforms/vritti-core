ALTER TABLE "core"."sites" ADD COLUMN "cod_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "core"."sites" ADD COLUMN "cod_max_amount" bigint;