import { LE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { OverviewTab } from '@/features/organization/inventory-items/tabs/OverviewTab';
import { useInventoryItem, useInventoryItemCounts } from '@/hooks/legal-entity/inventory-items';
import { MrpTab } from './tabs/MrpTab';
import { PriceHistoryTab } from './tabs/PriceHistoryTab';
import { PricesTableTab } from './tabs/PricesTableTab';
import { SitesTab } from './tabs/sites/SitesTab';
import { SuppliersTab } from './tabs/suppliers/SuppliersTab';

// A master item as a legal entity sees it: read-only details, how each site carries it, the legal entity's suppliers
// for it, their prices at a site, and its MRPs
export const InventoryItemDetailPage = () => {
  const { id } = useSlugParams('itemSlug');
  const { data: item } = useInventoryItem(id);
  const { data: counts, isLoading: countsLoading } = useInventoryItemCounts(id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={item.name} description={item.sku ?? item.description ?? undefined} />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: LE_INVENTORY_ITEMS.view,
            content: <OverviewTab item={item} />,
          },
          {
            value: 'suppliers',
            label: 'Suppliers',
            count: counts?.supplierCount,
            countLoading: countsLoading,
            permission: LE_INVENTORY_ITEMS.suppliers.view,
            content: <SuppliersTab inventoryItemId={item.id} itemName={item.name} />,
          },
          {
            value: 'sites',
            label: 'Sites',
            count: counts?.siteCount,
            countLoading: countsLoading,
            permission: LE_INVENTORY_ITEMS.sites.view,
            content: (
              <SitesTab
                inventoryItemId={item.id}
                itemName={item.name}
                uomSymbol={item.uomSymbol}
                uomAllowDecimal={item.uomAllowDecimal}
                tracking={item.tracking}
              />
            ),
          },
          {
            value: 'prices',
            label: 'Prices Table',
            permission: LE_INVENTORY_ITEMS.prices.view,
            content: <PricesTableTab inventoryItemId={item.id} itemName={item.name} uomSymbol={item.uomSymbol} />,
          },
          {
            value: 'price-history',
            label: 'Price History',
            permission: LE_INVENTORY_ITEMS.prices.view,
            content: <PriceHistoryTab inventoryItemId={item.id} />,
          },
          {
            value: 'mrp',
            label: 'MRP',
            count: counts?.mrpCount,
            countLoading: countsLoading,
            permission: LE_INVENTORY_ITEMS.mrp.view,
            content: <MrpTab inventoryItemId={item.id} />,
          },
        ]}
      />
    </div>
  );
};
