-- Catalogs move to the sales organization (one per channel) and carts to a sales organization and channel. The rows
-- of the old model have no sales organization to move into, so they are removed rather than carried over: a catalog
-- takes its listings, prices and channels with it, a cart its lines. Orders and checkouts keep their own copies.
DELETE FROM "commerce"."catalogs";--> statement-breakpoint
DELETE FROM "commerce"."carts";
