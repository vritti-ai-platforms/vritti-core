import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { DateFilter } from '@vritti/quantum-ui/DateFilter';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { CalendarClock } from 'lucide-react';
import type React from 'react';
import { PriceTimelineTable } from '@/components/prices/PriceTimelineTable';
import { INVENTORY_ITEM_PRICES_TABLE_KEY, useInventoryItemPricesTable } from '@/hooks/site/inventory-items';
import { InventoryItemMrpFilter } from '@/selectors/inventory-item-mrp';
import { PurchasingOrganizationFilter } from '@/selectors/purchasing-organization';

interface PricesTabProps {
  inventoryItemId: string;
}

// The item's price lines at this site in a purchasing org serving it, a row per supplier item, read-only: the
// purchasing org sets the prices
export const PricesTab: React.FC<PricesTabProps> = ({ inventoryItemId }) => {
  const showMrp = usePermission(SITE_INVENTORY_ITEMS.mrp.view).available;
  const pricesQuery = useInventoryItemPricesTable(inventoryItemId);

  return (
    <PriceTimelineTable
      axis="item"
      query={pricesQuery}
      slug={`commerce-site-inventory-item-${inventoryItemId}-prices`}
      queryKey={INVENTORY_ITEM_PRICES_TABLE_KEY(inventoryItemId)}
      permission={SITE_INVENTORY_ITEMS.prices.view}
      mrpViewPermission={SITE_INVENTORY_ITEMS.mrp.view}
      contextBar={
        <>
          <PurchasingOrganizationFilter
            name="purchasingOrganization"
            label="Purchasing Org"
            mode="context"
            clearable={false}
            selectFirst
          />
          {showMrp && (
            <InventoryItemMrpFilter
              name="mrp"
              label="MRP"
              placeholder="Every MRP"
              mode="context"
              inventoryItemId={inventoryItemId}
            />
          )}
          <DateFilter name="asOf" label="As of" mode="context" defaultToToday />
        </>
      }
      emptyStateConfig={{
        icon: CalendarClock,
        title: 'No price lines',
        description: 'No supplier sells this item yet, or this site is not added to a purchasing organization.',
      }}
    />
  );
};
