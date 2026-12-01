import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, ne, type SQL } from '@vritti/api-sdk/drizzle-orm';
import {
  inventoryItemSites,
  type PurchasingGroup,
  purchaseItems,
  purchaseOrders,
  purchases,
  purchasingGroups,
} from '@/db/schema';

export type PurchasingGroupUsage = {
  siteItemCount: number;
  purchaseCount: number;
  purchaseItemCount: number;
  purchaseOrderCount: number;
};

export type PurchasingGroupWithUsage = PurchasingGroup & PurchasingGroupUsage;

@Injectable()
export class PurchasingGroupsDomainRepository extends PrimaryBaseRepository<typeof purchasingGroups> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchasingGroups);
  }

  // Returns a page of purchasing groups with what uses each
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PurchasingGroupWithUsage[]; count: number }> {
    return this.findAllAndCount<PurchasingGroupWithUsage>({ select: this.selection(), ...options });
  }

  // Returns one purchasing group with what uses it
  findDetail(id: string): Promise<PurchasingGroupWithUsage | undefined> {
    return this.findById<PurchasingGroupWithUsage>(id, { select: this.selection() });
  }

  // Whether another purchasing group of the org already uses the code
  isCodeTaken(code: string, excludeId?: string): Promise<boolean> {
    return this.exists(
      and(eq(purchasingGroups.code, code), excludeId ? ne(purchasingGroups.id, excludeId) : undefined) as SQL,
    );
  }

  // Selects a purchasing group with how many site items, purchases, purchase items and purchase orders carry it
  private selection() {
    return {
      ...getColumns(purchasingGroups),
      siteItemCount: this.db.$count(inventoryItemSites, eq(inventoryItemSites.purchasingGroupId, purchasingGroups.id)),
      purchaseCount: this.db.$count(purchases, eq(purchases.purchasingGroupId, purchasingGroups.id)),
      purchaseItemCount: this.db.$count(purchaseItems, eq(purchaseItems.purchasingGroupId, purchasingGroups.id)),
      purchaseOrderCount: this.db.$count(purchaseOrders, eq(purchaseOrders.purchasingGroupId, purchasingGroups.id)),
    };
  }
}
