import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, inArray, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type BilledCostCategory,
  billsDeliveryCost,
  type ImportConsignmentCost,
  importConsignmentCosts,
  importConsignmentLines,
  importLandedCosts,
  inboundDeliveries,
  inboundDeliveryLines,
  parties,
  purchaseOrderDeliveryCostReceipts,
  purchaseOrderDeliveryCosts,
  purchaseOrderItemDeliveryCosts,
  SupplierBillingStatusValues,
  supplierBilling,
  supplierBillingLines,
  suppliers,
} from '@/db/schema';

export type ImportConsignmentCostRow = ImportConsignmentCost & {
  payeeSupplierName: string;
  // The live invoice settling it, draft or posted
  invoice: { id: string; documentNumber: string; status: string } | null;
  landedValue: string;
};

@Injectable()
export class ImportConsignmentCostsDomainRepository extends PrimaryBaseRepository<typeof importConsignmentCosts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importConsignmentCosts);
  }

  // Returns a consignment's costs with who bills each, the invoice settling it and what stock took of it
  findRows(consignmentId: string): Promise<ImportConsignmentCostRow[]> {
    const invoice = this.db
      .select({
        row: sql`jsonb_build_object('id', ${supplierBilling.id}, 'documentNumber', ${supplierBilling.documentNumber}, 'status', ${supplierBilling.status})`,
      })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .where(
        and(
          eq(supplierBillingLines.importConsignmentCostId, importConsignmentCosts.id),
          ne(supplierBilling.status, SupplierBillingStatusValues.CANCELLED),
        ),
      )
      .limit(1);
    const landed = this.db
      .select({ total: sql`coalesce(sum(${importLandedCosts.stockValue}), 0)` })
      .from(importLandedCosts)
      .where(eq(importLandedCosts.consignmentCostId, importConsignmentCosts.id));
    return this.db
      .select({
        ...getColumns(importConsignmentCosts),
        payeeSupplierName: parties.displayName,
        invoice: sql<ImportConsignmentCostRow['invoice']>`(${invoice})`,
        landedValue: sql<string>`(${landed})::text`,
      })
      .from(importConsignmentCosts)
      .innerJoin(suppliers, eq(suppliers.id, importConsignmentCosts.payeeSupplierId))
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(eq(importConsignmentCosts.consignmentId, consignmentId))
      .orderBy(importConsignmentCosts.category, importConsignmentCosts.createdAt, importConsignmentCosts.id);
  }

  // Loads a cost only when it is on the consignment
  findOnConsignment(consignmentId: string, id: string): Promise<ImportConsignmentCost | undefined> {
    return this.findById(id, { where: eq(importConsignmentCosts.consignmentId, consignmentId) as SQL });
  }

  // Returns the costs with the given ids
  findByIds(ids: string[]): Promise<ImportConsignmentCost[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.db.select().from(importConsignmentCosts).where(inArray(importConsignmentCosts.id, ids));
  }

  // Whether a supplier's goods are on the consignment
  async suppliesGoods(consignmentId: string, supplierId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: importConsignmentLines.id })
      .from(importConsignmentLines)
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId))
      .where(and(eq(importConsignmentLines.consignmentId, consignmentId), eq(inboundDeliveries.supplierId, supplierId)))
      .limit(1);
    return row !== undefined;
  }

  // Whether a supplier may bill a cost of the category besides the suppliers of the goods
  async isBiller(supplierId: string, category: BilledCostCategory): Promise<boolean> {
    return (await this.db.$count(suppliers, and(eq(suppliers.id, supplierId), billsDeliveryCost(category)))) > 0;
  }

  // Whether goods of the consignment were received with a cost of the category their orders charge
  async tookOrderCost(consignmentId: string, category: BilledCostCategory): Promise<boolean> {
    const [row] = await this.db
      .select({ id: purchaseOrderDeliveryCostReceipts.id })
      .from(importLandedCosts)
      .innerJoin(importConsignmentLines, eq(importConsignmentLines.id, importLandedCosts.consignmentLineId))
      .innerJoin(
        purchaseOrderDeliveryCostReceipts,
        eq(purchaseOrderDeliveryCostReceipts.goodsReceiptItemId, importLandedCosts.goodsReceiptItemId),
      )
      .innerJoin(
        purchaseOrderItemDeliveryCosts,
        eq(purchaseOrderItemDeliveryCosts.id, purchaseOrderDeliveryCostReceipts.itemDeliveryCostId),
      )
      .innerJoin(
        purchaseOrderDeliveryCosts,
        eq(purchaseOrderDeliveryCosts.id, purchaseOrderItemDeliveryCosts.deliveryCostId),
      )
      .where(
        and(eq(importConsignmentLines.consignmentId, consignmentId), eq(purchaseOrderDeliveryCosts.category, category)),
      )
      .limit(1);
    return row !== undefined;
  }

  // Whether an invoice that is not cancelled settles a cost
  async hasLiveInvoice(id: string): Promise<boolean> {
    const [line] = await this.db
      .select({ id: supplierBillingLines.id })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .where(
        and(
          eq(supplierBillingLines.importConsignmentCostId, id),
          ne(supplierBilling.status, SupplierBillingStatusValues.CANCELLED),
        ),
      )
      .limit(1);
    return line !== undefined;
  }
}
