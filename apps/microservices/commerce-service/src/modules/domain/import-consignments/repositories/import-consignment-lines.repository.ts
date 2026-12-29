import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type BilledCostCategory,
  CostCategoryValues,
  type DeliveryCostUnit,
  GoodsReceiptStatusValues,
  goodsReceipts,
  type ImportConsignmentLine,
  type InboundDelivery,
  importConsignmentLines,
  importConsignments,
  importLandedCosts,
  inboundDeliveries,
  inboundDeliveryLines,
  inventoryItems,
  type NewImportConsignmentLine,
  parties,
  purchaseOrderDeliveryCosts,
  purchaseOrderItemDeliveryCosts,
  purchaseOrderItems,
  purchaseOrders,
  stockUnitsPerUnit,
  supplierItems,
  suppliers,
  uom,
  uomMeasures,
} from '@/db/schema';

const tariffUnit = alias(uom, 'tariff_unit');

// A delivery asked onto a consignment, with what decides whether it may go on one
export type ConsignableDelivery = Pick<
  InboundDelivery,
  'id' | 'deliveryNumber' | 'siteId' | 'source' | 'status' | 'supplierId'
> & { goodsReceiptCount: number; consignmentNumber: string | null; lineCount: number };

export type ImportConsignmentLineRow = ImportConsignmentLine & {
  inboundDeliveryId: string;
  deliveryNumber: string;
  supplierId: string;
  supplierName: string;
  purchaseOrderId: string;
  poNumber: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  // In the item's stock unit
  quantity: number;
  receivedQuantity: string;
};

// What a line's customs value and shares of costs are worked out from: its order line's price and agreed freight and
// insurance, for the whole order line, with what one stock unit of its item weighs and fills
export type ImportLineBasis = {
  id: string;
  itemName: string;
  commodityCode: string | null;
  originCountryCode: string | null;
  quantity: number;
  orderedQuantity: number;
  freeQuantity: number;
  totalPrice: bigint;
  currencyCode: string;
  agreedFreight: string | null;
  agreedInsurance: string | null;
  netWeight: string | null;
  volume: string | null;
};

export type ImportLineUnit = DeliveryCostUnit & { lineId: string; uomId: string };

export type ConsignedDeliveryLine = { inboundDeliveryLineId: string; lineId: string; consignmentId: string };

@Injectable()
export class ImportConsignmentLinesDomainRepository extends PrimaryBaseRepository<typeof importConsignmentLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importConsignmentLines);
  }

  // Inserts lines in one statement
  async createMany(rows: NewImportConsignmentLine[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(importConsignmentLines).values(rows);
  }

  // Takes the lines with the given ids off their consignment
  async deleteByIds(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.deleteMany(inArray(importConsignmentLines.id, ids));
  }

  // Returns deliveries with their receipts, lines and the consignment each is already on
  findDeliveries(ids: string[]): Promise<ConsignableDelivery[]> {
    const consignment = this.db
      .select({ number: importConsignments.consignmentNumber })
      .from(importConsignmentLines)
      .innerJoin(importConsignments, eq(importConsignments.id, importConsignmentLines.consignmentId))
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .where(eq(inboundDeliveryLines.inboundDeliveryId, inboundDeliveries.id))
      .limit(1);
    return this.db
      .select({
        id: inboundDeliveries.id,
        deliveryNumber: inboundDeliveries.deliveryNumber,
        siteId: inboundDeliveries.siteId,
        source: inboundDeliveries.source,
        status: inboundDeliveries.status,
        supplierId: inboundDeliveries.supplierId,
        goodsReceiptCount: this.db.$count(
          goodsReceipts,
          and(
            eq(goodsReceipts.inboundDeliveryId, inboundDeliveries.id),
            eq(goodsReceipts.status, GoodsReceiptStatusValues.POSTED),
          ),
        ),
        consignmentNumber: sql<string | null>`(${consignment})`,
        lineCount: this.db.$count(
          inboundDeliveryLines,
          eq(inboundDeliveryLines.inboundDeliveryId, inboundDeliveries.id),
        ),
      })
      .from(inboundDeliveries)
      .where(inArray(inboundDeliveries.id, ids));
  }

  // Returns the lines of deliveries with their items' commodity code and where the supplier's item is from
  findDeliveryGoods(
    deliveryIds: string[],
  ): Promise<{ inboundDeliveryLineId: string; commodityCode: string | null; originCountryCode: string | null }[]> {
    return this.db
      .select({
        inboundDeliveryLineId: inboundDeliveryLines.id,
        commodityCode: inventoryItems.commodityCode,
        originCountryCode: supplierItems.originCountryCode,
      })
      .from(inboundDeliveryLines)
      .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, inboundDeliveryLines.purchaseOrderItemId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseOrderItems.inventoryItemId))
      .leftJoin(
        supplierItems,
        and(
          eq(supplierItems.supplierId, inboundDeliveries.supplierId),
          eq(supplierItems.inventoryItemId, purchaseOrderItems.inventoryItemId),
          eq(supplierItems.uomId, purchaseOrderItems.uomId),
        ),
      )
      .where(inArray(inboundDeliveryLines.inboundDeliveryId, deliveryIds));
  }

  // Returns a consignment's lines with their delivery, order, item and what was received of each, or one of them
  findRows(consignmentId: string, lineId?: string): Promise<ImportConsignmentLineRow[]> {
    const received = this.db
      .select({ total: sql`coalesce(sum(${importLandedCosts.quantity}), 0)` })
      .from(importLandedCosts)
      .where(
        and(
          eq(importLandedCosts.consignmentLineId, importConsignmentLines.id),
          sql`${importLandedCosts.consignmentCostId} is null`,
        ),
      );
    return this.db
      .select({
        ...getColumns(importConsignmentLines),
        inboundDeliveryId: inboundDeliveries.id,
        deliveryNumber: inboundDeliveries.deliveryNumber,
        supplierId: inboundDeliveries.supplierId,
        supplierName: parties.displayName,
        purchaseOrderId: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        inventoryItemId: inventoryItems.id,
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        quantity: inboundDeliveryLines.primaryUomQty,
        receivedQuantity: sql<string>`(${received})::text`,
      })
      .from(importConsignmentLines)
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId))
      .innerJoin(suppliers, eq(suppliers.id, inboundDeliveries.supplierId))
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, inboundDeliveryLines.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseOrderItems.inventoryItemId))
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .where(
        and(
          eq(importConsignmentLines.consignmentId, consignmentId),
          lineId ? eq(importConsignmentLines.id, lineId) : undefined,
        ),
      )
      .orderBy(inboundDeliveries.deliveryNumber, inventoryItems.name, importConsignmentLines.id);
  }

  // Returns what a consignment's customs value and shares of costs are worked out from, line by line
  findBasis(consignmentId: string): Promise<ImportLineBasis[]> {
    const agreed = (category: BilledCostCategory) =>
      this.db
        .select({ total: sql`sum(${purchaseOrderItemDeliveryCosts.value})` })
        .from(purchaseOrderItemDeliveryCosts)
        .innerJoin(
          purchaseOrderDeliveryCosts,
          eq(purchaseOrderDeliveryCosts.id, purchaseOrderItemDeliveryCosts.deliveryCostId),
        )
        .where(
          and(
            eq(purchaseOrderItemDeliveryCosts.purchaseOrderItemId, purchaseOrderItems.id),
            eq(purchaseOrderDeliveryCosts.category, category),
          ),
        );
    return this.db
      .select({
        id: importConsignmentLines.id,
        itemName: inventoryItems.name,
        commodityCode: importConsignmentLines.commodityCode,
        originCountryCode: importConsignmentLines.originCountryCode,
        quantity: inboundDeliveryLines.primaryUomQty,
        orderedQuantity: purchaseOrderItems.primaryUomQty,
        freeQuantity: purchaseOrderItems.freePrimaryQty,
        totalPrice: purchaseOrderItems.totalPrice,
        currencyCode: purchaseOrderItems.currencyCode,
        agreedFreight: sql<string | null>`(${agreed(CostCategoryValues.FREIGHT)})::text`,
        agreedInsurance: sql<string | null>`(${agreed(CostCategoryValues.INSURANCE)})::text`,
        netWeight: sql<string | null>`${inventoryItems.netWeight}::text`,
        volume: sql<string | null>`${inventoryItems.volume}::text`,
      })
      .from(importConsignmentLines)
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, inboundDeliveryLines.purchaseOrderItemId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseOrderItems.inventoryItemId))
      .where(eq(importConsignmentLines.consignmentId, consignmentId))
      .orderBy(importConsignmentLines.id);
  }

  // Returns each of the units as every line's item meets it: how many stock units one comes to and what it measures
  findUnits(consignmentId: string, uomIds: string[]): Promise<ImportLineUnit[]> {
    if (uomIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        lineId: importConsignmentLines.id,
        uomId: tariffUnit.id,
        stockUnitsPerUnit: stockUnitsPerUnit({ id: inventoryItems.id, uomId: inventoryItems.uomId }, tariffUnit),
        measure: uomMeasures.standardCode,
        baseUomQty: tariffUnit.baseUomQty,
        uomQty: tariffUnit.uomQty,
      })
      .from(importConsignmentLines)
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, inboundDeliveryLines.purchaseOrderItemId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseOrderItems.inventoryItemId))
      .innerJoin(tariffUnit, inArray(tariffUnit.id, uomIds))
      .leftJoin(uomMeasures, eq(uomMeasures.id, tariffUnit.measureId))
      .where(eq(importConsignmentLines.consignmentId, consignmentId));
  }

  // Returns the consignment lines carrying the given delivery lines
  findByDeliveryLines(inboundDeliveryLineIds: string[]): Promise<ConsignedDeliveryLine[]> {
    if (inboundDeliveryLineIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        inboundDeliveryLineId: importConsignmentLines.inboundDeliveryLineId,
        lineId: importConsignmentLines.id,
        consignmentId: importConsignmentLines.consignmentId,
      })
      .from(importConsignmentLines)
      .where(inArray(importConsignmentLines.inboundDeliveryLineId, inboundDeliveryLineIds));
  }

  // Returns the consignment lines carrying the lines of a delivery
  findByDelivery(inboundDeliveryId: string): Promise<ConsignedDeliveryLine[]> {
    return this.db
      .select({
        inboundDeliveryLineId: importConsignmentLines.inboundDeliveryLineId,
        lineId: importConsignmentLines.id,
        consignmentId: importConsignmentLines.consignmentId,
      })
      .from(importConsignmentLines)
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .where(eq(inboundDeliveryLines.inboundDeliveryId, inboundDeliveryId));
  }

  // Loads a line only when it is on the consignment
  findOnConsignment(consignmentId: string, id: string): Promise<ImportConsignmentLine | undefined> {
    return this.findById(id, { where: eq(importConsignmentLines.consignmentId, consignmentId) as SQL });
  }
}
