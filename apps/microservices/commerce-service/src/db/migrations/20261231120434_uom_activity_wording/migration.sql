-- Units and measures are added and removed: a listed unit turned on or off reads the same way as an own one made or
-- deleted. An own unit took over no other, which an added unit's entry now says
UPDATE "commerce"."activities" SET "action" = 'uom.added', "params" = "params" || '{"tookOver": null}'::jsonb WHERE "action" = 'uom.created';--> statement-breakpoint
UPDATE "commerce"."activities" SET "action" = 'uom.added' WHERE "action" = 'uom.turned_on';--> statement-breakpoint
UPDATE "commerce"."activities" SET "action" = 'uom.removed' WHERE "action" IN ('uom.deleted', 'uom.turned_off');--> statement-breakpoint
UPDATE "commerce"."activities" SET "action" = 'uom_dimension.added' WHERE "action" = 'uom_dimension.created';--> statement-breakpoint
UPDATE "commerce"."activities" SET "action" = 'uom_dimension.removed' WHERE "action" = 'uom_dimension.deleted';
