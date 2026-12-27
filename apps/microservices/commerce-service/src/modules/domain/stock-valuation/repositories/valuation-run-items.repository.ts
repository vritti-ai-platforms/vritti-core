import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { eq, getColumns, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { inventoryItemSites, inventoryItems, uom, type ValuationRunItem, valuationRunItems } from '@/db/schema';

export type ValuationRunItemRow = ValuationRunItem & {
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string | null;
  uomSymbol: string;
};

@Injectable()
export class ValuationRunItemsDomainRepository extends PrimaryBaseRepository<typeof valuationRunItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, valuationRunItems);
  }

  // One page of what a run valued, item by item
  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ValuationRunItemRow[]; count: number }> {
    return this.findAllAndCount<ValuationRunItemRow>({
      select: {
        ...getColumns(valuationRunItems),
        inventoryItemId: inventoryItems.id,
        inventoryItemName: inventoryItems.name,
        inventoryItemSku: inventoryItems.sku,
        uomSymbol: uom.symbol,
      },
      joins: [
        {
          table: inventoryItemSites,
          on: eq(inventoryItemSites.id, valuationRunItems.inventoryItemSiteId),
          type: 'inner',
        },
        { table: inventoryItems, on: eq(inventoryItems.id, inventoryItemSites.inventoryItemId), type: 'inner' },
        { table: uom, on: eq(uom.id, inventoryItems.uomId), type: 'inner' },
      ],
      ...options,
    });
  }
}
