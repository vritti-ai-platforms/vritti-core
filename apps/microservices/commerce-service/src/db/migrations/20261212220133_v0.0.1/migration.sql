ALTER TABLE "commerce"."party_functions" ALTER COLUMN "function" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "commerce"."party_function_type";--> statement-breakpoint
CREATE TYPE "commerce"."party_function_type" AS ENUM('REGISTERED', 'BILLING', 'SHIPPING', 'ACCOUNTS', 'LOGISTICS', 'ESCALATION');--> statement-breakpoint
ALTER TABLE "commerce"."party_functions" ALTER COLUMN "function" SET DATA TYPE "commerce"."party_function_type" USING "function"::"commerce"."party_function_type";