import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, getColumns, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  inventoryItemMrps,
  inventoryItems,
  type NewSupplierQuotationPostingChange,
  type SupplierQuotationPostingChange,
  supplierItems,
  supplierQuotationPostingChanges,
  uom,
} from '@/db/schema';

export type SupplierQuotationPostingChangeRow = SupplierQuotationPostingChange & {
  inventoryItemName: string;
  uomSymbol: string;
  mrpAmount: bigint | null;
  mrpCurrencyCode: string | null;
};

@Injectable()
export class SupplierQuotationPostingChangesDomainRepository extends PrimaryBaseRepository<
  typeof supplierQuotationPostingChanges
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierQuotationPostingChanges);
  }

  // Records what a quotation's posting created or changed
  async insertMany(rows: Omit<NewSupplierQuotationPostingChange, 'organizationId'>[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(supplierQuotationPostingChanges).values(rows);
  }

  // Returns what a quotation's posting created or changed, the latest first
  findByQuotation(quotationId: string): Promise<SupplierQuotationPostingChange[]> {
    return this.db
      .select()
      .from(supplierQuotationPostingChanges)
      .where(eq(supplierQuotationPostingChanges.quotationId, quotationId))
      .orderBy(desc(supplierQuotationPostingChanges.id));
  }

  // Returns one page of what a quotation's posting wrote, created or changed, each with the item and unit it's for; by
  // item and unit unless the table sorts them
  findForTable(
    quotationId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierQuotationPostingChangeRow[]; count: number }> {
    return this.findAllAndCount<SupplierQuotationPostingChangeRow>({
      select: {
        ...getColumns(supplierQuotationPostingChanges),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        mrpAmount: inventoryItemMrps.amount,
        mrpCurrencyCode: inventoryItemMrps.currencyCode,
      },
      joins: [
        { table: supplierItems, on: eq(supplierItems.id, supplierQuotationPostingChanges.supplierItemId) },
        { table: inventoryItemMrps, on: eq(inventoryItemMrps.id, supplierQuotationPostingChanges.mrpId) },
        {
          table: inventoryItems,
          on: eq(
            inventoryItems.id,
            sql`coalesce(${supplierItems.inventoryItemId}, ${inventoryItemMrps.inventoryItemId})`,
          ),
          type: 'inner',
        },
        {
          table: uom,
          on: eq(uom.id, sql`coalesce(${supplierItems.uomId}, ${inventoryItemMrps.uomId})`),
          type: 'inner',
        },
      ],
      where: and(eq(supplierQuotationPostingChanges.quotationId, quotationId), options.where),
      orderBy: options.orderBy.length > 0 ? options.orderBy : [asc(inventoryItems.name), asc(uom.symbol)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Forgets what a quotation's posting created or changed
  async deleteByQuotation(quotationId: string): Promise<void> {
    await this.db
      .delete(supplierQuotationPostingChanges)
      .where(eq(supplierQuotationPostingChanges.quotationId, quotationId));
  }
}
