CREATE TYPE "commerce"."activity_platform" AS ENUM('WEB', 'MOBILE', 'AI', 'GRAPHQL', 'HTTP');--> statement-breakpoint
ALTER TYPE "commerce"."activity_actor_type" ADD VALUE 'APP' BEFORE 'SYSTEM';--> statement-breakpoint
ALTER TABLE "commerce"."activities" ADD COLUMN "platform" "commerce"."activity_platform";--> statement-breakpoint
ALTER TABLE "commerce"."activities" ADD CONSTRAINT "activities_platform_chk" CHECK (case "actor_type"::text
        when 'USER' then "platform" is null or "platform"::text in ('WEB', 'MOBILE', 'AI')
        when 'APP' then "platform"::text in ('GRAPHQL', 'HTTP')
        else "platform" is null end);--> statement-breakpoint
ALTER TABLE "commerce"."activities" DROP CONSTRAINT "activities_actor_chk", ADD CONSTRAINT "activities_actor_chk" CHECK (("actor_type"::text = 'SYSTEM') = ("actor_id" is null));