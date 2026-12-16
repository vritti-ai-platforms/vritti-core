import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { aliasedTable, and, asc, eq, getColumns } from '@vritti/api-sdk/drizzle-orm';
import {
  type CostCategory,
  costCategories,
  goodsReceiptItems,
  goodsReceiptLots,
  goodsReceipts,
  inventoryItems,
  type NewSupplierBillingLine,
  purchaseOrderItems,
  purchaseOrders,
  type SupplierBillingLine,
  SupplierBillingLineTypeValues,
  stockTransferItems,
  stockTransfers,
  supplierBillingLines,
  uom,
} from '@/db/schema';

const primaryUom = aliasedTable(uom, 'primary_uom');

export type SupplierBillingLineRow = SupplierBillingLine & {
  inventoryItemName: string | null;
  uomSymbol: string | null;
  primaryUomSymbol: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;
  stockTransferId: string | null;
  transferNumber: string | null;
  goodsReceiptId: string | null;
  grNumber: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  mrp: bigint | null;
  costCategoryName: string | null;
};

export type SupplierBillingLineInvoicing = Pick<
  SupplierBillingLine,
  'purchaseOrderItemId' | 'invoicedPrimaryQty' | 'freePrimaryQty'
>;

@Injectable()
export class SupplierBillingLinesDomainRepository extends PrimaryBaseRepository<typeof supplierBillingLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierBillingLines);
  }

  // Returns an invoice's lines in entry order with the item, units, order or transfer, receipt lot and cost category they
  // name
  findByInvoice(supplierBillingId: string): Promise<SupplierBillingLineRow[]> {
    return this.findAllWithSelect<SupplierBillingLineRow>({
      select: {
        ...getColumns(supplierBillingLines),
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        primaryUomSymbol: primaryUom.symbol,
        purchaseOrderId: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        stockTransferId: stockTransfers.id,
        transferNumber: stockTransfers.transferNumber,
        goodsReceiptId: goodsReceipts.id,
        grNumber: goodsReceipts.grNumber,
        lotNumber: goodsReceiptLots.lotNumber,
        expiryDate: goodsReceiptLots.expiryDate,
        mrp: goodsReceiptLots.mrp,
        costCategoryName: costCategories.name,
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, supplierBillingLines.inventoryItemId) },
        { table: uom, on: eq(uom.id, supplierBillingLines.uomId) },
        { table: primaryUom, on: eq(primaryUom.id, inventoryItems.uomId) },
        { table: purchaseOrderItems, on: eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId) },
        { table: purchaseOrders, on: eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId) },
        { table: stockTransferItems, on: eq(stockTransferItems.id, supplierBillingLines.stockTransferItemId) },
        { table: stockTransfers, on: eq(stockTransfers.id, stockTransferItems.stockTransferId) },
        { table: goodsReceiptItems, on: eq(goodsReceiptItems.id, supplierBillingLines.goodsReceiptItemId) },
        { table: goodsReceipts, on: eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId) },
        { table: goodsReceiptLots, on: eq(goodsReceiptLots.id, supplierBillingLines.goodsReceiptLotId) },
        { table: costCategories, on: eq(costCategories.id, supplierBillingLines.costCategoryId) },
      ],
      where: eq(supplierBillingLines.supplierBillingId, supplierBillingId),
      orderBy: [asc(supplierBillingLines.createdAt)],
    });
  }

  // Loads a line only when it is on the invoice
  findOnInvoice(supplierBillingId: string, id: string): Promise<SupplierBillingLine | undefined> {
    return this.findById(id, { where: eq(supplierBillingLines.supplierBillingId, supplierBillingId) });
  }

  // Returns the PO line and invoiced + free primary quantities of each item line of an invoice
  findInvoicing(supplierBillingId: string): Promise<SupplierBillingLineInvoicing[]> {
    return this.db
      .select({
        purchaseOrderItemId: supplierBillingLines.purchaseOrderItemId,
        invoicedPrimaryQty: supplierBillingLines.invoicedPrimaryQty,
        freePrimaryQty: supplierBillingLines.freePrimaryQty,
      })
      .from(supplierBillingLines)
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.ITEM),
        ),
      );
  }

  // Loads the cost category a charge line names
  async findCostCategory(costCategoryId: string): Promise<CostCategory | undefined> {
    const [category] = await this.db
      .select()
      .from(costCategories)
      .where(eq(costCategories.id, costCategoryId))
      .limit(1);
    return category;
  }

  // Inserts many lines in one statement
  async createMany(rows: NewSupplierBillingLine[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(supplierBillingLines).values(rows);
  }

  // Deletes every line of an invoice
  async deleteByInvoice(supplierBillingId: string): Promise<void> {
    await this.deleteMany(eq(supplierBillingLines.supplierBillingId, supplierBillingId));
  }

  // Clears the variance of every line of an invoice once its costing is reversed
  async clearVariance(supplierBillingId: string): Promise<void> {
    await this.updateMany(eq(supplierBillingLines.supplierBillingId, supplierBillingId), { varianceAmount: 0n });
  }
}
