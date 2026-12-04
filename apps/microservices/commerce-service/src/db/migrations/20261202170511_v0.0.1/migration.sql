ALTER TABLE "commerce"."purchases" DROP CONSTRAINT "purchases_purchasing_group_id_purchasing_groups_id_fkey";--> statement-breakpoint
DROP INDEX "commerce"."idx_purchases_purchasing_group";--> statement-breakpoint
ALTER TABLE "commerce"."purchases" DROP COLUMN "purchasing_group_id";