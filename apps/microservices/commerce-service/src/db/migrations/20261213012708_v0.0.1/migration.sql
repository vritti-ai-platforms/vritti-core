ALTER TABLE "commerce"."inventory_item_sites" DROP CONSTRAINT "inventory_item_sites_replenishment_chk", ADD CONSTRAINT "inventory_item_sites_replenishment_chk" CHECK (case "replenishment"
        when 'MANUAL' then "safety_stock" is null and "reorder_point" is null and "max_stock" is null
        else "safety_stock" is not null and "safety_stock" >= 0 and "reorder_point" > 0
          and "safety_stock" <= "reorder_point" and "max_stock" >= "reorder_point"
      end);