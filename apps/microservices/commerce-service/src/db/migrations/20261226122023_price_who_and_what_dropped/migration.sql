ALTER TABLE "commerce"."price_search_sequence_steps" DROP COLUMN "who";--> statement-breakpoint
ALTER TABLE "commerce"."price_search_sequence_steps" DROP COLUMN "what";--> statement-breakpoint
DROP TYPE "commerce"."price_search_what";--> statement-breakpoint
DROP TYPE "commerce"."price_search_who";